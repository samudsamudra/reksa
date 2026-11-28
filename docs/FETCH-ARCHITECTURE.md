# REKSA Fetch

The browser's Standard mode downloads direct HTTPS files when the origin permits cross-origin reads. It omits browser credentials and referrer and rejects redirects. The destination still sees the client IP, the request URL, and browser-controlled request metadata. This mode has a 32 MiB limit.

The new native `reksa-fetch` crate validates HTTPS request syntax, retains the requested transport and signed query parameters, and copies a response stream to a caller-owned temporary sink while enforcing a size limit and calculating SHA-256. The default native budget is 25 MB. It does not resolve DNS, connect to a server, open files, or expose an API. Callers must discard temporary output on failure or cancellation and publish the completed file only after integrity verification succeeds. A matching digest does not establish file safety.

## Network transport release gates

- Direct native transport must enforce HTTPS and deadline, reject redirects initially, build outbound requests without client credentials, and test the real connection path.
- Relay transport must validate and pin actual resolved destinations, add egress enforcement and request budgets, and omit identifying inbound headers. The relay operator can observe client and request metadata.
- Arti is a candidate for native transport. Its client supplies a Tor stream. The HTTP and TLS layers must use that stream for all traffic without invoking the operating system resolver for the destination or substituting a direct connector. Test this with controlled infrastructure before enabling a mode.
- Server-side Tor also exposes the user's IP and requested URL to the REKSA backend. Native Tor avoids that central trust boundary.

The native transport adapters, Arti bootstrap, and live privacy measurements are pending. The engine's unit tests use in-memory sources and sinks. Run `cargo test -p reksa-fetch` to verify the current scope.
