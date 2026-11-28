# Contributing

Read the [development setup](README.md#development) and [architecture](docs/ARCHITECTURE.md). Open an issue to align on substantial changes. Include tests for new behavior and document privacy boundaries and limitations.

Run these checks from the repository root:

```sh
cargo fmt --all -- --check
cargo clippy --workspace --all-targets --locked -- -D warnings
cargo test --workspace --locked
npm --prefix apps/web ci
node --test "apps/web/tests/*.test.mjs"
npm --prefix apps/web run build
```

Use Conventional Commits. Avoid real credentials or private data in code, tests, logs, and issues. Follow the [security policy](SECURITY.md) for potential vulnerabilities.

For the optional redaction browser test, make playwright-core available to Node, run the production web server on port 3417, set REKSA_BROWSER to a Chromium executable, then run node apps/web/tests/browser-redaction.cjs.
