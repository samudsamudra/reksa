# URL Tracking Cleaner

The Protect tool passes the entered URL to a dedicated browser worker. The worker fetches the same-origin WebAssembly asset and calls the Rust core locally. It does not contact the input URL, send it to the API, or store it in the application.

The cleaner removes known tracking query parameters from absolute HTTP and HTTPS URLs. Path and fragment tracking are outside its scope. Removing query parameters may invalidate signed URLs.

## Regenerating browser assets

Use the wasm-bindgen CLI version recorded in the workspace lockfile (currently 0.2.130). From the repository root:

```sh
rustup target add wasm32-unknown-unknown
cargo build -p reksa-wasm --target wasm32-unknown-unknown --locked --release
wasm-bindgen --target web --no-typescript --out-dir apps/web/public/wasm target/wasm32-unknown-unknown/release/reksa_wasm.wasm
node --test apps/web/tests/url-cleaner.test.mjs
```

The generated JavaScript and WebAssembly are checked in so that the frontend can build and run using Node.js alone.

Paste one URL per line to process up to 100 links at a time. Blank lines are ignored. Results preserve the order of valid links, and rejected entries are listed by original line number. The input is limited to 65,536 characters total and 16,384 characters per URL.

Copy the results or download a plain-text file. To run the browser regression, make playwright-core available to Node, start the production web server on port 3421, set REKSA_BROWSER to a Chromium executable, and run node apps/web/tests/browser-public-urls.cjs. Set REKSA_VERIFY_EXTERNAL=1 to also open the public fixture destinations in a separate test tab.
