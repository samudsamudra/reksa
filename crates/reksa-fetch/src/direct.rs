use std::{io, time::Duration};

use futures_util::TryStreamExt;
use reqwest::{redirect::Policy, Client, StatusCode};
use tokio::io::AsyncWrite;
use tokio_util::io::StreamReader;

use crate::{copy_bounded, DownloadError, DownloadRequest, IntegrityReport, Transport};

pub struct DirectDownloader {
    client: Client,
}

#[derive(Debug)]
pub enum DirectError {
    UnavailableTransport,
    ClientConfiguration,
    Connection,
    Redirect,
    UnexpectedStatus(u16),
    Transfer(DownloadError),
}

impl DirectDownloader {
    pub fn new() -> Result<Self, DirectError> {
        let client = Client::builder()
            .https_only(true)
            .no_proxy()
            .redirect(Policy::none())
            .user_agent("REKSA Fetch/0.1")
            .connect_timeout(Duration::from_secs(10))
            .timeout(Duration::from_secs(45))
            .build()
            .map_err(|_| DirectError::ClientConfiguration)?;
        Ok(Self { client })
    }

    /// Writes to a temporary sink, which callers must discard on error.
    pub async fn download(
        &self,
        request: &DownloadRequest,
        sink: impl AsyncWrite + Unpin,
        max_bytes: u64,
        expected_sha256: Option<[u8; 32]>,
    ) -> Result<IntegrityReport, DirectError> {
        if request.transport() != Transport::Direct {
            return Err(DirectError::UnavailableTransport);
        }
        download_https(&self.client, request, sink, max_bytes, expected_sha256).await
    }
}

pub(crate) async fn download_https(
    client: &Client,
    request: &DownloadRequest,
    sink: impl AsyncWrite + Unpin,
    max_bytes: u64,
    expected_sha256: Option<[u8; 32]>,
) -> Result<IntegrityReport, DirectError> {
    let response = client
        .get(request.destination().clone())
        .send()
        .await
        .map_err(|_| DirectError::Connection)?;
    let status = response.status();
    if status.is_redirection() {
        return Err(DirectError::Redirect);
    }
    if status != StatusCode::OK {
        return Err(DirectError::UnexpectedStatus(status.as_u16()));
    }
    if response
        .content_length()
        .is_some_and(|size| size > max_bytes)
    {
        return Err(DirectError::Transfer(DownloadError::SizeLimitExceeded));
    }

    let source = StreamReader::new(
        response
            .bytes_stream()
            .map_err(|_| io::Error::other("HTTPS response stream failed")),
    );
    copy_bounded(source, sink, max_bytes, expected_sha256)
        .await
        .map_err(DirectError::Transfer)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn refuses_unavailable_transports_without_writing() {
        let downloader = DirectDownloader::new().unwrap();
        for transport in [Transport::Relay, Transport::Tor] {
            let request = DownloadRequest::new("https://example.invalid/file", transport).unwrap();
            let mut output = Vec::new();
            let result = downloader.download(&request, &mut output, 16, None).await;
            assert!(matches!(result, Err(DirectError::UnavailableTransport)));
            assert!(output.is_empty());
        }
    }

    #[tokio::test]
    #[ignore = "makes a small live HTTPS request to the public REKSA repository"]
    async fn downloads_public_https_file_with_integrity_report() {
        use sha2::{Digest, Sha256};

        let request = DownloadRequest::new(
            "https://raw.githubusercontent.com/samudsamudra/reksa/main/README.md",
            Transport::Direct,
        )
        .unwrap();
        let mut output = Vec::new();
        let report = DirectDownloader::new()
            .unwrap()
            .download(&request, &mut output, 64 * 1024, None)
            .await
            .unwrap();
        assert!(!output.is_empty());
        assert_eq!(report.bytes_written, output.len() as u64);
        assert_eq!(report.sha256, <[u8; 32]>::from(Sha256::digest(&output)));
        assert!(!report.matched_reference);
    }
}
