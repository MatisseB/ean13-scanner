/**
 * Lazy wasm loader + thin typed wrappers around `decode_ean13`.
 *
 * The wasm artifact is built by `wasm-pack` into `crates/ean13-scanner/pkg/`.
 * `init()` is memoized so callers can request it freely; it costs one fetch +
 * compile on the first call and is a no-op thereafter.
 */

import init, { decode_ean13 } from "../crates/ean13-scanner/pkg";
import type { Ean13Code } from "./types";

let ready: Promise<void> | null = null;

/** Ensure the wasm module is initialised. Memoized — call freely. */
export const initWasm = (): Promise<void> => {
  if (!ready) ready = init().then(() => undefined);
  return ready;
};

/**
 * Decode an EAN-13 from grayscale pixel data.
 *
 * `thorough` enables zedbar's inverted-image retry. Use `false` (default) in
 * the live scan loop where many frames per second flow through; use `true`
 * for one-shot user-triggered probes.
 */
export const decodeLuma = async (
  luma: Uint8Array,
  width: number,
  height: number,
  thorough = false,
): Promise<Ean13Code | null> => {
  await initWasm();
  return decode_ean13(luma, width, height, thorough) ?? null;
};
