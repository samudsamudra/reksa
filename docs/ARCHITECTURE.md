# Architecture

The Next.js app serves the public interface. The Axum API exposes a liveness endpoint and can initialize a PostgreSQL pool at startup when configured. Health reports that the process can answer requests. It does not probe the database. The browser does not connect directly to PostgreSQL.

The MVP will use the browser File API and a Web Worker to pass local inputs to the Rust WASM core. File content and inspection results stay on the device. PostgreSQL is reserved for future persisted server state.

Future sharing will encrypt on the sender's device before upload and decrypt on the recipient's device. Future download relay traffic will cross a separate trust boundary. Threat models and abuse controls are release gates for both.
