import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { cn } from "~/shared/lib";
import {
  type CheckResult,
  type CheckStatus,
  runApiChecks,
  runCameraChecks,
  runDecoderChecks,
  runEnvironmentChecks,
} from "./checks";

type Props = {
  onBack: () => void;
};

const STATUS_COLORS: Record<CheckStatus, string> = {
  pass: "bg-ok",
  fail: "bg-alarm",
  warn: "bg-signal",
  info: "bg-dim",
  pending: "bg-line",
};

const STATUS_LABELS: Record<CheckStatus, string> = {
  pass: "OK",
  fail: "FAIL",
  warn: "WARN",
  info: "INFO",
  pending: "...",
};

const Row = ({ r }: { r: CheckResult }): ReactNode => (
  <li className="flex items-start gap-3 px-5 py-3.5">
    <span
      aria-hidden
      className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", STATUS_COLORS[r.status])}
    />
    <div className="min-w-0 flex-1">
      <div className="flex items-center justify-between gap-3">
        <span className="text-fg text-sm">{r.label}</span>
        <span
          className={cn(
            "px-1.5 py-0.5 text-[9px] uppercase tracking-[0.18em]",
            r.status === "pass" && "bg-ok/15 text-ok",
            r.status === "fail" && "bg-alarm/15 text-alarm",
            r.status === "warn" && "bg-signal/15 text-signal",
            r.status === "info" && "bg-line text-dim",
            r.status === "pending" && "bg-line text-dim",
          )}
        >
          {STATUS_LABELS[r.status]}
        </span>
      </div>
      {r.detail && <p className="mt-1 break-all text-dim text-xs leading-relaxed">{r.detail}</p>}
    </div>
  </li>
);

const Section = ({
  title,
  results,
  loading,
}: {
  title: string;
  results: CheckResult[];
  loading?: boolean;
}): ReactNode => (
  <section className="border-line border-b">
    <header className="flex items-center justify-between px-5 py-3">
      <h2 className="text-[10px] uppercase tracking-[0.28em] text-dim">{title}</h2>
      {loading && (
        <span className="text-[10px] uppercase tracking-[0.22em] text-signal">running</span>
      )}
    </header>
    <ul className="divide-y divide-line">
      {results.length === 0 && !loading && (
        <li className="px-5 py-5 text-center text-[11px] uppercase tracking-[0.22em] text-dim">
          Not run yet
        </li>
      )}
      {results.map((r) => (
        <Row key={r.id} r={r} />
      ))}
    </ul>
  </section>
);

export const Diagnostics = ({ onBack }: Props): ReactNode => {
  const [environment, setEnvironment] = useState<CheckResult[]>([]);
  const [api, setApi] = useState<CheckResult[]>([]);
  const [decoder, setDecoder] = useState<CheckResult[]>([]);
  const [camera, setCamera] = useState<CheckResult[]>([]);
  const [camLoading, setCamLoading] = useState(false);
  const [decoderLoading, setDecoderLoading] = useState(true);
  const [apiLoading, setApiLoading] = useState(true);

  useEffect(() => {
    setEnvironment(runEnvironmentChecks());
    void (async () => {
      setApi(await runApiChecks());
      setApiLoading(false);
      setDecoder(await runDecoderChecks());
      setDecoderLoading(false);
    })();
  }, []);

  const runCamera = async (): Promise<void> => {
    setCamLoading(true);
    setCamera([]);
    try {
      setCamera(await runCameraChecks());
    } finally {
      setCamLoading(false);
    }
  };

  const summary = [...environment, ...api, ...decoder, ...camera];
  const counts = summary.reduce(
    (acc, r) => {
      acc[r.status] = (acc[r.status] ?? 0) + 1;
      return acc;
    },
    {} as Record<CheckStatus, number>,
  );

  return (
    <div className="absolute inset-0 z-40 flex flex-col bg-bg text-fg">
      <header
        className="flex items-center justify-between border-line border-b bg-bg px-5 py-3"
        style={{ paddingTop: "calc(env(safe-area-inset-top) + 12px)" }}
      >
        <div className="flex items-center gap-2.5">
          <span className="led h-2 w-2 rounded-full bg-signal" />
          <h1 className="text-[10px] uppercase tracking-[0.28em] text-fg">Diagnostics</h1>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="border-line border px-3 py-1.5 text-[10px] uppercase tracking-[0.22em] text-fg"
        >
          Back
        </button>
      </header>

      <div className="flex-1 overflow-y-auto">
        <div className="grid grid-cols-4 border-line border-b">
          {(["pass", "fail", "warn", "info"] as const).map((k) => (
            <div key={k} className="border-line border-r px-3 py-3 text-center last:border-r-0">
              <div
                className={cn(
                  "num text-2xl",
                  k === "pass" && "text-ok",
                  k === "fail" && "text-alarm",
                  k === "warn" && "text-signal",
                  k === "info" && "text-fg",
                )}
              >
                {(counts[k] ?? 0).toString().padStart(2, "0")}
              </div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-dim">{k}</div>
            </div>
          ))}
        </div>

        <Section title="Browser environment" results={environment} />
        <Section title="Web APIs" results={api} loading={apiLoading} />
        <Section title="Decoder pipeline" results={decoder} loading={decoderLoading} />
        <section className="border-line border-b">
          <header className="flex items-center justify-between px-5 py-3">
            <h2 className="text-[10px] uppercase tracking-[0.28em] text-dim">
              Camera (requires permission)
            </h2>
            <button
              type="button"
              onClick={() => void runCamera()}
              disabled={camLoading}
              className="border-signal border bg-signal/10 px-3 py-1.5 text-[10px] uppercase tracking-[0.22em] text-signal disabled:opacity-50"
            >
              {camLoading ? "Probing..." : camera.length > 0 ? "Rerun" : "Run camera test"}
            </button>
          </header>
          <ul className="divide-y divide-line">
            {camera.length === 0 && !camLoading && (
              <li className="px-5 py-5 text-center text-[11px] uppercase tracking-[0.22em] text-dim">
                Tap above — will request camera permission
              </li>
            )}
            {camera.map((r) => (
              <Row key={r.id} r={r} />
            ))}
          </ul>
        </section>

        <footer
          className="px-5 py-6 text-center text-[10px] uppercase tracking-[0.22em] text-dim"
          style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 24px)" }}
        >
          ean13-scanner-app v0.2 · diagnostics
        </footer>
      </div>
    </div>
  );
};
