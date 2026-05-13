import type { ResolutionHint, ScannerError } from "./types";

type FocusCaps = MediaTrackCapabilities & { focusMode?: string[] };
type TorchCaps = MediaTrackCapabilities & { torch?: boolean };
type ExtraConstraint = MediaTrackConstraintSet & { focusMode?: string; torch?: boolean };

/**
 * Try each resolution hint in order; return the first stream the browser
 * accepts. Rethrows the last error if all fail.
 */
export const acquireCameraStream = async (
  resolutions: ReadonlyArray<ResolutionHint>,
  facing: "user" | "environment",
): Promise<MediaStream> => {
  let lastErr: unknown;
  for (const r of resolutions) {
    try {
      return await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facing },
          width: { ideal: r.width },
          height: { ideal: r.height },
        },
        audio: false,
      });
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
};

/** Best-effort: enable continuous autofocus on the track if the device supports it. */
export const applyContinuousFocus = (track: MediaStreamTrack): void => {
  const caps = (track.getCapabilities?.() ?? {}) as FocusCaps;
  if (!caps.focusMode?.includes("continuous")) return;
  track
    .applyConstraints({ advanced: [{ focusMode: "continuous" } as ExtraConstraint] })
    .catch(() => undefined);
};

export const trackHasTorch = (track: MediaStreamTrack): boolean => {
  const caps = (track.getCapabilities?.() ?? {}) as TorchCaps;
  return caps.torch === true;
};

export const setTorchOnTrack = async (
  track: MediaStreamTrack,
  on: boolean,
): Promise<boolean> => {
  if (!trackHasTorch(track)) return false;
  try {
    await track.applyConstraints({ advanced: [{ torch: on } as ExtraConstraint] });
    return true;
  } catch {
    return false;
  }
};

/** Map a thrown `getUserMedia` error to a structured ScannerError. */
export const mapMediaError = (e: unknown): ScannerError => {
  if (e instanceof DOMException) {
    if (e.name === "NotAllowedError" || e.name === "SecurityError") {
      return { kind: "permission_denied", message: "Camera permission denied", cause: e };
    }
    if (e.name === "NotFoundError" || e.name === "OverconstrainedError") {
      return { kind: "no_camera", message: "No compatible camera found", cause: e };
    }
    if (e.name === "NotReadableError" || e.name === "TrackStartError") {
      return { kind: "camera_in_use", message: "Camera is already in use", cause: e };
    }
  }
  return {
    kind: "unknown",
    message: e instanceof Error ? e.message : "Unknown error",
    cause: e,
  };
};
