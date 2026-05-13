import type { ReactNode } from "react";
import { cn } from "~/shared/lib";
import type { DecodeProbe, DetectorKind, ScannerDebugEvent } from "ean13-scanner";

export type DebugLogEntry = {
  id: number;
  at: number;
  text: string;
  tone: "info" | "ok" | "warn" | "fail";
};

type Props = {
  open: boolean;
  onClose: () => void;
  forceWasm: boolean;
  onToggleForceWasm: () => void;
  scannerActive: boolean;
  currentDetector: DetectorKind | null;
  onTestWasm: () => Promise<void>;
  testing: boolean;
  lastProbe: DecodeProbe | null;
  onSaveFrame: () => void;
  events: DebugLogEntry[];
  onClear: () => void;
};

const TONE_DOT: Record<DebugLogEntry["tone"], string> = {
  info: "bg-dim",
  ok: "bg-ok",
  warn: "bg-signal",
  fail: "bg-alarm",
};

const TONE_TEXT: Record<DebugLogEntry["tone"], string> = {
  info: "text-fg",
  ok: "text-ok",
  warn: "text-signal",
  fail: "text-alarm",
};

const formatProbe = (p: DecodeProbe | null): string => {
  if (!p) return "—";
  const r = p.result ?? "no match";
  return `${r} · ${p.ms.toFixed(1)} ms · ${p.w}×${p.h} · ${p.detector}`;
};

export const summarizeDebugEvent = (e: ScannerDebugEvent): DebugLogEntry["text"] => {
  switch (e.kind) {
    case "detector":
      return `detector=${e.detector} forced=${e.forced} nativeAvailable=${e.nativeAvailable}`;
    case "frame":
      return `frame#${e.frame} ${e.w}×${e.h} ${e.ms.toFixed(1)}ms → ${e.result ?? "no match"}`;
    case "manual":
      return `manual ${e.w}×${e.h} ${e.ms.toFixed(1)}ms → ${e.result ?? "no match"}`;
    case "error":
      return `error@${e.where}: ${e.message}`;
  }
};

export const toneForEvent = (e: ScannerDebugEvent): DebugLogEntry["tone"] => {
  if (e.kind === "error") return "fail";
  if (e.kind === "frame" || e.kind === "manual") return e.result ? "ok" : "warn";
  return "info";
};

export const DebugPanel = ({
  open,
  onClose,
  forceWasm,
  onToggleForceWasm,
  scannerActive,
  currentDetector,
  onTestWasm,
  testing,
  lastProbe,
  onSaveFrame,
  events,
  onClear,
}: Props): ReactNode => {
  if (!open) return null;

  return (
    <dialog
      open
      aria-label="Decoder debug"
      className="absolute inset-x-0 bottom-0 z-40 flex max-h-[78dvh] flex-col border-line border-t bg-bg/95 text-fg backdrop-blur"
    >
      <header className="flex items-center justify-between border-line border-b px-5 py-3">
        <div className="flex items-center gap-2.5">
          <span className="h-2 w-2 rounded-full bg-signal" />
          <h2 className="text-[10px] uppercase tracking-[0.28em] text-fg">Debug</h2>
          <span className="text-[10px] text-dim uppercase tracking-[0.22em]">
            detector: {currentDetector ?? "—"}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close debug panel"
          className="border-line border px-3 py-1.5 text-[10px] uppercase tracking-[0.22em] text-fg"
        >
          Close
        </button>
      </header>

      <div className="grid grid-cols-2 gap-2 border-line border-b px-5 py-3">
        <button
          type="button"
          onClick={onToggleForceWasm}
          aria-pressed={forceWasm}
          className={cn(
            "border px-3 py-3 text-[10px] uppercase tracking-[0.22em]",
            forceWasm
              ? "border-signal bg-signal/15 text-signal"
              : "border-line bg-bg text-fg",
          )}
        >
          Force WASM
          <span className="block text-[9px] text-dim normal-case tracking-normal mt-1">
            {forceWasm ? "on — native detector skipped" : "off — using best available"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => void onTestWasm()}
          disabled={!scannerActive || testing}
          className="border-signal border bg-signal/10 px-3 py-3 text-[10px] uppercase tracking-[0.22em] text-signal disabled:opacity-50"
        >
          {testing ? "Probing..." : "Test decode now"}
          <span className="block text-[9px] text-dim normal-case tracking-normal mt-1">
            {scannerActive ? "runs decoder on current frame" : "engage camera first"}
          </span>
        </button>
      </div>

      <div className="border-line border-b px-5 py-3">
        <div className="flex items-center justify-between">
          <div className="text-[9px] uppercase tracking-[0.22em] text-dim">Last probe</div>
          <button
            type="button"
            onClick={onSaveFrame}
            disabled={!scannerActive}
            className="border-line border bg-bg px-2 py-1 text-[9px] uppercase tracking-[0.22em] text-fg disabled:opacity-50"
          >
            Save frame
          </button>
        </div>
        <div className="mt-1 break-all text-xs text-fg">{formatProbe(lastProbe)}</div>
        <p className="mt-2 text-[9px] text-dim normal-case leading-relaxed">
          Save frame downloads the exact strip the decoder receives — share it
          if scanning misses, so the failure can be reproduced offline.
        </p>
      </div>

      <div className="flex items-center justify-between border-line border-b px-5 py-2">
        <span className="text-[9px] uppercase tracking-[0.22em] text-dim">
          Event log ({events.length})
        </span>
        <button
          type="button"
          onClick={onClear}
          disabled={events.length === 0}
          className="text-[9px] uppercase tracking-[0.22em] text-dim disabled:opacity-50"
        >
          Clear
        </button>
      </div>

      <ul className="flex-1 overflow-y-auto divide-y divide-line">
        {events.length === 0 && (
          <li className="px-5 py-6 text-center text-[10px] uppercase tracking-[0.22em] text-dim">
            No events yet
          </li>
        )}
        {events.map((e) => (
          <li key={e.id} className="flex items-start gap-3 px-5 py-2">
            <span
              aria-hidden
              className={cn("mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full", TONE_DOT[e.tone])}
            />
            <div className="min-w-0 flex-1">
              <div className={cn("break-all font-mono text-[11px] leading-snug", TONE_TEXT[e.tone])}>
                {e.text}
              </div>
            </div>
            <span className="shrink-0 text-[9px] text-dim tabular-nums">
              {new Date(e.at).toISOString().slice(11, 23)}
            </span>
          </li>
        ))}
      </ul>
    </dialog>
  );
};
