import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { copyToClipboard, formatEan } from "~/shared/lib";

type Props = {
  code: string | null;
};

export const ResultCard = ({ code }: Props): ReactNode => {
  const [copied, setCopied] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `code` is the cue to reset `copied`, not a value the effect reads.
  useEffect(() => {
    setCopied(false);
  }, [code]);

  if (!code) return null;

  const handleCopy = async (): Promise<void> => {
    const ok = await copyToClipboard(code);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <div className="-translate-x-1/2 pointer-events-auto absolute bottom-[120px] left-1/2 z-20 w-[88%] max-w-[440px]">
      <button
        type="button"
        onClick={() => {
          void handleCopy();
        }}
        className="rise w-full border-signal/40 border bg-bg/90 px-5 py-4 text-left backdrop-blur-md"
      >
        <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.24em] text-signal">
          <span>EAN-13 · Captured</span>
          <span className="text-dim">{copied ? "Copied" : "Tap to copy"}</span>
        </div>
        <div className="num mt-2 font-medium text-[clamp(1.5rem,7vw,2rem)] tracking-[0.08em] text-fg">
          {formatEan(code)}
        </div>
      </button>
    </div>
  );
};
