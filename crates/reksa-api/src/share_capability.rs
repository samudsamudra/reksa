use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use sha2::{Digest, Sha256};

pub struct Capability {
    encoded: String,
    digest: [u8; 32],
}

impl Capability {
    pub fn generate() -> Result<Self, getrandom::Error> {
        let mut bytes = [0_u8; 32];
        getrandom::getrandom(&mut bytes)?;
        Ok(Self {
            encoded: URL_SAFE_NO_PAD.encode(bytes),
            digest: Sha256::digest(bytes).into(),
        })
    }

    pub fn encoded(&self) -> &str {
        &self.encoded
    }

    pub fn digest(&self) -> &[u8; 32] {
        &self.digest
    }
}

pub fn digest_capability(input: &str) -> Option<[u8; 32]> {
    if input.len() != 43 {
        return None;
    }
    let mut bytes = [0_u8; 32];
    let count = URL_SAFE_NO_PAD.decode_slice(input, &mut bytes).ok()?;
    (count == bytes.len()).then(|| Sha256::digest(bytes).into())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn capabilities_round_trip_to_distinct_digests() {
        let token = Capability::generate().unwrap();
        let other = Capability::generate().unwrap();
        assert_eq!(digest_capability(token.encoded()), Some(*token.digest()));
        assert_ne!(token.digest(), other.digest());
    }

    #[test]
    fn rejects_noncanonical_tokens() {
        assert!(digest_capability(&"A".repeat(42)).is_none());
        assert!(digest_capability(&format!("{}B", "A".repeat(42))).is_none());
        assert!(digest_capability(&format!("{}=", "A".repeat(42))).is_none());
    }
}
