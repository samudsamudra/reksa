//! Remove known tracking parameters without normalizing the rest of a URL.

use url::{form_urlencoded, Url};

#[derive(Debug, PartialEq, Eq)]
pub enum CleanError {
    InvalidUrl,
    UnsupportedScheme,
}

#[derive(Debug, PartialEq, Eq)]
pub struct CleanedUrl {
    pub url: String,
    pub removed_parameters: usize,
}

const TRACKING_KEYS: &[&str] = &[
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_term",
    "utm_content",
    "utm_id",
    "fbclid",
    "gclid",
    "dclid",
    "msclkid",
];

pub fn clean_tracking_url(input: &str) -> Result<CleanedUrl, CleanError> {
    if input.trim() != input || input.chars().any(char::is_control) {
        return Err(CleanError::InvalidUrl);
    }

    let parsed = Url::parse(input).map_err(|_| CleanError::InvalidUrl)?;
    if !matches!(parsed.scheme(), "http" | "https") {
        return Err(CleanError::UnsupportedScheme);
    }
    if !input
        .split_once("://")
        .is_some_and(|(scheme, _)| scheme.eq_ignore_ascii_case(parsed.scheme()))
    {
        return Err(CleanError::InvalidUrl);
    }

    let (base, fragment) = input
        .split_once('#')
        .map_or((input, None), |(base, fragment)| (base, Some(fragment)));
    let mut removed_parameters = 0;
    let mut output = input.to_owned();

    if let Some((path, query)) = base.split_once('?') {
        let retained: Vec<_> = query
            .split('&')
            .filter(|parameter| {
                let key = parameter.split('=').next().unwrap_or_default();
                let tracked = form_urlencoded::parse(key.as_bytes()).any(|(decoded, _)| {
                    TRACKING_KEYS
                        .iter()
                        .any(|known| decoded.eq_ignore_ascii_case(known))
                });
                removed_parameters += usize::from(tracked);
                !tracked
            })
            .collect();

        if removed_parameters > 0 {
            output = path.to_owned();
            if !retained.is_empty() {
                output.push('?');
                output.push_str(&retained.join("&"));
            }
            if let Some(fragment) = fragment {
                output.push('#');
                output.push_str(fragment);
            }
        }
    }

    Ok(CleanedUrl {
        url: output,
        removed_parameters,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn preserves_encoding_order_duplicates_and_fragment() {
        let result = clean_tracking_url(
            "HTTPS://Example.com:443/a%2Fb?id=a%20b&%75TM_source=x&id=a+b&fbclid=y#?gclid=z",
        )
        .unwrap();
        assert_eq!(
            result.url,
            "HTTPS://Example.com:443/a%2Fb?id=a%20b&id=a+b#?gclid=z"
        );
        assert_eq!(result.removed_parameters, 2);
    }

    #[test]
    fn removes_empty_query_when_all_parameters_are_tracking() {
        let result = clean_tracking_url("https://example.com/?gclid=&gclid=x#").unwrap();
        assert_eq!(result.url, "https://example.com/#");
        assert_eq!(result.removed_parameters, 2);
    }

    #[test]
    fn returns_unrecognized_parameters_verbatim() {
        let input = "https://example.com?utm_custom=x&next=%2f&&#";
        let result = clean_tracking_url(input).unwrap();
        assert_eq!(result.url, input);
        assert_eq!(result.removed_parameters, 0);
    }

    #[test]
    fn rejects_invalid_urls_without_echoing_input() {
        assert_eq!(clean_tracking_url("/relative"), Err(CleanError::InvalidUrl));
        assert_eq!(
            clean_tracking_url("https:example.com"),
            Err(CleanError::InvalidUrl)
        );
        assert_eq!(
            clean_tracking_url("file:///tmp/example"),
            Err(CleanError::UnsupportedScheme)
        );
    }
}
