# ean13-scanner

> ⚠️ **Experimental / POC.** This is a test project — not production-ready.
> APIs may change without notice, the decoder hasn't been fuzzed beyond
> upstream `zedbar`'s test suite, and no version is on any registry yet.
> Don't depend on it for anything you care about.

EAN-13 barcode scanner for the browser. A Rust → WebAssembly decoder
(wrapping [zedbar](https://github.com/eventualbuddha/zedbar)) plus a small
TypeScript camera-orchestration layer. Roughly 50 KB of wasm + 8 KB of TS.

## Install

```sh
npm install ean13-scanner
# or
bun add ean13-scanner
```

The package ships the pre-built wasm under `crates/ean13-scanner/pkg/`. No
Rust toolchain required for consumers.

## Use

```ts
import { createScanner } from "ean13-scanner";

const scanner = await createScanner({
  videoElement: document.querySelector("video")!,
  onDetect: (code) => console.log("scanned", code),
  onStatus: (s) => console.log(s.state),
});

await scanner.start();
// ... later
scanner.stop();
```

The scanner prefers the browser's native `BarcodeDetector` when available and
the format is supported (Chromium-family). Otherwise it falls back to the
bundled wasm. Pass `forceWasm: true` to skip the native path entirely.

### Offline decoding

If you already have grayscale pixel data, decode directly:

```ts
import { decodeLuma, initWasm } from "ean13-scanner";

await initWasm();
const code = await decodeLuma(luma, width, height); // or pass `true` for thorough mode
```

`thorough` enables zedbar's inverted-image retry — useful for white-on-dark
prints. Costs ~2× on frames where the normal pass finds nothing; free on
successful decodes.

### Utilities

- `computeCheckDigit(first12)` — compute the EAN-13 check digit
- `isValidEan13(code)` — validate a 13-digit string
- `generateEan13Luma(code, moduleWidth?, height?)` — render a synthetic test
  pattern (note: zedbar's pipeline is tuned for real photos and may not decode
  perfectly clean output back)
- `lumaFromCanvas(canvas)` — RGBA → 8-bit grayscale (BT.601)

## Scanner API

```ts
type Scanner = {
  start: () => Promise<void>;
  stop: () => void;
  setTorch: (on: boolean) => Promise<boolean>;
  getDetector: () => "native" | "wasm" | null;
  decodeCurrent: () => Promise<DecodeProbe | null>;  // one-shot thorough probe
  captureFrame: () => FrameCapture | null;            // current frame as PNG dataURL
};
```

`createScanner` options:

```ts
type ScannerOptions = {
  videoElement: HTMLVideoElement;
  onDetect: (code: string) => void;
  onStatus?: (status: ScannerStatus) => void;
  onFrame?: (fps: number) => void;
  onDebug?: (event: ScannerDebugEvent) => void;
  fps?: number;                // default 14
  forceWasm?: boolean;         // skip native BarcodeDetector
};
```

## Security model

The library is sandbox-by-construction: the wasm module imports only
`wasm-bindgen` memory shims. It has no `fetch`, no DOM, no filesystem, no
storage, no worker spawning. The decoder can't escape its linear memory.

What that means for you:

- The string you receive from `onDetect` is **untrusted input**. An attacker
  who controls a barcode can choose any 13 digits with a valid checksum.
  Don't render it as HTML or use it as a URL parameter without escaping.
- Camera capture is gated by browser permission (`getUserMedia`). The
  library cannot enable the camera without the user consenting.
- The library makes zero network requests. Frames stay on-device.

See the repository [`SECURITY.md`](https://github.com/your-username/ean13-scanner/blob/main/SECURITY.md)
for the full threat model + how to report vulnerabilities.

## Licensing

The TypeScript and the wrapping Rust crate are **Apache-2.0**.

The bundled wasm statically links `zedbar` (LGPL-3.0-or-later), so the
distributed `.wasm` file inherits LGPL terms — anyone redistributing it must
allow users to relink with a modified `zedbar`. See `NOTICE` for the full
compliance summary.

For a permissive-only artifact, replace `zedbar` in `Cargo.toml` and rebuild.
