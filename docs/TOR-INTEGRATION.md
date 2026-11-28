# Experimental native Tor transport

The native example accepts a loopback SOCKS5 listener managed separately by Arti. Start it via the [official Arti proxy guide](https://arti.torproject.org/guides/starting-arti/). By default the example connects to 127.0.0.1:9150. Override this with REKSA_ARTI_SOCKS. Configure only a genuine Arti listener that you control. REKSA does not authenticate the listener as Arti or observe its bootstrap and circuit state.

```sh
cargo run -p reksa-fetch --example fetch -- tor https://raw.githubusercontent.com/samudsamudra/reksa/main/README.md reksa-readme.md
```

The SOCKS5h mode passes the destination hostname to the proxy for resolution. REKSA uses HTTPS with certificate verification and rejects redirects. If the selected proxy fails, the request fails. There is no Direct fallback, implicit system proxy, or web endpoint. The native example accepts one download at a time, retains at most 25 MB of file data in memory, writes only to a new output path, and reports SHA-256. A hash is not a malware verdict.

The local test uses a synthetic SOCKS listener to verify hostname forwarding and fail-closed refusal. To run the opt-in live test against a separately verified Arti instance, set REKSA_ARTI_SOCKS and run `cargo test -p reksa-fetch downloads_public_https_file_through_local_arti -- --ignored`.

Embedded Arti, Tor exit IP verification, DNS leak measurement, session isolation, and the web relay remain separate milestones.
