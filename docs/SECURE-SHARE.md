# Secure Share Storage Foundation

The migration defines private share records for ciphertext size, opaque storage IDs, capability digests, expiration, and download accounting. It stores neither plaintext file names nor decryption keys. Row-level security must remain enabled. The migration owner and application role should be separate in deployment. Grant narrowly scoped privileges to a dedicated trusted service role before wiring the API.

Redemption performs one conditional PostgreSQL update and returns the storage locator only when it consumes a slot. Concurrent redemptions cannot exceed the row's limit. The slot counts a successful reservation, even if the later storage stream fails. Revocation prevents future reservations. A prior reservation may still complete and recipients can retain downloaded ciphertext.

The storage functions accept SHA-256 digests of independent, high-entropy capabilities. The HTTP and object storage layers must generate and validate those capabilities, prevent their inclusion in logs, and ensure downloads do not bypass the reservation. This foundation does not expose HTTP sharing routes or configure object storage. See the [threat model](THREAT-MODEL.md) for release gates.

GitHub Actions runs the integration test against a disposable PostgreSQL instance. To run it manually, point `REKSA_TEST_DATABASE_URL` at an empty disposable database and run `cargo test --locked -p reksa-api --test share_store -- --ignored`. The test creates schema and synthetic rows.
