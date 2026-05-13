export type Scan = {
  id: string;
  code: string;
  at: number;
  detector: "native" | "wasm";
};

export const createScan = (code: string, detector: "native" | "wasm"): Scan => ({
  id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
  code,
  at: Date.now(),
  detector,
});
