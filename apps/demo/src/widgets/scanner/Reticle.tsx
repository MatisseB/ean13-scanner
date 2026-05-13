import type { ReactNode } from "react";
import { cn } from "~/shared/lib";

type Props = {
  active: boolean;
  flash: boolean;
};

export const Reticle = ({ active, flash }: Props): ReactNode => {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
    >
      {/* Vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at center, transparent 30%, rgba(0,0,0,0.55) 80%, rgba(0,0,0,0.8) 100%)",
        }}
      />

      {/* Reticle frame */}
      <div className="relative h-44 w-[82%] max-w-[420px]">
        {(["tl", "tr", "bl", "br"] as const).map((c) => (
          <span
            key={c}
            className={cn(
              "absolute h-7 w-7 transition-colors",
              c === "tl" && "top-0 left-0 border-t-2 border-l-2",
              c === "tr" && "top-0 right-0 border-t-2 border-r-2",
              c === "bl" && "bottom-0 left-0 border-b-2 border-l-2",
              c === "br" && "right-0 bottom-0 border-r-2 border-b-2",
              active ? "border-signal" : "border-dim",
            )}
          />
        ))}

        {/* scan line */}
        {active && (
          <div className="absolute inset-x-3 top-1/2 h-px overflow-hidden">
            <div className="scanline h-px w-full bg-signal/90 shadow-[0_0_12px_2px_rgba(212,240,0,0.7)]" />
          </div>
        )}

        {/* center tick */}
        <div className="-translate-x-1/2 -translate-y-1/2 absolute top-1/2 left-1/2 flex items-center justify-center">
          <span className={cn("h-px w-3", active ? "bg-signal/60" : "bg-dim")} />
        </div>

        {flash && <div className="pointer-events-none absolute inset-0 flash bg-signal" />}
      </div>
    </div>
  );
};
