# Privacy Model

The local tools process inputs in browser memory. REKSA does not ask for an account, upload those inputs, or persist tool inputs in application storage. The site origin still serves page, worker, and Wasm assets and can observe normal request metadata. Hosting providers and browser extensions have their own privacy boundaries.

| Tool | Scope | Residual exposure |
| --- | --- | --- |
| URL Cleaner | Known tracking query keys | Remaining query keys, path, hostname and fragments |
| JPEG Privacy | Recognized metadata segments | Unrecognized segments, color profiles and identifying pixels |
| PNG Redaction | Opaque rectangles rendered into a new file | Uncovered pixels, original image retained by the user |
| File Encryption | Authenticated file contents | Byte length, offline guessing, browser or origin compromise |
| Secret Scanner | Local UTF-8 pattern matching, with line numbers and categories only | Unsupported patterns may be missed. Findings can be false positives. |
| File Checksum | Local SHA-256 calculation | A matching hash is only as trustworthy as its source |

Close the tool or reload the page to clear application state. Downloads and browser or system copies are managed by the device. Redaction and JPEG cleanup produce new files. Review the output before sharing.

Future network features have different processing boundaries. See the [threat model](THREAT-MODEL.md).
