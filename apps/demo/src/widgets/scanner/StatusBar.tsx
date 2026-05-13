import type { ReactNode } from "react";
import { cn } from "~/shared/lib";
import type { DetectorKind, ScannerStatus } from "ean13-scanner";

type Props = {
  status: ScannerStatus;
  fps: number;
  scans: number;
};

const stateLabel = (s: ScannerStatus): string => {
  switch (s.state) {
    case "idle":
      return "Idle";
    case "starting":
      return "Init";
    case "running":
      return "Live";
    case "paused":
      return "Paused";
    case "error":
      return "Error";
  }
};

const detectorLabel = (k: DetectorKind | undefined): string => {
  if (k === "native") return "BarcodeDetector";
  if (k === "wasm") return "WASM // rust";
  return "—";
};

const currentDetector = (s: ScannerStatus): DetectorKind | undefined => {
  if (s.state === "running" || s.state === "paused") return s.detector;
  return undefined;
};

export const StatusBar = ({ status, fps, scans }: Props): ReactNode => {
  const live = status.state === "running";
  const detector = currentDetector(status);

  return (
    <header
      className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-4 px-5 pt-3 text-[10px] uppercase tracking-[0.22em]"
      style={{ paddingTop: "calc(env(safe-area-inset-top) + 12px)" }}
    >
      <div className="flex items-center gap-2.5">
        <span
          className={cn(
            "h-2 w-2 rounded-full",
            live ? "bg-signal led" : status.state === "error" ? "bg-alarm" : "bg-dim",
          )}
        />
        <span className="text-fg">{stateLabel(status)}</span>
      </div>

      <div className="flex items-center gap-4 text-dim">
        <span>
          <span className="text-dim">FPS</span>{" "}
          <span className="num text-fg">{fps.toString().padStart(2, "0")}</span>
        </span>
        <span>
          <span className="text-dim">N</span>{" "}
          <span className="num text-fg">{scans.toString().padStart(3, "0")}</span>
        </span>
        <span className="hidden text-fg sm:inline">{detectorLabel(detector)}</span>
      </div>
    </header>
  );
};
