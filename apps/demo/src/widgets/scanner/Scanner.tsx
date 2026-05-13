import {
  type DecodeProbe,
  type Scanner,
  type ScannerStatus,
  createScanner,
} from "ean13-scanner";
import type { ReactNode } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createScan } from "~/entities/scan";
import { HistoryDrawer, useScanHistory } from "~/features/scan-history";
import { TorchButton } from "~/features/torch";
import { cn, vibrate } from "~/shared/lib";
import { type DebugLogEntry, DebugPanel, summarizeDebugEvent, toneForEvent } from "./DebugPanel";
import { ErrorScreen } from "./ErrorScreen";
import { ResultCard } from "./ResultCard";
import { Reticle } from "./Reticle";
import { StartOverlay } from "./StartOverlay";
import { StatusBar } from "./StatusBar";

const VIDEO_ID = "ean13-camera";
const MAX_LOG_ENTRIES = 80;

type Props = {
  onOpenDiagnostics: () => void;
};

export const ScannerWidget = ({ onOpenDiagnostics }: Props): ReactNode => {
  const scannerRef = useRef<Scanner | null>(null);
  const [status, setStatus] = useState<ScannerStatus>({ state: "idle" });
  const [lastCode, setLastCode] = useState<string | null>(null);
  const [flash, setFlash] = useState(false);
  const [fps, setFps] = useState(0);
  const [debugOpen, setDebugOpen] = useState(false);
  const [forceWasm, setForceWasm] = useState(false);
  const [debugEvents, setDebugEvents] = useState<DebugLogEntry[]>([]);
  const [lastProbe, setLastProbe] = useState<DecodeProbe | null>(null);
  const [testing, setTesting] = useState(false);
  const flashTimer = useRef<number | null>(null);
  const eventIdRef = useRef(0);
  const history = useScanHistory();

  const pushDebug = useCallback((text: string, tone: DebugLogEntry["tone"]): void => {
    setDebugEvents((prev) => {
      const id = ++eventIdRef.current;
      const next: DebugLogEntry = { id, at: Date.now(), text, tone };
      const out = [next, ...prev];
      return out.length > MAX_LOG_ENTRIES ? out.slice(0, MAX_LOG_ENTRIES) : out;
    });
  }, []);

  const start = useCallback(
    async (opts?: { forceWasm?: boolean }): Promise<void> => {
      if (scannerRef.current) return;
      const useForce = opts?.forceWasm ?? forceWasm;
      const video = document.getElementById(VIDEO_ID);
      if (!(video instanceof HTMLVideoElement)) {
        return;
      }
      try {
        const scanner = await createScanner({
          videoElement: video,
          fps: 14,
          forceWasm: useForce,
          onStatus: (s) => setStatus(s),
          onFrame: (f) => setFps(f),
          onDebug: (e) => {
            const text = summarizeDebugEvent(e);
            pushDebug(text, toneForEvent(e));
            if (e.kind === "error" || e.kind === "detector") {
              // Surface the heavy-signal events on the developer console too.
              console.info("[ean13]", text);
            }
          },
          onDetect: (code) => {
            // Library has auto-paused the loop. This demo keeps it paused
            // and shows the result; the user taps the screen to scan again
            // (see the tap-to-resume layer below).
            const detector = scannerRef.current?.getDetector() ?? "wasm";
            history.add(createScan(code, detector));
            setLastCode(code);
            setFlash(true);
            vibrate(18);
            if (flashTimer.current) window.clearTimeout(flashTimer.current);
            flashTimer.current = window.setTimeout(() => setFlash(false), 380);
          },
        });
        scannerRef.current = scanner;
        await scanner.start();
      } catch {
        // status is already set to "error" via onStatus from createScanner
      }
    },
    [forceWasm, history, pushDebug],
  );

  const retry = useCallback((): void => {
    scannerRef.current?.stop();
    scannerRef.current = null;
    setStatus({ state: "idle" });
    void start();
  }, [start]);

  useEffect(() => {
    return () => {
      scannerRef.current?.stop();
      if (flashTimer.current) window.clearTimeout(flashTimer.current);
    };
  }, []);

  const torchAvailable = status.state === "running" ? status.torchAvailable : false;

  const handleTorchToggle = useCallback(async (next: boolean): Promise<boolean> => {
    const s = scannerRef.current;
    if (!s) return false;
    return s.setTorch(next);
  }, []);

  // Clear the on-screen result and re-arm the decoder loop. Triggered by
  // tapping/clicking anywhere on the camera surface while showing a result.
  const resumeScanning = useCallback((): void => {
    setLastCode(null);
    scannerRef.current?.resume();
  }, []);

  const toggleForceWasm = useCallback((): void => {
    const next = !forceWasm;
    setForceWasm(next);
    pushDebug(`forceWasm → ${next}; restarting scanner`, "info");
    if (scannerRef.current) {
      scannerRef.current.stop();
      scannerRef.current = null;
      setStatus({ state: "idle" });
      void start({ forceWasm: next });
    }
  }, [forceWasm, pushDebug, start]);

  const handleTestWasm = useCallback(async (): Promise<void> => {
    const s = scannerRef.current;
    if (!s) return;
    setTesting(true);
    try {
      const probe = await s.decodeCurrent();
      setLastProbe(probe);
    } finally {
      setTesting(false);
    }
  }, []);

  const handleSaveFrame = useCallback((): void => {
    const s = scannerRef.current;
    if (!s) return;
    const cap = s.captureFrame();
    if (!cap) {
      pushDebug("captureFrame returned null (camera not ready)", "warn");
      return;
    }
    const ts = new Date().toISOString().replace(/[:.]/g, "-");
    const a = document.createElement("a");
    a.href = cap.dataUrl;
    a.download = `ean13-frame-${cap.w}x${cap.h}-${ts}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    pushDebug(`saved frame ${cap.w}×${cap.h}`, "info");
  }, [pushDebug]);

  const showStart = status.state === "idle";
  const showError = status.state === "error";
  const scannerActive = status.state === "running" || status.state === "paused";
  const currentDetector =
    status.state === "running" || status.state === "paused" ? status.detector : null;
  // After a successful detect, the library auto-pauses; this widget keeps it
  // there until the user taps. `lastCode` is the cue (visibility-pause also
  // sets `paused` but clears no code, so we differentiate by lastCode).
  const awaitingTapToResume = status.state === "paused" && !!lastCode;

  return (
    <div className="relative h-full w-full">
      <video
        id={VIDEO_ID}
        className="absolute inset-0 h-full w-full bg-black object-cover"
        playsInline
        muted
        autoPlay
      />

      {/* Top dim gradient for readability */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-32 bg-linear-to-b from-black/75 to-transparent"
      />
      {/* Bottom dim gradient for drawer handle */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-40 bg-linear-to-t from-black/85 to-transparent"
      />

      <StatusBar status={status} fps={fps} scans={history.scans.length} />

      <Reticle active={status.state === "running"} flash={flash} />

      {/* Torch / Diag / Debug — top right, above StartOverlay so they stay reachable */}
      <div
        className="absolute right-4 z-40 flex flex-col gap-2"
        style={{ top: "calc(env(safe-area-inset-top) + 44px)" }}
      >
        <TorchButton available={torchAvailable} onToggle={handleTorchToggle} />
        <button
          type="button"
          onClick={onOpenDiagnostics}
          aria-label="Open diagnostics"
          className="flex h-12 w-12 items-center justify-center border-line border bg-bg/70 text-[9px] uppercase tracking-[0.2em] text-fg backdrop-blur-md"
        >
          Diag
        </button>
        <button
          type="button"
          onClick={() => setDebugOpen((v) => !v)}
          aria-label="Toggle debug panel"
          aria-pressed={debugOpen}
          className={cn(
            "flex h-12 w-12 items-center justify-center border bg-bg/70 text-[9px] uppercase tracking-[0.2em] backdrop-blur-md",
            debugOpen ? "border-signal text-signal" : "border-line text-fg",
          )}
        >
          Dbg
        </button>
      </div>

      {/* Aim hint */}
      {status.state === "running" && !lastCode && (
        <p className="-translate-x-1/2 absolute bottom-35 left-1/2 z-10 whitespace-nowrap text-[10px] uppercase tracking-[0.28em] text-dim">
          Align barcode within frame
        </p>
      )}

      {/* Tap-anywhere-to-resume layer. Sits above the video but below the
          ResultCard (so a tap on the result copies the code as before) and
          below the top-right control column + drawers (z-40). */}
      {awaitingTapToResume && (
        <button
          type="button"
          onClick={resumeScanning}
          aria-label="Tap to scan another barcode"
          className="absolute inset-0 z-[15] cursor-pointer bg-transparent"
        />
      )}

      {/* Tap-to-resume hint */}
      {awaitingTapToResume && (
        <p className="-translate-x-1/2 pointer-events-none absolute bottom-12 left-1/2 z-[16] whitespace-nowrap text-[10px] uppercase tracking-[0.28em] text-signal">
          Tap anywhere to scan another
        </p>
      )}

      <ResultCard code={lastCode} />

      <HistoryDrawer scans={history.scans} onRemove={history.remove} onClear={history.clear} />

      {showStart && <StartOverlay onStart={() => void start()} starting={false} />}
      {status.state === "starting" && <StartOverlay onStart={() => undefined} starting />}
      {showError && <ErrorScreen error={status.error} onRetry={retry} />}

      <DebugPanel
        open={debugOpen}
        onClose={() => setDebugOpen(false)}
        forceWasm={forceWasm}
        onToggleForceWasm={toggleForceWasm}
        scannerActive={scannerActive}
        currentDetector={currentDetector}
        onTestWasm={handleTestWasm}
        testing={testing}
        lastProbe={lastProbe}
        onSaveFrame={handleSaveFrame}
        events={debugEvents}
        onClear={() => setDebugEvents([])}
      />
    </div>
  );
};
