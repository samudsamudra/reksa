use std::{
    fmt::{self, Write},
    io::Cursor,
};
use wasm_bindgen::prelude::wasm_bindgen;

struct Preview(String);

impl Write for Preview {
    fn write_str(&mut self, text: &str) -> fmt::Result {
        for character in text.chars() {
            if self.0.len() + character.len_utf8() > 512 {
                return Err(fmt::Error);
            }
            self.0.push(character);
        }
        Ok(())
    }
}

#[wasm_bindgen(js_name = readExif)]
pub fn read_exif(input: &[u8]) -> Result<Vec<String>, String> {
    if input.len() > 16 * 1024 * 1024 {
        return Err("Select a file no larger than 16 MiB.".into());
    }
    let metadata = match exif::Reader::new().read_from_container(&mut Cursor::new(input)) {
        Ok(metadata) => metadata,
        Err(exif::Error::NotFound(_)) => return Ok(Vec::new()),
        Err(_) => {
            return Err(
                "Could not read EXIF. The format may be unsupported or the file damaged.".into(),
            )
        }
    };
    let mut output = Vec::new();
    for field in metadata.fields().take(201) {
        if output.len() == 400 {
            output.push(String::new());
            break;
        }
        let mut preview = Preview(String::new());
        if write!(preview, "{}", field.display_value()).is_err() {
            preview.0.push_str(" [truncated]");
        }
        output.extend([format!("{} ({})", field.tag, field.ifd_num), preview.0]);
    }
    Ok(output)
}
