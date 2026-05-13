import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import type { Scan } from "~/entities/scan";
import { cn, copyToClipboard, formatEan, relativeTime, vibrate } from "~/shared/lib";

type Props = {
  scans: Scan[];
  onRemove: (id: string) => void;
  onClear: () => void;
};

export const HistoryDrawer = ({ scans, onRemove, onClear }: Props): ReactNode => {
  const [open, setOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [, force] = useState(0);

  // Re-render every 15s to keep "Xm ago" fresh.
  useEffect(() => {
    const t = window.setInterval(() => force((n) => n + 1), 15000);
    return () => window.clearInterval(t);
  }, []);

  const handleCopy = async (scan: Scan): Promise<void> => {
    const ok = await copyToClipboard(scan.code);
    if (ok) {
      setCopiedId(scan.id);
      vibrate(8);
      window.setTimeout(() => setCopiedId(null), 1200);
    }
  };

  return (
    <>
      {/* Handle (always visible at the bottom) */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "fixed inset-x-0 bottom-0 z-30 flex items-center justify-between",
          "border-line border-t bg-bg/90 px-5 py-3 backdrop-blur-md",
          "text-[10px] uppercase tracking-[0.2em] text-dim",
        )}
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 12px)" }}
        aria-expanded={open}
      >
        <span className="flex items-center gap-3">
          <span className="text-fg">Log</span>
          <span className="num text-dim">{scans.length.toString().padStart(3, "0")}</span>
        </span>
        <span aria-hidden className={cn("transition-transform", open ? "rotate-180" : "")}>
          ▲
        </span>
      </button>

      {open && (
        <dialog
          open
          className="fixed inset-0 z-40 flex flex-col justify-end"
          aria-modal="true"
        >
          <button
            type="button"
            aria-label="Close history"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-black/60"
          />
          <div
            className="slide-up relative max-h-[78dvh] overflow-hidden border-line border-t bg-bg"
            style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
          >
            <header className="flex items-center justify-between border-line border-b px-5 py-4">
              <div className="text-[11px] uppercase tracking-[0.24em] text-dim">
                Scan log{" "}
                <span className="num ml-1 text-fg">{scans.length.toString().padStart(3, "0")}</span>
              </div>
              <div className="flex items-center gap-2">
                {scans.length > 0 && (
                  <button
                    type="button"
                    onClick={onClear}
                    className="border-line border px-3 py-1.5 text-[10px] uppercase tracking-[0.2em] text-dim transition-colors hover:border-alarm hover:text-alarm"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="border-line border px-3 py-1.5 text-[10px] uppercase tracking-[0.2em] text-fg"
                >
                  Close
                </button>
              </div>
            </header>

            <ul className="max-h-[68dvh] divide-y divide-line overflow-y-auto">
              {scans.length === 0 && (
                <li className="px-5 py-16 text-center text-[11px] uppercase tracking-[0.24em] text-dim">
                  No scans yet
                </li>
              )}
              {scans.map((s) => (
                <li
                  key={s.id}
                  className="group flex items-center justify-between gap-3 px-5 py-3.5"
                >
                  <button
                    type="button"
                    onClick={() => {
                      void handleCopy(s);
                    }}
                    className="flex flex-1 flex-col items-start gap-1 text-left"
                  >
                    <span className="num text-base font-medium tracking-wider text-fg">
                      {formatEan(s.code)}
                    </span>
                    <span className="flex items-center gap-3 text-[10px] uppercase tracking-[0.2em] text-dim">
                      <span>{relativeTime(s.at)}</span>
                      <span
                        className={cn(
                          "px-1.5 py-0.5 text-[9px]",
                          s.detector === "native" ? "bg-signal/15 text-signal" : "bg-line text-dim",
                        )}
                      >
                        {s.detector}
                      </span>
                      {copiedId === s.id && <span className="text-ok">Copied</span>}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemove(s.id)}
                    aria-label="Remove scan"
                    className="border-line border px-2 py-1 text-[10px] uppercase tracking-[0.2em] text-dim hover:border-alarm hover:text-alarm"
                  >
                    Del
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </dialog>
      )}
    </>
  );
};
