# REKSA Fetch

The browser's Standard mode downloads direct HTTPS files when the origin permits cross-origin reads. It omits browser credentials and referrer and rejects redirects. The destination still sees the client IP, the request URL, and browser-controlled request metadata. This mode has a 32 MiB limit.

The new native `reksa-fetch` crate validates HTTPS request syntax, retains the requested transport and signed query parameters, and copies a response stream to a caller-owned temporary sink while enforcing a size limit and calculating SHA-256. The default native budget is 25 MB. It does not resolve DNS, connect to a server, open files, or expose an API. Callers must discard temporary output on failure or cancellation and publish the completed file only after integrity verification succeeds. A matching digest does not establish file safety.

## Network transport release gates

- Direct native transport uses Reqwest with Rustls, HTTPS-only requests, a 10-second connection timeout and 45-second request deadline, a fixed REKSA user agent, and no redirects or system proxy. It sends no browser credentials. The destination sees the client IP. This client is for native callers only; it does not enforce a relay egress policy.
- Relay transport must validate and pin actual resolved destinations, add egress enforcement and request budgets, and omit identifying inbound headers. The relay operator can observe client and request metadata.
- Arti is a candidate for native transport. Its client supplies a Tor stream. The HTTP and TLS layers must use that stream for all traffic without invoking the operating system resolver for the destination or substituting a direct connector. Test this with controlled infrastructure before enabling a mode.
- Server-side Tor also exposes the user's IP and requested URL to the REKSA backend. Native Tor avoids that central trust boundary.

The experimental [native Tor transport](TOR-INTEGRATION.md) uses a separately managed Arti SOCKS listener. Relay, embedded Arti, and live IP or DNS privacy measurements are pending. The Direct adapter rejects those modes before making a request. The engine's unit tests use in-memory sources and sinks. Run `cargo test -p reksa-fetch` to verify the current scope.

For the opt-in external HTTPS smoke test, run cargo test -p reksa-fetch downloads_public_https_file_with_integrity_report -- --ignored. The smoke test fetches the public REKSA README without saving it to disk.
