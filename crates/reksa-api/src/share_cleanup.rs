use std::{io::ErrorKind, path::Path};

use sqlx::PgPool;
use uuid::Uuid;

use crate::share_routes::object_path;

#[derive(Debug, Default, PartialEq, Eq)]
pub struct CleanupResult {
    pub removed: usize,
    pub retry: usize,
}

pub async fn cleanup_expired(pool: &PgPool, root: &Path) -> Result<CleanupResult, sqlx::Error> {
    let mut transaction = pool.begin().await?;
    let rows = sqlx::query_as::<_, (Uuid, Uuid)>(
        r#"
        SELECT id, storage_key
        FROM shared_files
        WHERE expires_at <= now() - interval '5 minutes'
           OR revoked_at <= now() - interval '5 minutes'
        ORDER BY LEAST(expires_at, revoked_at), id
        LIMIT 32
        FOR UPDATE SKIP LOCKED
        "#,
    )
    .fetch_all(&mut *transaction)
    .await?;

    let mut result = CleanupResult::default();
    for (id, storage_key) in rows {
        match tokio::fs::remove_file(object_path(root, storage_key)).await {
            Ok(()) => {}
            Err(error) if error.kind() == ErrorKind::NotFound => {}
            Err(_) => {
                result.retry += 1;
                continue;
            }
        }
        sqlx::query("DELETE FROM shared_files WHERE id = $1")
            .bind(id)
            .execute(&mut *transaction)
            .await?;
        result.removed += 1;
    }
    transaction.commit().await?;
    Ok(result)
}
