//! Thin wasm wrapper around `zedbar` scoped to the EAN-13 symbology.
//!
//! Exposes a single decode entry point. `thorough = true` enables zedbar's
//! inverted retry — costs ~2× on frames where the normal pass finds nothing,
//! but picks up white-on-dark prints (foil, screens, dark packaging). Use the
//! fast path in the live tick loop and the thorough path for one-shot user
//! probes.

use wasm_bindgen::prelude::*;
use zedbar::config::Ean13;
use zedbar::{DecoderConfig, Image, Scanner, symbol::SymbolType};

/// Decode an EAN-13 from row-major 8-bit grayscale (luma).
///
/// Returns the 13-digit string on success, `None` otherwise.
#[wasm_bindgen]
pub fn decode_ean13(luma: &[u8], width: u32, height: u32, thorough: bool) -> Option<String> {
    let mut img = Image::from_gray(luma, width, height).ok()?;
    let cfg = DecoderConfig::new().enable(Ean13).test_inverted(thorough);
    let mut scanner = Scanner::with_config(cfg);
    for sym in scanner.scan(&mut img).iter() {
        if sym.symbol_type() == SymbolType::Ean13 {
            if let Some(s) = sym.data_string() {
                return Some(s.to_string());
            }
        }
    }
    None
}
