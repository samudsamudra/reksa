# Release Checklist

## Local-first MVP

- Run Rust formatting, Clippy, workspace tests, the WASM build, and web tests and build.
- Exercise each tool in Chromium, Firefox, and Safari or WebKit with keyboard-only navigation and reduced motion.
- Verify valid and invalid inputs, exported files, mobile layouts, and requests made during processing.
- Review dependency advisories and the public privacy and security docs.
- Verify hosted response headers and that no tool inputs appear in application or infrastructure logs.
- Record the commit and results before tagging a release.

## Network features

- Follow the separate [threat model](THREAT-MODEL.md) gates for Share and Fetch.
- Validate storage and deletion, database migration and rollback, and operations under resource pressure.
- Confirm approved hosting, retention, abuse handling, and monitoring before public exposure.
