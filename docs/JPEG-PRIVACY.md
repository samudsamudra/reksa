# JPEG Privacy Tool

Open the JPEG Metadata Inspector & Cleaner from the tools directory. Pick a JPEG and inspect its report or clean it and download a new copy. A Web Worker calls the Rust WebAssembly module on the device. No image is sent to the API.

The tool scans the marker structure of baseline, single-scan JPEGs up to 16 MiB. Cleaning strips recognized EXIF, XMP, Photoshop APP13, and JPEG comment segments without decoding or recompressing image data. It re-scans the output for the same target segments and shows before and after counts. The original file is preserved.

The parser rejects progressive and multi-scan files, trailing bytes, and malformed segment lengths. Cleaning refuses malformed EXIF and files whose primary EXIF orientation is non-default. Unrecognized segments, color profiles, image pixels, and possible embedded information outside the targeted segments are not sanitized. The report is not proof of anonymity or image decodability.

Regenerate the browser assets using the procedure in [URL Tracking Cleaner](URL-CLEANER.md), then run `node --test apps/web/tests/*.test.mjs`.
