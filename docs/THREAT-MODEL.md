# Threat Model

## Local Protect tools

Inputs and results stay on the device. The user trusts the browser, operating system, and the origin that serves REKSA. A compromised origin or browser extension can read inputs or replace application code. Software delivery integrity and an HTTPS origin are required for a public release.

The URL cleaner neither resolves nor visits links. The JPEG tool bounds input size and rejects unsupported marker structures. Its output report covers recognized metadata segments only. Image pixels and untouched segments can still identify people and locations.

Local file encryption uses Web Crypto AES-256-GCM and derives a separate key for each file using PBKDF2-HMAC-SHA-256, 600,000 iterations, and a random 16-byte salt. The versioned container consists of the eight ASCII bytes `REKSA001`, the salt, a random 12-byte nonce, and ciphertext with a 16-byte tag. The entire header is authenticated as associated data. No filename is stored. Payload length leaks, a weak passphrase can be guessed offline, and an attacker controlling the device or delivered code can read the plaintext. There is no recovery mechanism. The format has not undergone independent review.

## Share release gates

Assets include file contents, decryption keys, capability tokens, storage quotas, and availability. Keep keys out of backend requests and logs. Store ciphertext in a private bucket. Verify expiration, concurrent redemption, replay, revocation, deletion, and quota enforcement before release. A recipient can retain any data they already downloaded. The service and infrastructure can observe network metadata.

## Fetch release gates

The relay crosses a network trust boundary. Reject unsupported schemes and non-public destinations, pin connections to validated addresses, and revalidate every redirect. Apply time, byte, rate, and concurrency limits. Never forward credentials automatically. Verify enforcement against resolver changes and outbound network policy before release. Destinations see the relay address, and the relay operator can observe source and destination metadata.
