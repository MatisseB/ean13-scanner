import type { ResolutionHint, ScannerOptions } from "./types";

export const DEFAULT_FPS = 14;
export const DEFAULT_MAX_DECODE_LONG_AXIS = 1280;
export const DEFAULT_CAMERA_FACING = "environment" as const;
export const DEFAULT_CAMERA_RESOLUTIONS: ReadonlyArray<ResolutionHint> = [
  { width: 1920, height: 1080 },
  { width: 1280, height: 720 },
  { width: 640, height: 480 },
];

/** Fully-resolved scanner config — all tunables have concrete values. */
export type ResolvedConfig = {
  fps: number;
  intervalMs: number;
  maxDecodeLongAxis: number;
  cameraFacing: "user" | "environment";
  cameraResolutions: ReadonlyArray<ResolutionHint>;
  forceWasm: boolean;
};

export const resolveConfig = (opts: ScannerOptions): ResolvedConfig => {
  const fps = opts.fps ?? DEFAULT_FPS;
  return {
    fps,
    intervalMs: 1000 / fps,
    maxDecodeLongAxis: opts.maxDecodeLongAxis ?? DEFAULT_MAX_DECODE_LONG_AXIS,
    cameraFacing: opts.cameraFacing ?? DEFAULT_CAMERA_FACING,
    cameraResolutions: opts.cameraResolutions ?? DEFAULT_CAMERA_RESOLUTIONS,
    forceWasm: opts.forceWasm ?? false,
  };
};
