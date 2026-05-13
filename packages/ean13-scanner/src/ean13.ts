/**
 * EAN-13 codec helpers: checksum validation, generation, and a synthetic luma
 * renderer for tests and diagnostics.
 *
 * No decoding here — the decoder lives in the wasm artifact.
 */

const L_BITS = [
  "0001101", "0011001", "0010011", "0111101", "0100011",
  "0110001", "0101111", "0111011", "0110111", "0001011",
] as const;

const PARITY = [
  0b000000, 0b001011, 0b001101, 0b001110, 0b010011,
  0b011001, 0b011100, 0b010101, 0b010110, 0b011010,
] as const;

const at = <T>(arr: readonly T[], i: number): T => {
  const v = arr[i];
  if (v === undefined) throw new Error(`out-of-range index ${i}`);
  return v;
};

/** Compute the EAN-13 check digit for a 12-digit prefix. */
export const computeCheckDigit = (first12: string): number => {
  if (first12.length !== 12 || !/^\d+$/.test(first12)) {
    throw new Error("first12 must be 12 digits");
  }
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const d = first12.charCodeAt(i) - 48;
    sum += i % 2 === 0 ? d : d * 3;
  }
  return (10 - (sum % 10)) % 10;
};

/** True iff `code` is a 13-digit string with a valid EAN-13 checksum. */
export const isValidEan13 = (code: string): boolean => {
  if (code.length !== 13 || !/^\d+$/.test(code)) return false;
  return computeCheckDigit(code.slice(0, 12)) === code.charCodeAt(12) - 48;
};

const lBits = (d: number): string => at(L_BITS, d);
const gBits = (d: number): string => at(L_BITS, d).split("").reverse().join("");
const rBits = (d: number): string =>
  at(L_BITS, d)
    .split("")
    .map((c) => (c === "0" ? "1" : "0"))
    .join("");

/**
 * Synthesize a row-major grayscale buffer encoding a valid EAN-13.
 * Bars = 20 (dark), spaces = 235 (bright), default height 24 rows.
 *
 * Useful for testing the pipeline end-to-end and for diagnostics overlays.
 */
export const generateEan13Luma = (
  code: string,
  moduleWidth = 4,
  height = 24,
): { luma: Uint8Array; width: number; height: number } => {
  if (!isValidEan13(code)) throw new Error(`invalid EAN-13: ${code}`);
  const digits: number[] = [];
  for (let i = 0; i < 13; i++) digits.push(code.charCodeAt(i) - 48);
  const parity = at(PARITY, digits[0] ?? 0);

  let bits = "00000000" + "101"; // quiet zone + start guard
  for (let i = 0; i < 6; i++) {
    const d = digits[i + 1] ?? 0;
    const isG = ((parity >> (5 - i)) & 1) === 1;
    bits += isG ? gBits(d) : lBits(d);
  }
  bits += "01010"; // middle guard
  for (let i = 0; i < 6; i++) bits += rBits(digits[i + 7] ?? 0);
  bits += "101" + "00000000"; // end guard + quiet zone

  const width = bits.length * moduleWidth;
  const row = new Uint8Array(width);
  for (let i = 0; i < bits.length; i++) {
    const v = bits.charAt(i) === "1" ? 20 : 235;
    for (let m = 0; m < moduleWidth; m++) row[i * moduleWidth + m] = v;
  }
  const luma = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) luma.set(row, y * width);
  return { luma, width, height };
};

/** Render a luma buffer onto a canvas (e.g. for showing a synthetic test image). */
export const lumaToCanvas = (
  luma: Uint8Array,
  width: number,
  height: number,
  scale = 2,
): HTMLCanvasElement => {
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no 2d context");
  ctx.imageSmoothingEnabled = false;
  const tmp = document.createElement("canvas");
  tmp.width = width;
  tmp.height = height;
  const tctx = tmp.getContext("2d");
  if (!tctx) throw new Error("no 2d context");
  const img = tctx.createImageData(width, height);
  for (let i = 0, j = 0; j < luma.length; i += 4, j++) {
    const v = luma[j] ?? 0;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  tctx.putImageData(img, 0, 0);
  ctx.drawImage(tmp, 0, 0, canvas.width, canvas.height);
  return canvas;
};
