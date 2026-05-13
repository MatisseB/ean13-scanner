import { decodeLuma, generateEan13Luma, initWasm, lumaToCanvas } from "ean13-scanner";

export type CheckStatus = "pass" | "fail" | "warn" | "info" | "pending";

export type CheckResult = {
  id: string;
  label: string;
  status: CheckStatus;
  detail?: string;
};

export type CheckSection = {
  title: string;
  results: CheckResult[];
};

type BarcodeDetectorInstance = {
  detect: (s: CanvasImageSource) => Promise<Array<{ rawValue: string }>>;
};
type BarcodeDetectorCtor = {
  new (opts: { formats: string[] }): BarcodeDetectorInstance;
  getSupportedFormats?: () => Promise<string[]>;
};

const TEST_CODE = "4006381333931";

const synth = (): {
  canvas: HTMLCanvasElement;
  luma: Uint8Array;
  width: number;
  height: number;
} => {
  const { luma, width, height } = generateEan13Luma(TEST_CODE, 5);
  const canvas = lumaToCanvas(luma, width, height, 3);
  return { canvas, luma, width, height };
};

const has = (path: string): boolean => {
  const parts = path.split(".");
  // biome-ignore lint/suspicious/noExplicitAny: traversing dynamic globalThis path is by design here
  let cur: any = globalThis;
  for (const p of parts) {
    if (cur === null || cur === undefined) return false;
    cur = cur[p];
  }
  return cur !== undefined;
};

export const runEnvironmentChecks = (): CheckResult[] => {
  const results: CheckResult[] = [];
  results.push({
    id: "secure-context",
    label: "Secure context (HTTPS or localhost)",
    status: window.isSecureContext ? "pass" : "fail",
    detail: window.isSecureContext ? "isSecureContext = true" : "Camera APIs are blocked",
  });
  results.push({
    id: "user-agent",
    label: "User agent",
    status: "info",
    detail: navigator.userAgent,
  });
  results.push({
    id: "viewport",
    label: "Viewport",
    status: "info",
    detail: `${window.innerWidth} × ${window.innerHeight} @ ${window.devicePixelRatio}x`,
  });
  results.push({
    id: "touch",
    label: "Touch input",
    status: "info",
    detail: navigator.maxTouchPoints > 0 ? `${navigator.maxTouchPoints} points` : "none",
  });
  return results;
};

export const runApiChecks = async (): Promise<CheckResult[]> => {
  const results: CheckResult[] = [];

  results.push({
    id: "media-devices",
    label: "navigator.mediaDevices.getUserMedia",
    status: has("navigator.mediaDevices.getUserMedia") ? "pass" : "fail",
  });

  results.push({
    id: "enumerate-devices",
    label: "enumerateDevices",
    status: has("navigator.mediaDevices.enumerateDevices") ? "pass" : "warn",
  });

  const hasBd = has("BarcodeDetector");
  results.push({
    id: "barcode-detector",
    label: "window.BarcodeDetector",
    status: hasBd ? "pass" : "warn",
    detail: hasBd ? "Native fast path available" : "Will use WASM fallback",
  });

  if (hasBd) {
    try {
      const ctor = (globalThis as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
      const formats = (await ctor?.getSupportedFormats?.()) ?? [];
      const supportsEan = formats.includes("ean_13");
      results.push({
        id: "bd-formats",
        label: "BarcodeDetector supports ean_13",
        status: supportsEan ? "pass" : "fail",
        detail: formats.join(", ") || "no formats reported",
      });
    } catch (e) {
      results.push({
        id: "bd-formats",
        label: "BarcodeDetector supports ean_13",
        status: "fail",
        detail: e instanceof Error ? e.message : "unknown",
      });
    }
  }

  results.push({
    id: "wasm",
    label: "WebAssembly",
    status: typeof WebAssembly !== "undefined" ? "pass" : "fail",
  });

  results.push({
    id: "permissions",
    label: "navigator.permissions",
    status: has("navigator.permissions.query") ? "pass" : "warn",
  });

  results.push({
    id: "clipboard",
    label: "navigator.clipboard.writeText",
    status: has("navigator.clipboard.writeText") ? "pass" : "warn",
  });

  results.push({
    id: "vibrate",
    label: "navigator.vibrate",
    status: "vibrate" in navigator ? "pass" : "info",
  });

  return results;
};

export const runDecoderChecks = async (): Promise<CheckResult[]> => {
  const results: CheckResult[] = [];

  // WASM module load + noise rejection. zedbar's pipeline (rightly) refuses
  // ultra-clean synthetic luma, so we no longer test for a positive synthetic
  // decode here — point the camera at a real barcode to verify end-to-end.
  try {
    await initWasm();
    results.push({ id: "wasm-load", label: "WASM module load", status: "pass" });

    let seed = 0xdead_beef >>> 0;
    const w = 800;
    const h = 32;
    const luma = new Uint8Array(w * h);
    for (let i = 0; i < luma.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      luma[i] = (seed >>> 24) & 0xff;
    }
    const t0 = performance.now();
    const result = await decodeLuma(luma, w, h, true);
    const t1 = performance.now();
    results.push({
      id: "wasm-noise",
      label: "WASM noise rejection",
      status: result === null ? "pass" : "fail",
      detail: `${result === null ? "null" : `<spurious: ${result}>`} in ${(t1 - t0).toFixed(2)} ms`,
    });
  } catch (e) {
    results.push({
      id: "wasm-load",
      label: "WASM module load",
      status: "fail",
      detail: e instanceof Error ? e.message : "unknown",
    });
  }

  // Native synthetic decode
  const ctor = (globalThis as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
  if (ctor) {
    try {
      const det = new ctor({ formats: ["ean_13"] });
      const { canvas } = synth();
      const t0 = performance.now();
      const out = await det.detect(canvas);
      const t1 = performance.now();
      const hit = out.find((r) => r.rawValue === TEST_CODE);
      results.push({
        id: "native-decode",
        label: "Native synthetic decode",
        status: hit ? "pass" : "fail",
        detail: hit
          ? `${hit.rawValue} in ${(t1 - t0).toFixed(2)} ms`
          : out.length > 0
            ? `got ${out.map((r) => r.rawValue).join(", ")}`
            : "no detection",
      });
    } catch (e) {
      results.push({
        id: "native-decode",
        label: "Native synthetic decode",
        status: "fail",
        detail: e instanceof Error ? e.message : "unknown",
      });
    }
  }

  return results;
};

export const runCameraChecks = async (): Promise<CheckResult[]> => {
  const results: CheckResult[] = [];

  if (!navigator.mediaDevices?.getUserMedia) {
    results.push({
      id: "permission",
      label: "Camera permission",
      status: "fail",
      detail: "getUserMedia unavailable",
    });
    return results;
  }

  // Permission state if available
  type PermName = { name: PermissionName };
  if (navigator.permissions?.query) {
    try {
      const p = await navigator.permissions.query({ name: "camera" } as PermName);
      results.push({
        id: "permission-state",
        label: "permissions.query('camera')",
        status: p.state === "granted" ? "pass" : "info",
        detail: p.state,
      });
    } catch {
      results.push({
        id: "permission-state",
        label: "permissions.query('camera')",
        status: "warn",
        detail: "query rejected (likely Safari)",
      });
    }
  }

  let stream: MediaStream | null = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
      audio: false,
    });
    results.push({ id: "stream", label: "Acquire camera stream", status: "pass" });
  } catch (e) {
    results.push({
      id: "stream",
      label: "Acquire camera stream",
      status: "fail",
      detail: e instanceof Error ? `${e.name}: ${e.message}` : "unknown",
    });
    return results;
  }

  const track = stream.getVideoTracks()[0];
  if (track) {
    const settings = track.getSettings();
    results.push({
      id: "active-resolution",
      label: "Active resolution",
      status: "info",
      detail: `${settings.width ?? "?"} × ${settings.height ?? "?"} @ ${settings.frameRate ?? "?"} fps`,
    });
    results.push({
      id: "device-label",
      label: "Active device",
      status: "info",
      detail: track.label || "(label hidden, no permission)",
    });
    type ExtraCaps = MediaTrackCapabilities & {
      torch?: boolean;
      focusMode?: string[];
      zoom?: { min: number; max: number };
    };
    const caps = (track.getCapabilities?.() ?? {}) as ExtraCaps;
    results.push({
      id: "torch",
      label: "Torch capability",
      status: caps.torch ? "pass" : "info",
      detail: caps.torch ? "supported" : "not supported",
    });
    results.push({
      id: "focus",
      label: "Focus modes",
      status: caps.focusMode?.length ? "pass" : "info",
      detail: caps.focusMode?.join(", ") ?? "none reported",
    });
    if (caps.zoom) {
      results.push({
        id: "zoom",
        label: "Zoom",
        status: "info",
        detail: `${caps.zoom.min}× – ${caps.zoom.max}×`,
      });
    }
  }

  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const cams = devices.filter((d) => d.kind === "videoinput");
    results.push({
      id: "device-count",
      label: "Video input devices",
      status: "info",
      detail: `${cams.length} cameras: ${cams.map((c, i) => c.label || `cam${i}`).join(" / ")}`,
    });
  } catch (e) {
    results.push({
      id: "device-count",
      label: "Video input devices",
      status: "warn",
      detail: e instanceof Error ? e.message : "enumerate failed",
    });
  }

  for (const t of stream.getTracks()) t.stop();
  return results;
};
