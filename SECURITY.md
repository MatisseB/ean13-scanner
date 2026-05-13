# Security policy

## Reporting a vulnerability

**Don't open public issues for security problems.** Email the maintainer
privately and include:

- A clear description of the issue and its impact.
- Reproduction steps or a proof-of-concept if you have one.
- The commit / version you tested against.

You'll get an acknowledgement within 72 h and a fix timeline within a week.
A coordinated disclosure window (typically 30 days, longer for complex
issues) will be agreed before publication.

For non-security bugs, use regular GitHub issues.

## Threat model

The library does one thing: read pixel data from a `<video>` element, hand
it to a WebAssembly decoder, and return a 13-digit string.

What's inside the trust boundary:

- **WASM sandbox.** The compiled `.wasm` only imports `wasm-bindgen` shims
  for memory and string marshaling. It has no `fetch`, no DOM, no
  filesystem, no storage, no worker spawning. A bug inside the decoder is
  contained to the wasm linear memory.
- **No network.** The library makes zero outbound requests at any point.
  Camera frames stay on-device.
- **No persistence.** No cookies, `localStorage`, `IndexedDB`, or
  `caches` access from the library.
- **Camera consent.** Capture is gated by the browser's `getUserMedia`
  permission prompt. The library cannot enable the camera without user
  consent and is paused automatically when the tab loses visibility.

What's outside the trust boundary:

- **The string returned to `onDetect`.** Treat it as untrusted input —
  validate before using it as a key in a URL, query parameter, database
  lookup, etc. Don't `eval` it. Don't render it as HTML without escaping.
  An attacker who controls a barcode can choose any 13 digits with a valid
  checksum; that's the input you should plan for.
- **The native `BarcodeDetector` path.** When available, the browser's
  built-in decoder is preferred over wasm. That code runs at browser
  privilege level. If the browser itself has a flaw in that API, this
  library inherits it. Setting `forceWasm: true` skips that path entirely
  at the cost of native performance.
- **Consuming application.** This library handles capture + decoding only.
  Storing, transmitting, or rendering scanned codes is the consumer's
  problem.

## Supply chain

Direct dependencies, their roles, and how we manage them:

| Dependency        | Where           | Why it's here                                       |
|-------------------|-----------------|-----------------------------------------------------|
| `zedbar`          | Rust → wasm     | The decoder. Rust port of ZBar, LGPL-3.0-or-later.  |
| `wasm-bindgen`    | Rust → wasm     | JS ↔ Rust glue.                                     |
| `react`/`react-dom` | Demo only     | Used only in the React demo, not the library.       |
| `vite`/`vitest`   | Demo build/test | Demo build chain. Not shipped to consumers.         |

### Automated checks

| Tool                     | Where                                 | Schedule                  |
|--------------------------|---------------------------------------|---------------------------|
| `bun audit`              | `.github/workflows/audit.yml`         | every PR + daily 06:00 UTC|
| `cargo audit` (RustSec)  | `.github/workflows/audit.yml`         | every PR + daily 06:00 UTC|
| Dependabot version PRs   | `.github/dependabot.yml`              | weekly                    |
| Dependabot security PRs  | (always-on)                           | immediately on CVE        |

Locally: `bun run audit` runs both audits.

### 45-day cooldown on routine updates

`.github/dependabot.yml` holds non-security version bumps for 45 days
(major) / 45 days (minor) / 14 days (patch) after publication. The reason
is supply-chain hygiene: fresh package releases occasionally ship malware
(typo-squatting, account compromise, etc.) that gets caught and yanked
within a few weeks. Waiting gives the ecosystem time to surface those.

**Dependabot security updates bypass the cooldown** — CVEs trigger an
immediate PR.

You can tune the windows in `.github/dependabot.yml` if 45 days is too
conservative or aggressive for your fork.

### Pinning

`bun.lock` and `Cargo.lock` are committed. CI uses
`bun install --frozen-lockfile` and `cargo` with the committed `Cargo.lock`,
so what's audited is exactly what's built.

## Hardening recommendations for consumers

If you ship a product that bundles this library, also consider:

- **Content-Security-Policy.** A strict CSP for the host page caps the
  fallout of any vulnerability in your or your dependencies' JS:
  - `script-src 'self' 'wasm-unsafe-eval'` — allow your own JS + wasm,
    block third-party scripts.
  - `connect-src 'self'` — block exfiltration to attacker-controlled hosts.
  - `media-src 'self' blob:` — allow the video element to bind to a
    `MediaStream` (which is exposed as a blob URL).
- **Permissions-Policy.** Restrict camera to first-party only:
  `Permissions-Policy: camera=(self)`.
- **Subresource Integrity.** If you serve the wasm via a CDN, pin its
  hash via SRI on the JS that loads it.
- **Validate the decoded string** before using it in security-sensitive
  contexts. EAN-13 checksum just guarantees that a string is well-formed;
  it doesn't guarantee it's the barcode you expected.
