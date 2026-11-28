# Local Secure Share API

This development adapter is opt-in and requires an API bound to a loopback address. Create a dedicated, private, existing directory and set `REKSA_LOCAL_SHARE_DIR` to its path. Set the API process's `DATABASE_URL` to a development PostgreSQL database with the share migration applied. Keep the storage directory outside the web root and accessible only to the API service. Local clients must use a loopback Host header.

- `POST /v1/shares` accepts `application/octet-stream` containing the REKSA encrypted envelope and returns a share ID and separate access and revocation tokens.
- `POST /v1/shares/{id}/download` accepts the access token as an Authorization bearer value and reserves a download before returning ciphertext.
- `DELETE /v1/shares/{id}` accepts the revocation token as an Authorization bearer value.

The local adapter sets a one-hour expiry and three download reservations per share. It checks upload size and envelope shape. Only the browser can authenticate and decrypt the contents. A failed stream may consume a reservation.

A cleanup worker runs every minute while the API is running. It removes registered ciphertext and its database row after a five-minute grace period following expiration or revocation. Failed filesystem removals leave the row for retry. Interrupted uploads without a registered row still require manual cleanup. This adapter has no bulk storage quota or cloud storage. Keep it on loopback for local development.

For the browser preview, set NEXT_PUBLIC_REKSA_LOCAL_SHARE=1 before building or starting Next.js. Run Next.js on loopback port 3000 and the local API at 127.0.0.1:8080. Open http://127.0.0.1:3000/share. The API only allows cross-origin browser requests from the matching local Next.js origins.
