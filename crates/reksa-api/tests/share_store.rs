use reksa_api::register_share::{register_uploaded_share, RegisterError};
use reksa_api::share_store::{redeem, revoke};
use sqlx::{postgres::PgPoolOptions, PgPool};
use uuid::Uuid;

async fn seed(pool: &PgPool, id: Uuid, expired: bool) {
    sqlx::query(
        r#"
        INSERT INTO shared_files (
            id, storage_key, encrypted_file_size, access_token_hash, revoke_token_hash,
            created_at, expires_at, max_downloads
        ) VALUES (
            $1, $1, 128, $2, $3, now() - interval '2 hours',
            CASE WHEN $4 THEN now() - interval '1 hour' ELSE now() + interval '1 hour' END,
            1
        )
        "#,
    )
    .bind(id)
    .bind([1_u8; 32].as_slice())
    .bind([2_u8; 32].as_slice())
    .bind(expired)
    .execute(pool)
    .await
    .unwrap();
}

#[tokio::test]
#[ignore = "requires a disposable PostgreSQL database"]
async fn concurrency_expiration_and_revocation() {
    let url = std::env::var("REKSA_TEST_DATABASE_URL").expect("disposable test database required");
    let pool = PgPoolOptions::new()
        .max_connections(4)
        .connect(&url)
        .await
        .expect("could not connect to disposable test database");
    sqlx::raw_sql(include_str!(
        "../../../migrations/202611280001_create_shared_files.sql"
    ))
    .execute(&pool)
    .await
    .unwrap();

    let active = Uuid::from_u128(1);
    seed(&pool, active, false).await;
    assert!(redeem(&pool, active, &[9; 32]).await.unwrap().is_none());
    let (first, second) = tokio::join!(
        redeem(&pool, active, &[1; 32]),
        redeem(&pool, active, &[1; 32])
    );
    let downloads: Vec<_> = [first.unwrap(), second.unwrap()]
        .into_iter()
        .flatten()
        .collect();
    assert_eq!(downloads.len(), 1);
    assert_eq!(downloads[0].storage_key, active);
    assert_eq!(downloads[0].encrypted_file_size, 128);

    let expired = Uuid::from_u128(2);
    seed(&pool, expired, true).await;
    assert!(redeem(&pool, expired, &[1; 32]).await.unwrap().is_none());

    let revoked = Uuid::from_u128(3);
    seed(&pool, revoked, false).await;
    assert!(!revoke(&pool, revoked, &[1; 32]).await.unwrap());
    assert!(revoke(&pool, revoked, &[2; 32]).await.unwrap());
    assert!(!revoke(&pool, revoked, &[2; 32]).await.unwrap());
    assert!(redeem(&pool, revoked, &[1; 32]).await.unwrap().is_none());

    let storage_key = Uuid::from_u128(4);
    let registration = register_uploaded_share(&pool, storage_key, 128, 60, 2)
        .await
        .unwrap();
    let digests: (Vec<u8>, Vec<u8>) = sqlx::query_as(
        "SELECT access_token_hash, revoke_token_hash FROM shared_files WHERE id = $1",
    )
    .bind(registration.id)
    .fetch_one(&pool)
    .await
    .unwrap();
    assert_eq!(digests.0, registration.access_token.digest());
    assert_eq!(digests.1, registration.revoke_token.digest());
    assert_ne!(digests.0, digests.1);
    assert!(matches!(
        register_uploaded_share(&pool, storage_key, 128, 59, 2).await,
        Err(RegisterError::InvalidLimits)
    ));
    let download = redeem(&pool, registration.id, registration.access_token.digest())
        .await
        .unwrap()
        .unwrap();
    assert_eq!(download.storage_key, storage_key);

    let directory = std::env::temp_dir().join(format!("reksa-share-{}", registration.id));
    std::fs::create_dir(&directory).unwrap();
    let result = exercise_routes(pool.clone(), &directory).await;
    exercise_cleanup(&pool, &directory).await;
    std::fs::remove_dir_all(directory).unwrap();
    result.unwrap();
}

async fn exercise_routes(pool: PgPool, directory: &std::path::Path) -> Result<(), String> {
    use axum::{
        body::{to_bytes, Body},
        http::{header, Request, StatusCode},
    };
    use reksa_api::share_routes::local_share_router;
    use tower::ServiceExt;

    let app = local_share_router(pool, directory)
        .await
        .map_err(|error| error.to_string())?;
    let mut ciphertext = b"RKSASH01".to_vec();
    ciphertext.extend_from_slice(&[3; 28]);
    let upload = |host| {
        Request::post("/v1/shares")
            .header(header::HOST, host)
            .header(header::CONTENT_TYPE, "application/octet-stream")
            .body(Body::from(ciphertext.clone()))
            .unwrap()
    };
    let blocked = app
        .clone()
        .oneshot(upload("external.example"))
        .await
        .unwrap();
    if blocked.status() != StatusCode::FORBIDDEN {
        return Err(format!(
            "Unexpected nonlocal response: {}",
            blocked.status()
        ));
    }
    let response = app.clone().oneshot(upload("localhost:8080")).await.unwrap();
    if response.status() != StatusCode::CREATED {
        return Err(format!("Unexpected upload response: {}", response.status()));
    }
    let bytes = to_bytes(response.into_body(), 4096)
        .await
        .map_err(|error| error.to_string())?;
    let response: serde_json::Value =
        serde_json::from_slice(&bytes).map_err(|error| error.to_string())?;
    let id = response["id"].as_str().ok_or("Missing share ID")?;
    let access = response["accessToken"]
        .as_str()
        .ok_or("Missing access token")?;
    let revoke = response["revokeToken"]
        .as_str()
        .ok_or("Missing revoke token")?;
    let download = || {
        Request::post(format!("/v1/shares/{id}/download"))
            .header(header::HOST, "localhost:8080")
            .header(header::AUTHORIZATION, format!("Bearer {access}"))
            .body(Body::empty())
            .unwrap()
    };
    let response = app.clone().oneshot(download()).await.unwrap();
    if response.status() != StatusCode::OK
        || response
            .headers()
            .get(header::CACHE_CONTROL)
            .and_then(|value| value.to_str().ok())
            != Some("no-store")
        || to_bytes(response.into_body(), 4096).await.unwrap().as_ref() != ciphertext
    {
        return Err("Downloaded ciphertext or response metadata differed".into());
    }
    let request = Request::delete(format!("/v1/shares/{id}"))
        .header(header::HOST, "localhost:8080")
        .header(header::AUTHORIZATION, format!("Bearer {revoke}"))
        .body(Body::empty())
        .unwrap();
    if app.clone().oneshot(request).await.unwrap().status() != StatusCode::NO_CONTENT
        || app.oneshot(download()).await.unwrap().status() != StatusCode::NOT_FOUND
    {
        return Err("Revocation did not block a subsequent download".into());
    }
    Ok(())
}

async fn exercise_cleanup(pool: &PgPool, directory: &std::path::Path) {
    use reksa_api::share_cleanup::{cleanup_expired, CleanupResult};

    let expired = Uuid::from_u128(11);
    let revoked = Uuid::from_u128(12);
    let active = Uuid::from_u128(13);
    let recently_revoked = Uuid::from_u128(14);
    let blocked = Uuid::from_u128(15);
    for id in [expired, revoked, active, recently_revoked, blocked] {
        seed(pool, id, id == expired || id == blocked).await;
        let path = directory.join(format!("{id}.rks"));
        if id == blocked {
            std::fs::create_dir(&path).unwrap();
        } else {
            std::fs::write(&path, b"synthetic ciphertext").unwrap();
        }
    }
    sqlx::query("UPDATE shared_files SET revoked_at = now() - interval '10 minutes' WHERE id = $1")
        .bind(revoked)
        .execute(pool)
        .await
        .unwrap();
    assert!(revoke(pool, recently_revoked, &[2; 32]).await.unwrap());

    let result = cleanup_expired(pool, directory).await.unwrap();
    assert!(result.removed >= 2);
    assert_eq!(result.retry, 1);
    for id in [expired, revoked, active, recently_revoked, blocked] {
        let should_remain = ![expired, revoked].contains(&id);
        let exists: bool =
            sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM shared_files WHERE id = $1)")
                .bind(id)
                .fetch_one(pool)
                .await
                .unwrap();
        assert_eq!(exists, should_remain);
        assert_eq!(directory.join(format!("{id}.rks")).exists(), should_remain);
    }

    std::fs::remove_dir(directory.join(format!("{blocked}.rks"))).unwrap();
    assert_eq!(
        cleanup_expired(pool, directory).await.unwrap(),
        CleanupResult {
            removed: 1,
            retry: 0
        }
    );
    assert_eq!(
        cleanup_expired(pool, directory).await.unwrap(),
        CleanupResult::default()
    );
}
