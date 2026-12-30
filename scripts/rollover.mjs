// Observe one real UTC refresh in an open tab. No clock manipulation or contributions.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";

const root = process.env.SITE || "http://127.0.0.1:3036";
const all = process.argv.includes("--hourly");
const required = all
  ? ["grant", "notice", "fund", "output", "commitment"]
  : ["grant", "notice"];
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
});
const page = await browser.newPage({
  reducedMotion: "reduce",
  viewport: { width: 1440, height: 900 },
});
const evidence = Object.fromEntries(required.map((kind) => [kind, []]));
let timer;
try {
  let complete, stop;
  const gate = new Promise((resolve, reject) => {
    complete = resolve;
    stop = reject;
  });
  const fresh = new Set();
  page.on("response", async (response) => {
    const url = new URL(response.url());
    const kind = url.searchParams.get("kind");
    if (url.pathname !== "/api/updates" || !required.includes(kind)) return;
    try {
      const data = await response.json();
      const { status, hash, checkedAt, nextCheckAt, items } = data;
      const snapshot = {
        status,
        hash,
        checkedAt,
        nextCheckAt,
        count: items?.length,
      };
      const checks = evidence[kind];
      checks.push(snapshot);
      console.log(kind, status, checkedAt, "next", nextCheckAt);
      assert(
        response.ok() && status === "ok" && items.length > 0,
        kind + " unavailable",
      );
      assert(Number.isFinite(Date.parse(nextCheckAt)));
      if (
        checks.length > 1 &&
        Date.parse(checkedAt) >= Date.parse(checks[0].nextCheckAt) &&
        Date.parse(nextCheckAt) > Date.parse(checks[0].nextCheckAt)
      ) {
        fresh.add(kind);
        if (fresh.size === required.length) complete();
      }
    } catch (error) {
      stop(error);
    }
  });
  await page.goto(root + "/#missions");
  timer = setTimeout(
    () => stop(Error("No successful rollover within the expected interval")),
    all ? 3740000 : 385000,
  );
  await gate;
  for (const kind of required) {
    const latest = evidence[kind].at(-1);
    const minute = latest.checkedAt.slice(0, 16).replace("T", " ");
    const row = [
      "grant",
      "output",
      "commitment",
      "audit",
      "notice",
      "fund",
    ].indexOf(kind);
    await page
      .locator(".campaigns button")
      .nth(row)
      .locator(".timestamp")
      .filter({ hasText: minute })
      .waitFor({ timeout: 8000 });
  }
  console.log(
    "New provider checks displayed in the open board. A new check can return the same records.",
  );
} finally {
  clearTimeout(timer);
  mkdirSync("output", { recursive: true });
  writeFileSync(
    "output/rollover.json",
    JSON.stringify(evidence, null, 2) + "\n",
  );
  await browser.close();
}
