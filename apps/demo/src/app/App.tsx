import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { Diagnostics } from "~/widgets/diagnostics";
import { ScannerWidget } from "~/widgets/scanner";

type View = "scanner" | "diagnostics";

const viewFromHash = (): View =>
  window.location.hash === "#diagnostics" ? "diagnostics" : "scanner";

export const App = (): ReactNode => {
  const [view, setView] = useState<View>(() => viewFromHash());

  useEffect(() => {
    const onHash = (): void => setView(viewFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const navigate = (next: View): void => {
    window.location.hash = next === "diagnostics" ? "diagnostics" : "";
    setView(next);
  };

  return (
    <main className="grain relative h-dvh w-dvw overflow-hidden bg-black text-fg">
      <ScannerWidget onOpenDiagnostics={() => navigate("diagnostics")} />
      {view === "diagnostics" && <Diagnostics onBack={() => navigate("scanner")} />}
    </main>
  );
};
