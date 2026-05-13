import type { ReactNode } from "react";
type Props = {
  onStart: () => void;
  starting: boolean;
};

export const StartOverlay = ({ onStart, starting }: Props): ReactNode => {
  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-bg/85 px-6 text-center backdrop-blur">
      <div className="rise flex w-full max-w-sm flex-col items-center">
        <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.28em] text-signal">
          <span className="led h-2 w-2 rounded-full bg-signal" />
          EAN-13 Scanner v0.2
        </div>
        <h1 className="mt-4 font-medium text-3xl text-fg leading-tight">Precision EAN-13 read.</h1>
        <p className="mt-3 text-dim text-sm leading-relaxed">
          Native BarcodeDetector when available, Rust + WebAssembly fallback. Optimized for mobile
          cameras.
        </p>

        <button
          type="button"
          onClick={onStart}
          disabled={starting}
          className="mt-8 flex w-full items-center justify-between border-signal border bg-signal/10 px-5 py-4 text-signal text-sm uppercase tracking-[0.28em] hover:bg-signal/20 disabled:opacity-50"
        >
          <span>{starting ? "Initializing" : "Engage camera"}</span>
          <span aria-hidden>{starting ? "..." : "→"}</span>
        </button>

        <p
          className="mt-6 text-[10px] uppercase tracking-[0.24em] text-dim"
          style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        >
          Permission requested on engage · No data leaves the device
        </p>
      </div>
    </div>
  );
};
