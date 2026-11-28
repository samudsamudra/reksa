const MAX_TEXT_BYTES: usize = 2 * 1024 * 1024;
const MAX_FINDINGS: usize = 200;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u32)]
pub enum Kind {
    PrivateKey = 1,
    CredentialAssignment = 2,
    UrlCredentials = 3,
}

#[derive(Debug, PartialEq, Eq)]
pub struct Finding {
    pub line: u32,
    pub kind: Kind,
}

#[derive(Debug, PartialEq, Eq)]
pub struct Report {
    pub findings: Vec<Finding>,
    pub truncated: bool,
}

fn private_key(line: &str) -> bool {
    line.contains("-----BEGIN PRIVATE KEY-----")
        || line.contains("-----BEGIN ENCRYPTED PRIVATE KEY-----")
        || line.contains("-----BEGIN RSA PRIVATE KEY-----")
        || line.contains("-----BEGIN OPENSSH PRIVATE KEY-----")
        || line.contains("-----BEGIN EC PRIVATE KEY-----")
}

fn credential_assignment(line: &str) -> bool {
    let line = line.trim_start();
    if line.starts_with(['#', ';']) || line.starts_with("//") {
        return false;
    }
    let line = line.strip_prefix("export ").unwrap_or(line);
    let Some((key, value)) = line.split_once(['=', ':']) else {
        return false;
    };
    let key = key.trim().trim_matches(['"', '\'']);
    if key.is_empty()
        || key.len() > 128
        || !key
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'_')
    {
        return false;
    }
    let key = key.to_ascii_uppercase();
    let sensitive = [
        "PASSWORD",
        "PASSWD",
        "API_KEY",
        "SECRET_KEY",
        "ACCESS_TOKEN",
        "AUTH_TOKEN",
        "CLIENT_SECRET",
        "DATABASE_URL",
        "PRIVATE_KEY",
    ]
    .iter()
    .any(|name| {
        key == *name
            || key
                .strip_suffix(name)
                .is_some_and(|prefix| prefix.ends_with('_'))
    });
    let value = value
        .trim()
        .trim_end_matches(',')
        .trim()
        .trim_matches(['"', '\'']);
    sensitive
        && !value.is_empty()
        && !value.starts_with('$')
        && !value.starts_with('<')
        && !value.eq_ignore_ascii_case("null")
        && !value.eq_ignore_ascii_case("changeme")
}

fn url_credentials(line: &str) -> bool {
    line.match_indices("://").any(|(index, delimiter)| {
        let authority = line[index + delimiter.len()..]
            .split(|character: char| {
                character.is_whitespace() || matches!(character, '/' | '?' | '#' | '"' | '\'')
            })
            .next()
            .unwrap_or_default();
        authority
            .rsplit_once('@')
            .filter(|(_, host)| !host.is_empty())
            .and_then(|(userinfo, _)| userinfo.split_once(':'))
            .is_some_and(|(user, password)| !user.is_empty() && !password.is_empty())
    })
}

pub fn scan(input: &[u8]) -> Result<Report, &'static str> {
    if input.len() > MAX_TEXT_BYTES {
        return Err("Text files must be 2 MiB or smaller.");
    }
    let text = std::str::from_utf8(input)
        .ok()
        .filter(|text| !text.contains('\0'))
        .ok_or("Select a UTF-8 text file.")?;
    let text = text.strip_prefix('\u{feff}').unwrap_or(text);
    let mut findings = Vec::new();
    for (index, line) in text.lines().enumerate() {
        let matches = [
            (Kind::PrivateKey, private_key(line)),
            (Kind::CredentialAssignment, credential_assignment(line)),
            (Kind::UrlCredentials, url_credentials(line)),
        ];
        for (kind, detected) in matches {
            if detected {
                if findings.len() == MAX_FINDINGS {
                    return Ok(Report {
                        findings,
                        truncated: true,
                    });
                }
                findings.push(Finding {
                    line: index as u32 + 1,
                    kind,
                });
            }
        }
    }
    Ok(Report {
        findings,
        truncated: false,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reports_categories_and_lines_without_values() {
        let input = b"ordinary=text\r\nexport DEMO_API_KEY='synthetic-key'\r\naddress=postgres://test:synthetic@example.invalid/db\r\n-----BEGIN OPENSSH PRIVATE KEY-----";
        let report = scan(input).unwrap();
        assert_eq!(
            report.findings,
            vec![
                Finding {
                    line: 2,
                    kind: Kind::CredentialAssignment
                },
                Finding {
                    line: 3,
                    kind: Kind::UrlCredentials
                },
                Finding {
                    line: 4,
                    kind: Kind::PrivateKey
                },
            ]
        );
        assert!(!report.truncated);
        assert!(!format!("{report:?}").contains("synthetic"));
    }

    #[test]
    fn ignores_common_placeholders_and_rejects_binary_data() {
        let report =
            scan(b"# API_KEY=placeholder\nAPI_KEY=${API_KEY}\nPASSWORD=changeme\nDATABASE_URL=")
                .unwrap();
        assert!(report.findings.is_empty());
        assert!(scan(&[0, 255]).is_err());
    }

    #[test]
    fn caps_report_and_input_size() {
        let text = "API_KEY=test\n".repeat(MAX_FINDINGS + 1);
        let report = scan(text.as_bytes()).unwrap();
        assert_eq!(report.findings.len(), MAX_FINDINGS);
        assert!(report.truncated);
        assert!(scan(&vec![b'a'; MAX_TEXT_BYTES + 1]).is_err());
    }
}
