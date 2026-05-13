/**
 * @license Apache-2.0
 *
 * EAN-13 scanner library — a thin TypeScript shell around a Rust-compiled
 * WebAssembly decoder. The wasm artifact is built from the `zedbar` Rust crate
 * and is therefore subject to LGPL-3.0-or-later when redistributed (see
 * NOTICE).
 */

export { createScanner } from "./scanner";
export { decodeLuma, initWasm } from "./wasm";
export { lumaFromCanvas, lumaFromImageData } from "./luma";
export { computeCheckDigit, generateEan13Luma, isValidEan13, lumaToCanvas } from "./ean13";

export {
  DEFAULT_CAMERA_FACING,
  DEFAULT_CAMERA_RESOLUTIONS,
  DEFAULT_FPS,
  DEFAULT_MAX_DECODE_LONG_AXIS,
} from "./config";

export type {
  DecodeProbe,
  DetectorKind,
  Ean13Code,
  FrameCapture,
  ResolutionHint,
  Scanner,
  ScannerDebugEvent,
  ScannerError,
  ScannerErrorKind,
  ScannerOptions,
  ScannerStatus,
} from "./types";
