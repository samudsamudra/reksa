# Secure Share Client Protocol

The browser generates a fresh AES-256-GCM key for each file and encrypts before upload. The payload is the eight ASCII bytes `RKSASH01`, a random 12-byte nonce, and ciphertext with a 16-byte authentication tag. The header is authenticated. The 16 MiB input cap bounds browser memory usage. File names are omitted and ciphertext size reveals the original byte length.

The server generates independent 32-byte random download and revocation capabilities. Storage receives SHA-256 digests of the decoded bytes. Tokens and keys use canonical, unpadded base64url.

A recipient link has the form `/share/<id>#token=<access>&key=<key>`. The fragment stays out of the initial HTTP request. The future client must send only the access token in the redemption request, decrypt locally, and avoid storing the fragment or including it in telemetry. A complete share link is a secret. Browser history, extensions, clipboard managers, and the person receiving the link may retain it.

This protocol has no public upload or redemption route yet. See the [Share storage foundation](SECURE-SHARE.md) and [threat model](THREAT-MODEL.md).
