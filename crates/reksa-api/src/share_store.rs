use sqlx::{postgres::PgQueryResult, PgPool};

pub struct Download {
    pub storage_key: uuid::Uuid,
    pub encrypted_file_size: i64,
}

pub async fn redeem(
    pool: &PgPool,
    id: uuid::Uuid,
    token_hash: &[u8; 32],
) -> Result<Option<Download>, sqlx::Error> {
    sqlx::query_as::<_, (uuid::Uuid, i64)>(
        r#"
        UPDATE shared_files
        SET download_count = download_count + 1
        WHERE id = $1 AND access_token_hash = $2 AND revoked_at IS NULL
          AND expires_at > clock_timestamp() AND download_count < max_downloads
        RETURNING storage_key, encrypted_file_size
        "#,
    )
    .bind(id)
    .bind(token_hash.as_slice())
    .fetch_optional(pool)
    .await
    .map(|row| {
        row.map(|(storage_key, encrypted_file_size)| Download {
            storage_key,
            encrypted_file_size,
        })
    })
}

pub async fn revoke(
    pool: &PgPool,
    id: uuid::Uuid,
    token_hash: &[u8; 32],
) -> Result<bool, sqlx::Error> {
    sqlx::query(
        r#"
        UPDATE shared_files
        SET revoked_at = clock_timestamp()
        WHERE id = $1 AND revoke_token_hash = $2 AND revoked_at IS NULL
        "#,
    )
    .bind(id)
    .bind(token_hash.as_slice())
    .execute(pool)
    .await
    .map(|result: PgQueryResult| result.rows_affected() == 1)
}
