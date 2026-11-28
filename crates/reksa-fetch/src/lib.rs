#![forbid(unsafe_code)]

use std::io;

use sha2::{Digest, Sha256};
use tokio::io::{AsyncRead, AsyncReadExt, AsyncWrite, AsyncWriteExt};
use url::Url;

pub const DEFAULT_MAX_BYTES: u64 = 25_000_000;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Transport {
    Direct,
    Relay,
    Tor,
}

pub struct DownloadRequest {
    destination: Url,
    transport: Transport,
}

impl DownloadRequest {
    pub fn new(input: &str, transport: Transport) -> Result<Self, DownloadError> {
        if input.len() > 16_384
            || !input.starts_with("https://")
            || input
                .bytes()
                .any(|byte| byte.is_ascii_control() || byte == b' ' || byte == b'\\')
        {
            return Err(DownloadError::InvalidDestination);
        }
        let destination = Url::parse(input).map_err(|_| DownloadError::InvalidDestination)?;
        if destination.host().is_none()
            || destination.fragment().is_some()
            || !destination.username().is_empty()
            || destination.password().is_some()
        {
            return Err(DownloadError::InvalidDestination);
        }
        Ok(Self {
            destination,
            transport,
        })
    }

    pub fn destination(&self) -> &Url {
        &self.destination
    }

    pub fn transport(&self) -> Transport {
        self.transport
    }
}

#[derive(Debug)]
pub enum DownloadError {
    InvalidDestination,
    SizeLimitExceeded,
    ChecksumMismatch,
    Io(io::Error),
}

impl From<io::Error> for DownloadError {
    fn from(error: io::Error) -> Self {
        Self::Io(error)
    }
}

#[derive(Debug, PartialEq, Eq)]
pub struct IntegrityReport {
    pub bytes_written: u64,
    pub sha256: [u8; 32],
    pub matched_reference: bool,
}

/// The sink must remain temporary until success. Errors or cancellation can leave partial bytes.
pub async fn copy_bounded(
    mut source: impl AsyncRead + Unpin,
    mut sink: impl AsyncWrite + Unpin,
    max_bytes: u64,
    expected_sha256: Option<[u8; 32]>,
) -> Result<IntegrityReport, DownloadError> {
    let mut buffer = [0_u8; 16 * 1024];
    let mut sha256 = Sha256::new();
    let mut bytes_written = 0_u64;
    loop {
        let remaining = max_bytes - bytes_written;
        let read_limit = remaining.saturating_add(1).min(buffer.len() as u64) as usize;
        let count = source.read(&mut buffer[..read_limit]).await?;
        if count == 0 {
            break;
        }
        if count as u64 > remaining {
            return Err(DownloadError::SizeLimitExceeded);
        }
        let chunk = &buffer[..count];
        sink.write_all(chunk).await?;
        sha256.update(chunk);
        bytes_written += count as u64;
    }
    let sha256 = sha256.finalize().into();
    if expected_sha256.is_some_and(|expected| expected != sha256) {
        return Err(DownloadError::ChecksumMismatch);
    }
    sink.flush().await?;
    Ok(IntegrityReport {
        bytes_written,
        sha256,
        matched_reference: expected_sha256.is_some(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_https_and_preserves_signed_query_and_transport() {
        let request =
            DownloadRequest::new("https://example.org/file?signature=a%2Fb", Transport::Tor)
                .unwrap();
        assert_eq!(request.destination().query(), Some("signature=a%2Fb"));
        assert_eq!(request.transport(), Transport::Tor);
        for invalid in [
            "http://example.org",
            "https://user:pass@example.org",
            "https://example.org/#fragment",
            " https://example.org",
        ] {
            assert!(matches!(
                DownloadRequest::new(invalid, Transport::Direct),
                Err(DownloadError::InvalidDestination)
            ));
        }
    }

    #[tokio::test]
    async fn verifies_exact_size_and_checksum() {
        let data = b"reksa";
        let expected = Sha256::digest(data).into();
        let mut output = Vec::new();
        let result = copy_bounded(data.as_slice(), &mut output, 5, Some(expected))
            .await
            .unwrap();
        assert_eq!(output, data);
        assert_eq!(
            result,
            IntegrityReport {
                bytes_written: 5,
                sha256: expected,
                matched_reference: true
            }
        );
    }

    #[tokio::test]
    async fn rejects_excess_bytes_and_bad_checksums() {
        let mut output = Vec::new();
        let data = b"reksa";
        assert!(matches!(
            copy_bounded(data.as_slice(), &mut output, 4, None).await,
            Err(DownloadError::SizeLimitExceeded)
        ));
        assert!(output.len() <= 4);
        assert!(matches!(
            copy_bounded(data.as_slice(), tokio::io::sink(), 5, Some([0; 32])).await,
            Err(DownloadError::ChecksumMismatch)
        ));
    }
}

pub mod direct;
pub mod tor;
