use reksa_core::jpeg;
use wasm_bindgen::prelude::wasm_bindgen;

#[wasm_bindgen(js_name = inspectJpeg)]
pub fn inspect_jpeg(input: &[u8]) -> Result<Vec<u32>, String> {
    let report = jpeg::report(input).map_err(str::to_owned)?;
    Ok(vec![
        report.exif_segments,
        report.xmp_segments,
        report.photoshop_segments,
        report.comments,
        u32::from(report.gps_detected),
        u32::from(report.rotation_required),
        u32::from(report.invalid_exif),
    ])
}

#[wasm_bindgen(js_name = cleanJpeg)]
pub fn clean_jpeg(input: &[u8]) -> Result<Vec<u8>, String> {
    jpeg::clean(input).map_err(str::to_owned)
}
