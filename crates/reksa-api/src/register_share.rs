use sqlx::PgPool;
use uuid::Uuid;

use crate::share_capability::Capability;

const MAX_BYTES: i64 = 16 * 1024 * 1024 + 36;
const MAX_TTL_SECONDS: i32 = 7 * 24 * 60 * 60;
const MAX_DOWNLOADS: i32 = 20;

#[derive(Debug)]
pub enum RegisterError {
    InvalidLimits,
    RandomnessUnavailable,
    Database(sqlx::Error),
}

pub struct RegisteredShare {
    pub id: Uuid,
    pub access_token: Capability,
    pub revoke_token: Capability,
}

pub async fn register_uploaded_share(
    pool: &PgPool,
    storage_key: Uuid,
    encrypted_file_size: i64,
    ttl_seconds: i32,
    max_downloads: i32,
) -> Result<RegisteredShare, RegisterError> {
    if !(36..=MAX_BYTES).contains(&encrypted_file_size)
        || !(60..=MAX_TTL_SECONDS).contains(&ttl_seconds)
        || !(1..=MAX_DOWNLOADS).contains(&max_downloads)
    {
        return Err(RegisterError::InvalidLimits);
    }

    let access_token = Capability::generate().map_err(|_| RegisterError::RandomnessUnavailable)?;
    let revoke_token = Capability::generate().map_err(|_| RegisterError::RandomnessUnavailable)?;
    let id = sqlx::query_scalar(
        r#"
        INSERT INTO shared_files (
            id, storage_key, encrypted_file_size, access_token_hash, revoke_token_hash,
            expires_at, max_downloads
        ) VALUES (
            gen_random_uuid(), $1, $2, $3, $4, now() + $5 * interval '1 second', $6
        )
        RETURNING id
        "#,
    )
    .bind(storage_key)
    .bind(encrypted_file_size)
    .bind(access_token.digest().as_slice())
    .bind(revoke_token.digest().as_slice())
    .bind(ttl_seconds)
    .bind(max_downloads)
    .fetch_one(pool)
    .await
    .map_err(RegisterError::Database)?;

    Ok(RegisteredShare {
        id,
        access_token,
        revoke_token,
    })
}
