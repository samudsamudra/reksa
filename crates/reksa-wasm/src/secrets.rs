use wasm_bindgen::prelude::wasm_bindgen;

#[wasm_bindgen(js_name = scanSecrets)]
pub fn scan_secrets(input: &[u8]) -> Result<Vec<u32>, String> {
    let report = reksa_core::secrets::scan(input).map_err(str::to_owned)?;
    let mut result = Vec::with_capacity(1 + 2 * report.findings.len());
    result.push(u32::from(report.truncated));
    for finding in report.findings {
        result.extend([finding.line, finding.kind as u32]);
    }
    Ok(result)
}
