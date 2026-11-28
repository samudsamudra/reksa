use std::{
    path::{Path, PathBuf},
    sync::Arc,
    time::Duration,
};

use axum::{
    body::to_bytes,
    extract::{Path as RoutePath, Request, State},
    http::{header, uri::Authority, HeaderMap, StatusCode},
    middleware::{self, Next},
    response::{IntoResponse, Response},
    routing::{delete, post},
    Json, Router,
};
use serde_json::json;
use sqlx::PgPool;
use tokio::{
    fs,
    io::{AsyncReadExt, AsyncWriteExt},
    sync::Semaphore,
    time::timeout,
};
use uuid::Uuid;

use crate::{
    register_share::register_uploaded_share,
    share_capability::digest_capability,
    share_store::{redeem, revoke},
};

const MAX_BYTES: usize = 16 * 1024 * 1024 + 36;
const TTL_SECONDS: i32 = 3600;
const MAX_DOWNLOADS: i32 = 3;
const NO_STORE: [(header::HeaderName, &str); 1] = [(header::CACHE_CONTROL, "no-store")];

#[derive(Clone)]
struct ShareState {
    db: PgPool,
    root: Arc<PathBuf>,
    transfers: Arc<Semaphore>,
}

pub async fn local_share_router(db: PgPool, root: &Path) -> std::io::Result<Router> {
    let root = fs::canonicalize(root).await?;
    if !fs::metadata(&root).await?.is_dir() {
        return Err(std::io::Error::other("share storage must be a directory"));
    }
    Ok(Router::new()
        .route("/v1/shares", post(upload))
        .route("/v1/shares/{id}/download", post(download))
        .route("/v1/shares/{id}", delete(revoke_share))
        .layer(
            tower_http::cors::CorsLayer::new()
                .allow_origin([
                    axum::http::HeaderValue::from_static("http://127.0.0.1:3000"),
                    axum::http::HeaderValue::from_static("http://localhost:3000"),
                ])
                .allow_methods([axum::http::Method::POST, axum::http::Method::DELETE])
                .allow_headers([header::CONTENT_TYPE, header::AUTHORIZATION]),
        )
        .layer(middleware::from_fn(require_local_host))
        .with_state(ShareState {
            db,
            root: Arc::new(root),
            transfers: Arc::new(Semaphore::new(4)),
        }))
}

async fn require_local_host(request: Request, next: Next) -> Result<Response, StatusCode> {
    let allowed = request
        .headers()
        .get(header::HOST)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.parse::<Authority>().ok())
        .is_some_and(|authority| matches!(authority.host(), "localhost" | "127.0.0.1" | "[::1]"));
    if !allowed {
        return Err(StatusCode::FORBIDDEN);
    }
    Ok(next.run(request).await)
}

fn bearer(headers: &HeaderMap) -> Result<[u8; 32], StatusCode> {
    headers
        .get(header::AUTHORIZATION)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.strip_prefix("Bearer "))
        .and_then(digest_capability)
        .ok_or(StatusCode::NOT_FOUND)
}

pub(crate) fn object_path(root: &Path, id: Uuid) -> PathBuf {
    root.join(format!("{id}.rks"))
}

async fn upload(
    State(state): State<ShareState>,
    request: Request,
) -> Result<impl IntoResponse, StatusCode> {
    if request
        .headers()
        .get(header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        != Some("application/octet-stream")
    {
        return Err(StatusCode::UNSUPPORTED_MEDIA_TYPE);
    }
    let _permit = state
        .transfers
        .try_acquire()
        .map_err(|_| StatusCode::SERVICE_UNAVAILABLE)?;
    let bytes = timeout(
        Duration::from_secs(15),
        to_bytes(request.into_body(), MAX_BYTES),
    )
    .await
    .map_err(|_| StatusCode::REQUEST_TIMEOUT)?
    .map_err(|_| StatusCode::PAYLOAD_TOO_LARGE)?;
    if bytes.len() < 36 || !bytes.starts_with(b"RKSASH01") {
        return Err(StatusCode::UNPROCESSABLE_ENTITY);
    }

    let mut random = [0; 16];
    getrandom::getrandom(&mut random).map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let storage_key = uuid::Builder::from_random_bytes(random).into_uuid();
    let path = object_path(&state.root, storage_key);
    let mut file = fs::OpenOptions::new()
        .create_new(true)
        .write(true)
        .open(&path)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let written = async {
        file.write_all(&bytes).await?;
        file.sync_all().await
    }
    .await;
    drop(file);
    if written.is_err() {
        let _ = fs::remove_file(&path).await;
        return Err(StatusCode::INTERNAL_SERVER_ERROR);
    }

    let share = register_uploaded_share(
        &state.db,
        storage_key,
        bytes.len() as i64,
        TTL_SECONDS,
        MAX_DOWNLOADS,
    )
    .await
    .map_err(|_| StatusCode::SERVICE_UNAVAILABLE)?;

    Ok((
        StatusCode::CREATED,
        NO_STORE,
        Json(json!({
            "id": share.id.to_string(),
            "accessToken": share.access_token.encoded(),
            "revokeToken": share.revoke_token.encoded(),
            "expiresInSeconds": TTL_SECONDS,
            "maxDownloads": MAX_DOWNLOADS,
        })),
    ))
}

async fn download(
    State(state): State<ShareState>,
    RoutePath(id): RoutePath<String>,
    headers: HeaderMap,
) -> Result<impl IntoResponse, StatusCode> {
    let id = Uuid::parse_str(&id).map_err(|_| StatusCode::NOT_FOUND)?;
    let digest = bearer(&headers)?;
    let permit = state
        .transfers
        .clone()
        .try_acquire_owned()
        .map_err(|_| StatusCode::SERVICE_UNAVAILABLE)?;
    let reservation = redeem(&state.db, id, &digest)
        .await
        .map_err(|_| StatusCode::SERVICE_UNAVAILABLE)?
        .ok_or(StatusCode::NOT_FOUND)?;
    let size = usize::try_from(reservation.encrypted_file_size)
        .ok()
        .filter(|size| (36..=MAX_BYTES).contains(size))
        .ok_or(StatusCode::INTERNAL_SERVER_ERROR)?;
    let file = fs::File::open(object_path(&state.root, reservation.storage_key))
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let mut bytes = Vec::with_capacity(size);
    file.take(size as u64 + 1)
        .read_to_end(&mut bytes)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    if bytes.len() != size {
        return Err(StatusCode::INTERNAL_SERVER_ERROR);
    }
    let body = axum::body::Body::from_stream(futures_util::stream::once(async move {
        let _permit = permit;
        Ok::<_, std::convert::Infallible>(bytes)
    }));
    Ok((
        [
            (header::CACHE_CONTROL, "no-store"),
            (header::CONTENT_TYPE, "application/octet-stream"),
            (
                header::CONTENT_DISPOSITION,
                "attachment; filename=shared.rks",
            ),
            (header::X_CONTENT_TYPE_OPTIONS, "nosniff"),
        ],
        body,
    ))
}

async fn revoke_share(
    State(state): State<ShareState>,
    RoutePath(id): RoutePath<String>,
    headers: HeaderMap,
) -> Result<impl IntoResponse, StatusCode> {
    let id = Uuid::parse_str(&id).map_err(|_| StatusCode::NOT_FOUND)?;
    let digest = bearer(&headers)?;
    if !revoke(&state.db, id, &digest)
        .await
        .map_err(|_| StatusCode::SERVICE_UNAVAILABLE)?
    {
        return Err(StatusCode::NOT_FOUND);
    }
    Ok((StatusCode::NO_CONTENT, NO_STORE))
}
