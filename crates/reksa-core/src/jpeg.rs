use exif::{In, Reader, Tag};

const MAX_BYTES: usize = 16 * 1024 * 1024;

#[derive(Debug, Default, PartialEq, Eq)]
pub struct Report {
    pub exif_segments: u32,
    pub xmp_segments: u32,
    pub photoshop_segments: u32,
    pub comments: u32,
    pub gps_detected: bool,
    pub rotation_required: bool,
    pub invalid_exif: bool,
}

fn inspect(input: &[u8], mut segment: impl FnMut(u8, &[u8], &[u8])) -> Result<usize, &'static str> {
    if input.len() > MAX_BYTES {
        return Err("JPEG files must be 16 MiB or smaller.");
    }
    if !input.starts_with(&[0xff, 0xd8]) {
        return Err("Select a JPEG file.");
    }
    let mut offset = 2;
    let mut baseline = false;
    while input.get(offset) == Some(&0xff) {
        let start = offset;
        while input.get(offset) == Some(&0xff) {
            offset += 1;
        }
        let marker = *input.get(offset).ok_or("Incomplete JPEG marker.")?;
        offset += 1;
        if !(0xc0..=0xfe).contains(&marker) || matches!(marker, 0xd0..=0xd9) {
            return Err("Unsupported JPEG marker.");
        }
        let length = input
            .get(offset..offset + 2)
            .ok_or("Incomplete JPEG header.")?;
        let length = usize::from(u16::from_be_bytes([length[0], length[1]]));
        if length < 2 {
            return Err("Invalid JPEG segment length.");
        }
        let end = offset + length;
        let payload = input
            .get(offset + 2..end)
            .ok_or("Truncated JPEG segment.")?;
        if marker == 0xc0 {
            baseline = true;
        }
        if marker == 0xda {
            if !baseline {
                return Err("Only baseline, single-scan JPEGs are supported.");
            }
            let mut scan = end;
            while scan < input.len() {
                if input[scan] != 0xff {
                    scan += 1;
                    continue;
                }
                scan += 1;
                while input.get(scan) == Some(&0xff) {
                    scan += 1;
                }
                match input.get(scan) {
                    Some(0x00 | 0xd0..=0xd7) => scan += 1,
                    Some(0xd9) if scan + 1 == input.len() => return Ok(start),
                    _ => return Err("Unsupported JPEG scan or trailing data."),
                }
            }
            return Err("Missing JPEG end marker.");
        }
        segment(marker, payload, &input[start..end]);
        offset = end;
    }
    Err("Missing JPEG scan.")
}

fn classify(marker: u8, payload: &[u8], report: &mut Report) -> bool {
    match marker {
        0xe1 if payload.starts_with(b"Exif\0\0") => {
            report.exif_segments += 1;
            match Reader::new().read_raw(payload[6..].to_vec()) {
                Ok(exif) => {
                    report.gps_detected |= exif
                        .fields()
                        .any(|field| field.tag.context() == exif::Context::Gps);
                    report.rotation_required |= exif
                        .get_field(Tag::Orientation, In::PRIMARY)
                        .is_some_and(|field| field.value.get_uint(0) != Some(1));
                }
                Err(_) => report.invalid_exif = true,
            }
        }
        0xe1 if payload.starts_with(b"http://ns.adobe.com/xap/1.0/\0")
            || payload.starts_with(b"http://ns.adobe.com/xmp/extension/\0") =>
        {
            report.xmp_segments += 1
        }
        0xed if payload.starts_with(b"Photoshop 3.0\0") => report.photoshop_segments += 1,
        0xfe => report.comments += 1,
        _ => return false,
    }
    true
}

pub fn report(input: &[u8]) -> Result<Report, &'static str> {
    let mut report = Report::default();
    inspect(input, |marker, payload, _| {
        classify(marker, payload, &mut report);
    })?;
    Ok(report)
}

pub fn clean(input: &[u8]) -> Result<Vec<u8>, &'static str> {
    let mut report = Report::default();
    let mut output = vec![0xff, 0xd8];
    let scan = inspect(input, |marker, payload, bytes| {
        if !classify(marker, payload, &mut report) {
            output.extend_from_slice(bytes);
        }
    })?;
    if report.rotation_required || report.invalid_exif {
        return Err("Cannot remove EXIF without risking a change to displayed orientation.");
    }
    output.extend_from_slice(&input[scan..]);
    Ok(output)
}

#[cfg(test)]
mod tests {
    use super::*;

    const FRAME: &[u8] = &[0xff, 0xc0, 0, 2, 0xff, 0xda, 0, 2, 0xff, 0, 9, 0xff, 0xd9];

    #[test]
    fn removes_comments_preserves_other_segments_and_scan() {
        let mut input = vec![0xff, 0xd8, 0xff, 0xe2, 0, 3, 9, 0xff, 0xfe, 0, 3, b'x'];
        input.extend_from_slice(FRAME);
        assert_eq!(report(&input).unwrap().comments, 1);
        let output = clean(&input).unwrap();
        assert_eq!(report(&output).unwrap(), Report::default());
        assert_eq!(&output[..7], &input[..7]);
        assert_eq!(&output[7..], FRAME);
    }

    #[test]
    fn rejects_trailing_data_and_truncated_segments() {
        let mut input = vec![0xff, 0xd8];
        input.extend_from_slice(FRAME);
        input.push(0);
        assert!(clean(&input).is_err());
        assert!(report(&[0xff, 0xd8, 0xff, 0xe1, 0, 20, 0]).is_err());
    }
}
