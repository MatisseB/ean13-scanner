/** Minimum canvas dimension after downscaling — guards against degenerate sizes. */
const MIN_DIM = 64;

export type FrameDims = { w: number; h: number };

export type FrameCanvas = {
  /** Underlying canvas. Reused across frames to avoid GC churn. */
  readonly canvas: HTMLCanvasElement;
  /**
   * Snapshot the current video frame, downscaled so the long axis ≤ `maxLongAxis`.
   * Returns null if the video isn't ready yet.
   */
  draw: (video: HTMLVideoElement) => FrameDims | null;
  /** PNG dataURL of whatever's currently on the canvas (or null if encoding fails). */
  toDataUrl: () => string | null;
};

/** Build a reusable decoder-input canvas with a fixed max long-axis budget. */
export const createFrameCanvas = (maxLongAxis: number): FrameCanvas => {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("createFrameCanvas: no 2d context");

  const draw = (video: HTMLVideoElement): FrameDims | null => {
    if (video.readyState < 2 || video.videoWidth === 0) return null;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const longAxis = Math.max(vw, vh);
    const scale = longAxis > maxLongAxis ? maxLongAxis / longAxis : 1;
    const cw = Math.max(MIN_DIM, Math.round(vw * scale));
    const ch = Math.max(MIN_DIM, Math.round(vh * scale));
    if (canvas.width !== cw) canvas.width = cw;
    if (canvas.height !== ch) canvas.height = ch;
    ctx.drawImage(video, 0, 0, vw, vh, 0, 0, cw, ch);
    return { w: cw, h: ch };
  };

  const toDataUrl = (): string | null => {
    try {
      return canvas.toDataURL("image/png");
    } catch {
      return null;
    }
  };

  return { canvas, draw, toDataUrl };
};
