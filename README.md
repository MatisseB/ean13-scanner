# ean13-scanner

> ⚠️ **Experimental / POC.** This is a test project — not production-ready.
> APIs may change without notice, the decoder hasn't been fuzzed beyond
> upstream `zedbar`'s test suite, and no version is on any registry yet.
> Don't depend on it for anything you care about.

### 🔗 Live demo: **<https://barcode.matissebrard.com/>**

Open it on your phone — needs camera permission and a real barcode in frame.

Phone-friendly EAN-13 barcode scanner. Rust → WebAssembly decoder
(via [zedbar](https://github.com/eventualbuddha/zedbar), a Rust port of ZBar)
with a small TypeScript camera-orchestration layer on top. Native
`BarcodeDetector` is used when the browser exposes it; wasm is the fallback
everywhere else.

This repository is a Bun workspace with two artifacts:

- **`packages/ean13-scanner/`** — the library (Rust crate + TypeScript shell).
  Publishable to npm; no React dependency.
- **`apps/demo/`** — a React demo consuming the library, with a scanner UI, a
  diagnostics page, and a debug panel for inspecting decode behaviour.

## Layout

```
.
├── packages/ean13-scanner/         # library (Apache-2.0 + LGPL via wasm)
│   ├── crates/ean13-scanner/       # Rust crate compiled to wasm
│   │   ├── src/lib.rs              # single decode_ean13 entry
│   │   └── pkg/                    # wasm-pack output (build artifact)
│   └── src/                        # TS API: createScanner, decodeLuma, ...
├── apps/demo/                      # React POC (Apache-2.0)
├── e2e/                            # Playwright spec across 5 device profiles
├── flake.nix                       # Nix dev shell (Rust toolchain + browsers)
└── playwright.config.ts
```

## Prerequisites

- Bun ≥ 1.1
- Rust ≥ 1.85 with `wasm32-unknown-unknown`
- `wasm-pack` (or get it via the Nix flake)

```sh
rustup target add wasm32-unknown-unknown
cargo install wasm-pack
```

On NixOS, `nix develop` provides everything (Rust, `wasm-pack`, `binaryen` for
`wasm-opt`, and Playwright-compatible browsers).

## Quick start

```sh
bun install
bun run wasm:dev      # compile the Rust crate to wasm (or `bun run wasm` for release)
bun run dev           # start the Vite dev server on 0.0.0.0:5173
```

Open `http://<your-lan-ip>:5173` from your phone. Camera APIs require a secure
context — for LAN testing add `:https`:

```sh
bun run dev:https     # vite + @vitejs/plugin-basic-ssl
```

## Production build

```sh
bun run wasm          # release wasm + wasm-opt
bun run build         # tsc + vite build → apps/demo/dist
```

## Tests

```sh
bun run test:rust     # Rust unit tests for the wasm crate (currently a smoke test)
bun run test          # vitest across all workspaces
bun run test:e2e      # Playwright matrix (Chromium / Firefox / WebKit, desktop + mobile)
bun run lint          # Biome lint
bun run verify        # cargo + wasm:dev + lint + tsc + vitest + production build
```

## Install from a release artifact

This repo is **not** published on npm. Releases ship as a tarball attached to
the matching GitHub Release. Install directly:

```sh
bun  add https://github.com/<owner>/<repo>/releases/download/v0.2.0/ean13-scanner-0.2.0.tgz
npm  install   https://github.com/<owner>/<repo>/releases/download/v0.2.0/ean13-scanner-0.2.0.tgz
pnpm add       https://github.com/<owner>/<repo>/releases/download/v0.2.0/ean13-scanner-0.2.0.tgz
```

The tarball is built by `.github/workflows/release.yml` on every `v*` tag.
You can also grab tarballs from `workflow_dispatch` runs under the
**Actions** tab (90-day retention).

## Using the library

```ts
import { createScanner } from "ean13-scanner";

const scanner = await createScanner({
  videoElement: document.getElementById("camera") as HTMLVideoElement,
  onDetect: (code) => {
    console.log("scanned", code);
  },
});

await scanner.start();
// ... later
scanner.stop();
```

Also exported:

- `decodeLuma(luma, w, h, thorough?)` — decode an arbitrary luma buffer
- `initWasm()` — manually warm the wasm module
- `lumaFromCanvas(canvas)` — RGBA → 8-bit grayscale (ITU-R BT.601)
- `computeCheckDigit`, `isValidEan13`, `generateEan13Luma`, `lumaToCanvas`
- All scanner types: `Scanner`, `ScannerOptions`, `ScannerStatus`, ...

## Security

The library is sandbox-by-construction: the compiled wasm has zero
capability imports beyond `wasm-bindgen` memory shims. No network, no DOM,
no storage, no worker spawning — even a bug in the decoder can't escape its
linear memory. See [SECURITY.md](./SECURITY.md) for the full threat model
and supply-chain policy.

Audits run on every PR and daily via GitHub Actions:

```sh
bun run audit         # bun audit + cargo audit
```

Dependabot is configured with a **45-day cooldown** on routine version
bumps (CVEs bypass the cooldown), so fresh-from-the-oven malware in
transitive deps gets caught by the wider ecosystem before it lands here.

## Licensing

- All TypeScript and Rust source in this repo is **Apache-2.0**.
- The compiled `.wasm` statically links `zedbar`, which is **LGPL-3.0-or-later**.
  The artifact and any distribution that bundles it inherit LGPL terms — users
  must be able to relink with a modified `zedbar`. See `NOTICE` for the full
  compliance summary.

If you ever need a permissive-only artifact, the seam to swap is `zedbar` in
`packages/ean13-scanner/crates/ean13-scanner/Cargo.toml`.
