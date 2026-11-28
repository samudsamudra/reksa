# REKSA

An open-source, privacy-first toolkit for protecting, downloading, and sharing files. Powered by Rust and inspired by Javanese heritage.

## Development

Install stable Rust and Node.js 22. From the repository root, run the frontend and API in separate terminals:

```sh
npm --prefix apps/web ci
npm --prefix apps/web run dev
cargo run --locked -p reksa-api
```

Open http://localhost:3000 for the web interface. Check API liveness at http://127.0.0.1:8080/health.

The API starts without PostgreSQL. If needed, inject `DATABASE_URL` into the API process using your private environment configuration. The root `.env.example` documents supported variables. The API reads process environment variables and does not load dotenv files automatically. Keep the database URL server-side.

See the [product requirements](docs/PRD.md) and [architecture](docs/ARCHITECTURE.md).

See the [privacy model](docs/PRIVACY-MODEL.md) for tool inputs, limitations, and processing boundaries.
