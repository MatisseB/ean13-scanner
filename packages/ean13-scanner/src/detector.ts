import { lumaFromCanvas } from "./luma";
import type { DetectorKind, Ean13Code } from "./types";
import { decodeLuma, initWasm } from "./wasm";

/** Stateless function: take a canvas frame, return a decoded code (or null). */
export type DetectFn = (canvas: HTMLCanvasElement) => Promise<Ean13Code | null>;

/** Result of `buildDetector` — the chosen pipeline plus capability flags. */
export type Detector = {
  kind: DetectorKind;
  detect: DetectFn;
  /** True if the native `BarcodeDetector` constructor exists at all. */
  nativeAvailable: boolean;
  /** True if `forceWasm` was set, regardless of native availability. */
  forced: boolean;
};

type BarcodeDetectorInstance = {
  detect: (source: CanvasImageSource) => Promise<Array<{ rawValue: string }>>;
};

type BarcodeDetectorCtor = {
  new (opts: { formats: string[] }): BarcodeDetectorInstance;
  getSupportedFormats?: () => Promise<string[]>;
};

const getNativeCtor = (): BarcodeDetectorCtor | undefined =>
  (globalThis as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;

const tryBuildNativeDetector = async (): Promise<DetectFn | null> => {
  const ctor = getNativeCtor();
  if (!ctor) return null;
  try {
    const formats = await ctor.getSupportedFormats?.();
    if (!formats?.includes("ean_13")) return null;
    const detector = new ctor({ formats: ["ean_13"] });
    return async (canvas) => (await detector.detect(canvas))[0]?.rawValue ?? null;
  } catch {
    return null;
  }
};

const buildWasmDetector = async (): Promise<DetectFn> => {
  await initWasm();
  return async (canvas) => {
    const buf = lumaFromCanvas(canvas);
    if (!buf) return null;
    return decodeLuma(buf.luma, buf.w, buf.h, false);
  };
};

/**
 * Choose the best available decoder. Native `BarcodeDetector` is preferred
 * when it's present *and* the format is supported (Chromium-family only).
 * Falls back to the bundled wasm everywhere else. `forceWasm = true` skips
 * the native path entirely.
 */
export const buildDetector = async (forceWasm: boolean): Promise<Detector> => {
  const native = forceWasm ? null : await tryBuildNativeDetector();
  const nativeAvailable = forceWasm ? !!getNativeCtor() : !!native;
  if (native) {
    return { kind: "native", detect: native, nativeAvailable, forced: forceWasm };
  }
  const wasm = await buildWasmDetector();
  return { kind: "wasm", detect: wasm, nativeAvailable, forced: forceWasm };
};
