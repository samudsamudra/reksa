#![forbid(unsafe_code)]

use std::{env, net::SocketAddr, process::ExitCode, time::Duration};

use axum::{routing::get, Router};
use sqlx::postgres::PgPoolOptions;
use tokio::net::TcpListener;

fn router() -> Router {
    Router::new().route("/health", get(|| async { "ok" }))
}

async fn run() -> Result<(), &'static str> {
    let host = env::var("APP_HOST").unwrap_or_else(|_| "127.0.0.1".into());
    let port = env::var("APP_PORT").unwrap_or_else(|_| "8080".into());
    let address: SocketAddr = format!("{host}:{port}")
        .parse()
        .map_err(|_| "APP_HOST or APP_PORT is invalid")?;

    let database = match env::var("DATABASE_URL") {
        Ok(url) if !url.trim().is_empty() => Some(
            PgPoolOptions::new()
                .max_connections(5)
                .acquire_timeout(Duration::from_secs(5))
                .connect(&url)
                .await
                .map_err(|_| "Could not connect to PostgreSQL")?,
        ),
        Ok(_) | Err(env::VarError::NotPresent) => None,
        Err(env::VarError::NotUnicode(_)) => return Err("DATABASE_URL is invalid"),
    };

    let mut app = router();
    if let Some(root) = env::var_os("REKSA_LOCAL_SHARE_DIR").filter(|root| !root.is_empty()) {
        if !address.ip().is_loopback() {
            return Err("Local Share requires a loopback API address");
        }
        let pool = database.ok_or("Local Share requires a development PostgreSQL connection")?;
        let root = tokio::fs::canonicalize(&root)
            .await
            .map_err(|_| "Local Share requires an existing private storage directory")?;
        app = app.merge(
            reksa_api::share_routes::local_share_router(pool.clone(), &root)
                .await
                .map_err(|_| "Local Share requires an existing private storage directory")?,
        );
        tokio::spawn(async move {
            let mut interval = tokio::time::interval(Duration::from_secs(60));
            interval.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
            loop {
                interval.tick().await;
                match reksa_api::share_cleanup::cleanup_expired(&pool, &root).await {
                    Ok(result) if result.retry == 0 => {}
                    _ => eprintln!("Local Share cleanup will retry failed work"),
                }
            }
        });
    }

    let listener = TcpListener::bind(address)
        .await
        .map_err(|_| "Could not bind the API listener")?;
    axum::serve(listener, app)
        .with_graceful_shutdown(async {
            let _ = tokio::signal::ctrl_c().await;
        })
        .await
        .map_err(|_| "API server stopped unexpectedly")
}

#[tokio::main]
async fn main() -> ExitCode {
    match run().await {
        Ok(()) => ExitCode::SUCCESS,
        Err(message) => {
            eprintln!("{message}");
            ExitCode::FAILURE
        }
    }
}

#[cfg(test)]
mod tests {
    use axum::{
        body::{to_bytes, Body},
        http::{Request, StatusCode},
    };
    use tower::ServiceExt;

    use super::router;

    #[tokio::test]
    async fn health_reports_liveness_without_database() {
        let response = router()
            .oneshot(Request::get("/health").body(Body::empty()).unwrap())
            .await
            .unwrap();

        assert_eq!(response.status(), StatusCode::OK);
        assert_eq!(to_bytes(response.into_body(), 16).await.unwrap(), "ok");
    }
}

#[cfg(test)]
mod routing_tests;
