import { expect, test, type ConsoleMessage } from "@playwright/test";

const NETWORK_ERROR_IGNORE = [/favicon\.ico/, /\.map(\?|$)/];

test.describe("Scanner shell", () => {
  test("renders the start overlay without console errors", async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg: ConsoleMessage) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    const failedRequests: string[] = [];
    page.on("requestfailed", (req) => {
      if (NETWORK_ERROR_IGNORE.some((p) => p.test(req.url()))) return;
      failedRequests.push(`${req.failure()?.errorText ?? "fail"}: ${req.url()}`);
    });

    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Precision EAN-13 read." })).toBeVisible();
    await expect(page.getByRole("button", { name: /engage camera/i })).toBeVisible();

    expect(consoleErrors, "no console errors expected").toEqual([]);
    expect(failedRequests, "no failed network requests expected").toEqual([]);
  });

  test("diagnostics page reports WASM as loaded and rejecting noise", async ({ page }) => {
    await page.goto("/#diagnostics");

    // The diagnostics widget runs `runDecoderChecks`, which imports the wasm
    // and probes the decoder. We assert against the rendered rows.
    await expect(page.locator("li").filter({ hasText: "WASM module load" })).toContainText("OK");
    await expect(page.locator("li").filter({ hasText: "WASM noise rejection" })).toContainText("OK");
  });

  test("diagnostics reports BarcodeDetector capability honestly", async ({
    page,
    browserName,
  }) => {
    await page.goto("/#diagnostics");

    // Chromium-family ships BarcodeDetector; WebKit/Firefox do not — both
    // outcomes are valid as long as the row exists and isn't FAIL.
    const row = page.locator("li").filter({ hasText: "window.BarcodeDetector" });
    await expect(row).toBeVisible();
    const text = (await row.textContent()) ?? "";
    expect(text, `unexpected status for ${browserName}`).toMatch(/(OK|WARN)/);
    expect(text, `should not be FAIL on ${browserName}`).not.toMatch(/FAIL/);
  });

  test("debug panel toggles and exposes force-wasm + test-decode controls", async ({ page }) => {
    await page.goto("/");

    const dbg = page.getByRole("button", { name: /toggle debug panel/i });
    await expect(dbg).toBeVisible();

    const panel = page.getByRole("dialog", { name: /decoder debug/i });
    await expect(panel).toBeHidden();
    await dbg.click();
    await expect(panel).toBeVisible();

    const forceBtn = panel.getByRole("button", { name: /force wasm/i });
    await expect(forceBtn).toHaveAttribute("aria-pressed", "false");
    await forceBtn.click();
    await expect(forceBtn).toHaveAttribute("aria-pressed", "true");

    const testBtn = panel.getByRole("button", { name: /test decode now/i });
    // No camera in headless: scanner is idle, button must be disabled.
    await expect(testBtn).toBeDisabled();

    // The toggle itself emits at least one log entry; counter shows ≥ 1.
    await expect(panel).toContainText(/Event log \(\d+\)/);

    await panel.getByRole("button", { name: /close debug panel/i }).click();
    await expect(panel).toBeHidden();
  });
});
