/**
 * Convert a canvas's RGBA pixel data into a row-major 8-bit grayscale buffer.
 *
 * Uses the ITU-R BT.601 luma weighting (`Y = 0.299·R + 0.587·G + 0.114·B`),
 * the same convention `BarcodeDetector` and ZBar use internally. The output is
 * suitable for `decode_ean13` and other byte-per-pixel pipelines.
 */
export const lumaFromCanvas = (
  canvas: HTMLCanvasElement,
): { luma: Uint8Array; w: number; h: number } | null => {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return lumaFromImageData(img);
};

export const lumaFromImageData = (
  img: ImageData,
): { luma: Uint8Array; w: number; h: number } => {
  const { data, width, height } = img;
  const luma = new Uint8Array(width * height);
  for (let i = 0, j = 0; i < data.length; i += 4, j++) {
    const r = data[i] ?? 0;
    const g = data[i + 1] ?? 0;
    const b = data[i + 2] ?? 0;
    luma[j] = (r * 299 + g * 587 + b * 114) / 1000;
  }
  return { luma, w: width, h: height };
};
