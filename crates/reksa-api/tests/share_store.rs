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
}
