/** A decoded EAN-13 string — 13 ASCII digits, validated checksum. */
export type Ean13Code = string;

export type ScannerErrorKind =
  | "permission_denied"
  | "no_camera"
  | "camera_in_use"
  | "insecure_context"
  | "unsupported"
  | "unknown";

export type ScannerError = {
  kind: ScannerErrorKind;
  message: string;
  cause?: unknown;
};

/** Which pipeline is actively decoding. */
export type DetectorKind = "native" | "wasm";

export type ScannerStatus =
  | { state: "idle" }
  | { state: "starting" }
  | { state: "running"; detector: DetectorKind; torchAvailable: boolean }
  | { state: "paused"; detector: DetectorKind }
  | { state: "error"; error: ScannerError };

/** Diagnostic events for building dev UIs. Optional — no overhead if unused. */
export type ScannerDebugEvent =
  | { kind: "detector"; detector: DetectorKind; forced: boolean; nativeAvailable: boolean }
  | { kind: "frame"; frame: number; w: number; h: number; ms: number; result: Ean13Code | null }
  | { kind: "manual"; w: number; h: number; ms: number; result: Ean13Code | null }
  | { kind: "error"; where: string; message: string };

export type DecodeProbe = {
  result: Ean13Code | null;
  ms: number;
  w: number;
  h: number;
  detector: DetectorKind;
};

export type FrameCapture = {
  dataUrl: string;
  w: number;
  h: number;
};

/** Resolution hint passed to `getUserMedia` (best-effort, browser may downgrade). */
export type ResolutionHint = { width: number; height: number };

export type ScannerOptions = {
  /** The `<video>` element the camera stream will be attached to. */
  videoElement: HTMLVideoElement;
  /** Fires with the 13-digit code each time a barcode is decoded. */
  onDetect: (code: Ean13Code) => void;
  /** Optional lifecycle status updates. */
  onStatus?: (status: ScannerStatus) => void;
  /** Optional FPS reporting (frames per second the decoder is processing). */
  onFrame?: (fps: number) => void;
  /** Optional per-frame diagnostic stream. Useful for debug panels. */
  onDebug?: (event: ScannerDebugEvent) => void;
  /** Decoder target frame rate. Default 14. */
  fps?: number;
  /** Skip the native `BarcodeDetector` even if available. Default false. */
  forceWasm?: boolean;
  /**
   * Max pixel count along the long axis of decoded frames. Frames captured
   * larger than this are scaled down before being handed to the decoder.
   * EAN-13 needs ≥ 2 px/module → ~200 px barcode width minimum, so 1280 px on
   * the long axis still leaves >300 px even when the barcode covers a third
   * of the frame. Default 1280.
   */
  maxDecodeLongAxis?: number;
  /** Camera selection hint. Default `"environment"` (rear-facing). */
  cameraFacing?: "user" | "environment";
  /**
   * Resolutions tried in order when acquiring the stream. The first one that
   * the browser accepts wins. Default: 1920×1080 → 1280×720 → 640×480.
   */
  cameraResolutions?: ReadonlyArray<ResolutionHint>;
};

export type Scanner = {
  /** Acquire the camera, attach to the video element, start decoding. */
  start: () => Promise<void>;
  /** Stop the camera and release resources. */
  stop: () => void;
  /**
   * Stop the decode loop but keep the camera acquired. Status becomes
   * `paused`. The scanner is also paused automatically after each successful
   * `onDetect` — the consumer chooses when (or if) to `resume()`.
   */
  pause: () => void;
  /**
   * Re-arm the decode loop after a `pause()` or after the auto-pause that
   * follows a detection. No-op if the camera isn't acquired.
   */
  resume: () => void;
  /** Toggle the device torch. Returns true if applied. */
  setTorch: (on: boolean) => Promise<boolean>;
  /** Which decoder pipeline is active. `null` until `start()` succeeds. */
  getDetector: () => DetectorKind | null;
  /** One-shot decode against the current frame; uses the thorough wasm pass. */
  decodeCurrent: () => Promise<DecodeProbe | null>;
  /** Capture the current decoder-input frame as a PNG dataURL. */
  captureFrame: () => FrameCapture | null;
};
