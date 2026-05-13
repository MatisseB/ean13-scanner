import { describe, expect, it } from "vitest";
import { cn, formatEan, relativeTime } from "./format";

describe("cn", () => {
  it("joins truthy classes", () => {
    expect(cn("a", "b")).toBe("a b");
  });
  it("filters falsy values", () => {
    expect(cn("a", false, null, undefined, "b")).toBe("a b");
  });
});

describe("formatEan", () => {
  it("groups a 13-digit EAN as 1 6 6", () => {
    expect(formatEan("4006381333931")).toBe("4 006381 333931");
  });
  it("passes through non-13-char input unchanged", () => {
    expect(formatEan("123")).toBe("123");
  });
});

describe("relativeTime", () => {
  const now = 1_700_000_000_000;
  it("renders seconds", () => {
    expect(relativeTime(now - 5_000, now)).toMatch(/^\d+s ago$/);
  });
  it("renders minutes", () => {
    expect(relativeTime(now - 3 * 60_000, now)).toBe("3m ago");
  });
  it("renders hours", () => {
    expect(relativeTime(now - 2 * 3_600_000, now)).toBe("2h ago");
  });
  it("renders days", () => {
    expect(relativeTime(now - 3 * 86_400_000, now)).toBe("3d ago");
  });
});
