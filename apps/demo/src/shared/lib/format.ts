export const cn = (...classes: Array<string | false | null | undefined>): string =>
  classes.filter(Boolean).join(" ");

export const vibrate = (ms: number | number[]): void => {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // ignore
    }
  }
};

export const copyToClipboard = async (text: string): Promise<boolean> => {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallthrough
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
};

const RELATIVE_THRESHOLDS: Array<[number, (s: number) => string]> = [
  [60, (s) => `${Math.max(1, Math.floor(s))}s ago`],
  [60 * 60, (s) => `${Math.floor(s / 60)}m ago`],
  [60 * 60 * 24, (s) => `${Math.floor(s / 3600)}h ago`],
];

export const relativeTime = (then: number, now: number = Date.now()): string => {
  const s = Math.max(0, (now - then) / 1000);
  for (const [bound, fmt] of RELATIVE_THRESHOLDS) if (s < bound) return fmt(s);
  return `${Math.floor(s / 86400)}d ago`;
};

export const formatEan = (code: string): string => {
  if (code.length !== 13) return code;
  return `${code.slice(0, 1)} ${code.slice(1, 7)} ${code.slice(7, 13)}`;
};
