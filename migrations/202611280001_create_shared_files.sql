CREATE TABLE shared_files (
    id uuid PRIMARY KEY,
    storage_key uuid NOT NULL UNIQUE,
    encrypted_file_size bigint NOT NULL CHECK (encrypted_file_size > 0),
    access_token_hash bytea NOT NULL CHECK (octet_length(access_token_hash) = 32),
    revoke_token_hash bytea NOT NULL CHECK (octet_length(revoke_token_hash) = 32),
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL,
    download_count integer NOT NULL DEFAULT 0 CHECK (download_count >= 0),
    max_downloads integer NOT NULL CHECK (max_downloads > 0),
    revoked_at timestamptz,
    CHECK (expires_at > created_at),
    CHECK (download_count <= max_downloads),
    CHECK (access_token_hash <> revoke_token_hash)
);

CREATE INDEX shared_files_expiration_idx ON shared_files (expires_at);
CREATE INDEX shared_files_revocation_idx ON shared_files (revoked_at) WHERE revoked_at IS NOT NULL;

ALTER TABLE shared_files ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON shared_files FROM PUBLIC;
