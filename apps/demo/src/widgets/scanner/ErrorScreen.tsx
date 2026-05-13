import type { ReactNode } from "react";
import type { ScannerError } from "ean13-scanner";

type Props = {
  error: ScannerError;
  onRetry: () => void;
};

const TITLES: Record<ScannerError["kind"], string> = {
  permission_denied: "Camera access denied",
  no_camera: "No camera detected",
  camera_in_use: "Camera is busy",
  insecure_context: "Insecure context",
  unsupported: "Not supported",
  unknown: "Unexpected error",
};

const HINTS: Record<ScannerError["kind"], string> = {
  permission_denied:
    "Grant camera permission in your browser settings, then retry. On iOS, check Settings // Safari // Camera.",
  no_camera: "No compatible camera was found. Connect or enable a rear-facing camera and retry.",
  camera_in_use: "Another app or tab is using the camera. Close it and retry.",
  insecure_context: "This page must be served over HTTPS or from localhost for camera access.",
  unsupported:
    "Your browser does not expose getUserMedia. Try a recent Chrome, Firefox, Safari, or Edge.",
  unknown: "Something went wrong while starting the scanner.",
};

export const ErrorScreen = ({ error, onRetry }: Props): ReactNode => {
  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-bg px-6 text-center">
      <div className="rise w-full max-w-sm border-line border bg-card p-6">
        <div className="flex items-center justify-center gap-2 text-[10px] uppercase tracking-[0.28em] text-alarm">
          <span className="h-2 w-2 rounded-full bg-alarm" />
          Fault {error.kind.replace(/_/g, " ")}
        </div>
        <h1 className="mt-3 font-medium text-2xl text-fg">{TITLES[error.kind]}</h1>
        <p className="mt-2 text-dim text-sm leading-relaxed">{HINTS[error.kind]}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-6 w-full border-signal border bg-signal/10 px-4 py-3 font-medium text-signal text-xs uppercase tracking-[0.24em] hover:bg-signal/20"
        >
          Retry
        </button>
        {error.cause instanceof Error && (
          <p className="mt-4 break-all border-line border-t pt-3 text-[10px] text-dim">
            {error.cause.name}: {error.cause.message}
          </p>
        )}
      </div>
    </div>
  );
};
