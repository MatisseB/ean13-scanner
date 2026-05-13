import type { ReactNode } from "react";
import { useState } from "react";
import { cn, vibrate } from "~/shared/lib";

type Props = {
  available: boolean;
  onToggle: (next: boolean) => Promise<boolean>;
};

export const TorchButton = ({ available, onToggle }: Props): ReactNode => {
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);

  const handle = async (): Promise<void> => {
    if (!available || busy) return;
    setBusy(true);
    vibrate(6);
    const next = !on;
    const ok = await onToggle(next);
    if (ok) setOn(next);
    setBusy(false);
  };

  return (
    <button
      type="button"
      onClick={() => {
        void handle();
      }}
      disabled={!available}
      aria-pressed={on}
      aria-label="Toggle torch"
      className={cn(
        "relative flex h-12 w-12 items-center justify-center border-line border transition-colors",
        available ? "bg-bg/70 backdrop-blur-md" : "bg-bg/40 opacity-40",
        on && "border-signal bg-signal/10",
      )}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" role="img" aria-label="torch icon">
        <title>Torch</title>
        <path
          d="M8 3h8l-1 5H9L8 3Zm1 6h6v3l-3 11-3-11V9Z"
          stroke={on ? "#d4f000" : "#fafafa"}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </svg>
      <span className="sr-only">{on ? "Torch on" : "Torch off"}</span>
    </button>
  );
};
