import {
  acquireCameraStream,
  applyContinuousFocus,
  mapMediaError,
  setTorchOnTrack,
  trackHasTorch,
} from "./camera";
import { resolveConfig } from "./config";
import { buildDetector } from "./detector";
import { createFrameCanvas } from "./frame";
import { createRafLoop } from "./loop";
import { lumaFromCanvas } from "./luma";
import type {
  DecodeProbe,
  Ean13Code,
  FrameCapture,
  Scanner,
  ScannerError,
  ScannerOptions,
  ScannerStatus,
} from "./types";
import { decodeLuma } from "./wasm";

const fail = (
  kind: ScannerError["kind"],
  message: string,
  onStatus: ScannerOptions["onStatus"],
): never => {
  const err: ScannerError = { kind, message };
  onStatus?.({ state: "error", error: err });
  throw new Error(message);
};

const assertEnvironment = (onStatus: ScannerOptions["onStatus"]): void => {
  if (typeof window === "undefined" || !window.isSecureContext) {
    fail("insecure_context", "Camera requires HTTPS or localhost", onStatus);
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    fail("unsupported", "getUserMedia is not supported in this browser", onStatus);
  }
};

const prepareVideoElement = (el: HTMLVideoElement): void => {
  el.setAttribute("playsinline", "true");
  el.setAttribute("muted", "true");
  el.setAttribute("autoplay", "true");
  el.muted = true;
  el.playsInline = true;
};

/**
 * Build a Scanner bound to the given `<video>` element.
 *
 * Lifecycle:
 *   - `start()` acquires the camera and begins decoding.
 *   - `onDetect` fires **once per decoded code**, then the scanner auto-pauses.
 *     The consumer drives "scan again" by calling `resume()` (or `stop()` to
 *     release the camera entirely). This is intentional: the library does not
 *     impose a continuous-scan policy — that belongs in the application.
 *   - `pause()` / `resume()` let callers drive the loop without re-acquiring
 *     the camera. Status transitions are emitted via `onStatus`.
 *   - Visibility changes (tab hidden) transiently pause/resume; they do *not*
 *     override a sticky pause that came from `pause()` or a detection.
 */
export const createScanner = async (opts: ScannerOptions): Promise<Scanner> => {
  assertEnvironment(opts.onStatus);

  if (!(opts.videoElement instanceof HTMLVideoElement)) {
    throw new Error("createScanner: `videoElement` must be an HTMLVideoElement");
  }
  const video = opts.videoElement;
  prepareVideoElement(video);

  const config = resolveConfig(opts);
  const detector = await buildDetector(config.forceWasm);
  opts.onDebug?.({
    kind: "detector",
    detector: detector.kind,
    forced: detector.forced,
    nativeAvailable: detector.nativeAvailable,
  });

  const frame = createFrameCanvas(config.maxDecodeLongAxis);
  const setStatus = (s: ScannerStatus): void => opts.onStatus?.(s);

  let stream: MediaStream | null = null;
  let frames = 0;
  let fpsWindowAt = 0;
  // Distinguishes a pause that visibility-restore should NOT undo (sticky)
  // from a transient visibility pause (auto-resumed when the tab is shown).
  let stickyPaused = false;

  const runningStatus = (): ScannerStatus => {
    const track = stream?.getVideoTracks()[0];
    return {
      state: "running",
      detector: detector.kind,
      torchAvailable: !!track && trackHasTorch(track),
    };
  };

  const tick = async (now: number): Promise<void> => {
    const dims = frame.draw(video);
    if (!dims) return;
    frames++;
    const t0 = performance.now();
    let code: Ean13Code | null = null;
    try {
      code = await detector.detect(frame.canvas);
    } catch (e) {
      opts.onDebug?.({
        kind: "error",
        where: "tick.detect",
        message: e instanceof Error ? e.message : String(e),
      });
    }
    const ms = performance.now() - t0;
    opts.onDebug?.({ kind: "frame", frame: frames, w: dims.w, h: dims.h, ms, result: code });
    if (now - fpsWindowAt >= 1000) {
      opts.onFrame?.(frames);
      frames = 0;
      fpsWindowAt = now;
    }
    if (code) {
      // Auto-pause first so consumer's `onDetect` callback observes a
      // consistent paused state (and can synchronously call `resume()` if it
      // wants continuous behaviour).
      loop.stop();
      stickyPaused = true;
      setStatus({ state: "paused", detector: detector.kind });
      opts.onDetect(code);
    }
  };

  const loop = createRafLoop(config.intervalMs, tick);

  const onVisibilityChange = (): void => {
    if (document.hidden) {
      if (!loop.isRunning()) return;
      loop.stop();
      // Transient pause — `stickyPaused` stays false so we auto-resume.
      setStatus({ state: "paused", detector: detector.kind });
      return;
    }
    if (!stream || stickyPaused || loop.isRunning()) return;
    fpsWindowAt = performance.now();
    setStatus(runningStatus());
    loop.start();
  };

  const start = async (): Promise<void> => {
    if (stream) {
      // Re-arm after a sticky pause without re-acquiring the camera.
      stickyPaused = false;
      fpsWindowAt = performance.now();
      setStatus(runningStatus());
      loop.start();
      return;
    }
    setStatus({ state: "starting" });
    try {
      stream = await acquireCameraStream(config.cameraResolutions, config.cameraFacing);
    } catch (e) {
      setStatus({ state: "error", error: mapMediaError(e) });
      throw e;
    }
    video.srcObject = stream;
    try {
      await video.play();
    } catch (e) {
      setStatus({ state: "error", error: mapMediaError(e) });
      throw e;
    }
    const track = stream.getVideoTracks()[0];
    if (track) applyContinuousFocus(track);
    document.addEventListener("visibilitychange", onVisibilityChange);
    stickyPaused = false;
    fpsWindowAt = performance.now();
    setStatus(runningStatus());
    loop.start();
  };

  const pause = (): void => {
    if (!loop.isRunning()) return;
    loop.stop();
    stickyPaused = true;
    setStatus({ state: "paused", detector: detector.kind });
  };

  const resume = (): void => {
    if (!stream || loop.isRunning()) return;
    stickyPaused = false;
    fpsWindowAt = performance.now();
    setStatus(runningStatus());
    loop.start();
  };

  const stop = (): void => {
    loop.stop();
    document.removeEventListener("visibilitychange", onVisibilityChange);
    for (const t of stream?.getTracks() ?? []) t.stop();
    stream = null;
    video.srcObject = null;
    stickyPaused = false;
    setStatus({ state: "idle" });
  };

  const setTorch = async (on: boolean): Promise<boolean> => {
    const track = stream?.getVideoTracks()[0];
    return track ? setTorchOnTrack(track, on) : false;
  };

  const decodeCurrent = async (): Promise<DecodeProbe | null> => {
    const dims = frame.draw(video);
    if (!dims) return null;
    const t0 = performance.now();
    let result: Ean13Code | null = null;
    try {
      const buf = lumaFromCanvas(frame.canvas);
      if (buf) result = await decodeLuma(buf.luma, buf.w, buf.h, true);
    } catch (e) {
      opts.onDebug?.({
        kind: "error",
        where: "decodeCurrent",
        message: e instanceof Error ? e.message : String(e),
      });
    }
    const ms = performance.now() - t0;
    opts.onDebug?.({ kind: "manual", w: dims.w, h: dims.h, ms, result });
    return { result, ms, w: dims.w, h: dims.h, detector: detector.kind };
  };

  const captureFrame = (): FrameCapture | null => {
    const dims = frame.draw(video);
    if (!dims) return null;
    const dataUrl = frame.toDataUrl();
    return dataUrl ? { dataUrl, w: dims.w, h: dims.h } : null;
  };

  return {
    start,
    stop,
    pause,
    resume,
    setTorch,
    getDetector: () => (stream ? detector.kind : null),
    decodeCurrent,
    captureFrame,
  };
};
