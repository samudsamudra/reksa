#![forbid(unsafe_code)]

use reksa_core::tracking::{clean_tracking_url, CleanError, CleanedUrl};
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub struct UrlCleaningResult(CleanedUrl);

#[wasm_bindgen]
impl UrlCleaningResult {
    #[wasm_bindgen(getter)]
    pub fn url(&self) -> String {
        self.0.url.clone()
    }

    #[wasm_bindgen(getter, js_name = removedParameters)]
    pub fn removed_parameters(&self) -> usize {
        self.0.removed_parameters
    }
}

#[wasm_bindgen(js_name = cleanTrackingUrl)]
pub fn clean_url(input: &str) -> Result<UrlCleaningResult, String> {
    clean_tracking_url(input)
        .map(UrlCleaningResult)
        .map_err(|error| match error {
            CleanError::InvalidUrl => "Enter a valid absolute URL.".into(),
            CleanError::UnsupportedScheme => "Only HTTP and HTTPS URLs are supported.".into(),
        })
}
mod jpeg;
mod metadata;
mod secrets;
