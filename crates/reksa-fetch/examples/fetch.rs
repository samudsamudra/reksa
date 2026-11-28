use std::{env, fs::OpenOptions, io::Write, net::SocketAddr, process::ExitCode};

use reksa_fetch::{
    direct::DirectDownloader, tor::TorDownloader, DownloadRequest, Transport, DEFAULT_MAX_BYTES,
};

#[tokio::main(flavor = "current_thread")]
async fn main() -> ExitCode {
    match run().await {
        Ok(()) => ExitCode::SUCCESS,
        Err(message) => {
            eprintln!("{message}");
            ExitCode::FAILURE
        }
    }
}

async fn run() -> Result<(), String> {
    let arguments: Vec<_> = env::args_os().skip(1).collect();
    let [mode, url, output] = arguments.as_slice() else {
        return Err("Usage: fetch <direct|tor> <https-url> <new-output-file>".into());
    };
    let transport = match mode.to_str() {
        Some("direct") => Transport::Direct,
        Some("tor") => Transport::Tor,
        _ => return Err("Select direct or tor.".into()),
    };
    let url = url.to_str().ok_or("URL must be valid UTF-8.")?;
    let request = DownloadRequest::new(url, transport).map_err(|_| "Invalid HTTPS URL.")?;
    if std::path::Path::new(output)
        .try_exists()
        .map_err(|_| "Could not check output path.")?
    {
        return Err("The output file already exists.".into());
    }
    let mut bytes = Vec::new();
    let report = match transport {
        Transport::Direct => {
            DirectDownloader::new()
                .map_err(|error| format!("Direct setup failed: {error:?}"))?
                .download(&request, &mut bytes, DEFAULT_MAX_BYTES, None)
                .await
        }
        Transport::Tor => {
            let listener: SocketAddr = env::var("REKSA_ARTI_SOCKS")
                .unwrap_or_else(|_| "127.0.0.1:9150".into())
                .parse()
                .map_err(|_| "Set REKSA_ARTI_SOCKS to a loopback socket address.")?;
            TorDownloader::new(listener)
                .map_err(|error| format!("Tor setup failed: {error:?}"))?
                .download(&request, &mut bytes, DEFAULT_MAX_BYTES, None)
                .await
        }
        Transport::Relay => return Err("Relay is unavailable.".into()),
    }
    .map_err(|error| format!("{transport:?} download failed: {error:?}"))?;
    let mut file = OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(output)
        .map_err(|_| "Could not create a new output file.")?;
    file.write_all(&bytes)
        .and_then(|_| file.sync_all())
        .map_err(|_| "Could not finish writing the output file. It may contain partial data.")?;
    let digest: String = report
        .sha256
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect();
    println!(
        "{transport:?}: {} bytes; SHA-256 {digest}",
        report.bytes_written
    );
    Ok(())
}
