use std::net::SocketAddr;

use reqwest::{redirect::Policy, Client, Proxy};
use tokio::io::AsyncWrite;

use crate::{
    direct::{download_https, DirectError},
    DownloadRequest, IntegrityReport, Transport,
};

pub struct TorDownloader {
    client: Client,
}

impl TorDownloader {
    /// Connects exclusively through a separately managed local Arti SOCKS listener.
    pub fn new(listener: SocketAddr) -> Result<Self, DirectError> {
        if !listener.ip().is_loopback() || listener.port() == 0 {
            return Err(DirectError::ClientConfiguration);
        }
        let proxy = Proxy::all(format!("socks5h://{listener}"))
            .map_err(|_| DirectError::ClientConfiguration)?;
        let client = Client::builder()
            .https_only(true)
            .no_proxy()
            .proxy(proxy)
            .redirect(Policy::none())
            .user_agent("REKSA Fetch/0.1")
            .connect_timeout(std::time::Duration::from_secs(30))
            .timeout(std::time::Duration::from_secs(90))
            .build()
            .map_err(|_| DirectError::ClientConfiguration)?;
        Ok(Self { client })
    }

    /// Writes to a temporary sink. Discard partial output on failure.
    pub async fn download(
        &self,
        request: &DownloadRequest,
        sink: impl AsyncWrite + Unpin,
        max_bytes: u64,
        expected_sha256: Option<[u8; 32]>,
    ) -> Result<IntegrityReport, DirectError> {
        if request.transport() != Transport::Tor {
            return Err(DirectError::UnavailableTransport);
        }
        download_https(&self.client, request, sink, max_bytes, expected_sha256).await
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::{
        io::{AsyncReadExt, AsyncWriteExt},
        net::TcpListener,
        time::{timeout, Duration},
    };

    #[tokio::test]
    async fn sends_hostname_to_socks_and_fails_closed_on_rejection() {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let downloader = TorDownloader::new(listener.local_addr().unwrap()).unwrap();
        let proxy = async {
            let (mut stream, _) = listener.accept().await.unwrap();
            let mut greeting = [0; 2];
            stream.read_exact(&mut greeting).await.unwrap();
            assert_eq!(greeting[0], 5);
            let mut methods = vec![0; usize::from(greeting[1])];
            stream.read_exact(&mut methods).await.unwrap();
            assert!(methods.contains(&0));
            stream.write_all(&[5, 0]).await.unwrap();

            let mut connect = [0; 5];
            stream.read_exact(&mut connect).await.unwrap();
            assert_eq!(&connect[..4], &[5, 1, 0, 3]);
            let mut hostname = vec![0; usize::from(connect[4])];
            stream.read_exact(&mut hostname).await.unwrap();
            assert_eq!(hostname, b"reksa-socks-test.invalid");
            assert_eq!(stream.read_u16().await.unwrap(), 443);
            stream
                .write_all(&[5, 2, 0, 1, 0, 0, 0, 0, 0, 0])
                .await
                .unwrap();
        };
        let request =
            DownloadRequest::new("https://reksa-socks-test.invalid/file", Transport::Tor).unwrap();
        let mut output = Vec::new();
        let (_, result) = timeout(Duration::from_secs(5), async {
            tokio::join!(
                proxy,
                downloader.download(&request, &mut output, 1024, None)
            )
        })
        .await
        .unwrap();
        assert!(matches!(result, Err(DirectError::Connection)));
        assert!(output.is_empty());
    }

    #[tokio::test]
    #[ignore = "requires an independently verified local Arti SOCKS listener"]
    async fn downloads_public_https_file_through_local_arti() {
        let listener = std::env::var("REKSA_ARTI_SOCKS")
            .expect("Set the local Arti address")
            .parse()
            .unwrap();
        let request = DownloadRequest::new(
            "https://raw.githubusercontent.com/samudsamudra/reksa/main/README.md",
            Transport::Tor,
        )
        .unwrap();
        let mut output = Vec::new();
        let report = TorDownloader::new(listener)
            .unwrap()
            .download(&request, &mut output, 64 * 1024, None)
            .await
            .unwrap();
        assert!(!output.is_empty());
        assert_eq!(report.bytes_written, output.len() as u64);
    }
}
