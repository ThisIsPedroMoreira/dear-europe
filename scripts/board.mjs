// Exercise a real rolling board and its timer. Do not write to the user's clipboard or submit.
import assert from "node:assert/strict";
import { readFileSync, mkdirSync } from "node:fs";
import { chromium } from "playwright";

const site = process.env.SITE || "http://127.0.0.1:3036";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
});
const path = "output/playwright/";
mkdirSync(path, { recursive: true });
try {
  const page = await browser.newPage({
    reducedMotion: "reduce",
    viewport: { width: 1440, height: 900 },
  });
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (s) => {
          window.copiedText = s;
        },
      },
    }),
  );
  await page.clock.install();
  const requests = [];
  const origins = new Set(),
    methods = new Set();
  page.on("request", (r) => {
    origins.add(new URL(r.url()).origin);
    methods.add(r.method());
    const url = new URL(r.url());
    if (url.pathname === "/api/updates")
      requests.push(url.searchParams.get("kind"));
    if (url.pathname === "/mcp" || url.pathname === "/api/submit")
      throw Error("Unexpected browser write");
  });
  const noFields = async () =>
    assert.equal(
      await page
        .locator("form, input, textarea, [contenteditable=true]")
        .count(),
      0,
    );
  const waitAll = async () => {
    await page.waitForFunction(
      () => document.querySelectorAll(".campaigns button:enabled").length === 6,
      null,
      { timeout: 100000 },
    );
    await page.evaluate(() => document.fonts.ready);
    await noFields();
    assert.equal(await page.locator(".timestamp").count(), 5);
  };
  const rows = page.locator(".campaigns button");
  const open = async (lang) => {
    await page.goto(site + "/" + (lang === "en" ? "" : lang) + "#missions");
    await waitAll();
    await page
      .locator("#missions")
      .screenshot({ path: path + "board-" + lang + ".png" });
    assert.equal(
      await page.evaluate(
        () => document.body.scrollWidth <= window.innerWidth + 1,
      ),
      true,
    );
  };
  await page.goto(site + "/");
  await page.waitForSelector("button.tableRow");
  await page.evaluate(() => document.fonts.ready);
  await page.clock.fastForward(61000);
  assert.equal(
    requests.length,
    0,
    "The hero alone must not start provider polling",
  );
  await open("en");
  console.log(await rows.allInnerTexts());
  assert.deepEqual(requests.slice().sort(), [
    "commitment",
    "fund",
    "grant",
    "notice",
    "output",
  ]);
  const expectReload = async () => {
    const before = requests.length;
    const refreshes = ["notice", "grant"].map((kind) =>
      page.waitForResponse((r) =>
        r.url().endsWith("/api/updates?kind=" + kind),
      ),
    );
    await page.clock.fastForward(304000);
    await Promise.all(refreshes);
    assert.deepEqual(
      requests
        .slice(before)
        .filter((k) => ["grant", "notice"].includes(k))
        .sort(),
      ["grant", "notice"],
    );
  };
  await expectReload();
  await rows.first().click();
  const value = page.locator(".assignment strong");
  const id = await value.innerText();
  assert.match(id, /^grant-[0-9]+(?:-v[a-f0-9]{12})?$/);
  await noFields();
  assert.equal(
    await page.locator("dialog").getByRole("button", { name: /copy/i }).count(),
    0,
  );
  if (await page.locator(".record-pager").count()) {
    await page
      .locator(".record-pager")
      .getByRole("button", { name: "Next" })
      .click();
    const second = await value.innerText();
    assert.notEqual(second, id);
    await page.getByRole("button", { name: "Connect an assistant" }).click();
    await page.getByRole("button", { name: /Back/ }).click();
    assert.equal(await value.innerText(), second);
    await page
      .locator(".record-pager")
      .getByRole("button", { name: "Previous" })
      .click();
    assert.equal(await value.innerText(), id);
  }
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Fixed release" }).click();
  await page.locator(".timestamp").first().waitFor({ state: "detached" });
  const archive = requests.length;
  await page.clock.fastForward(660000);
  assert.equal(requests.length, archive);
  await rows.nth(3).click();
  const firstAudit = await value.innerText();
  assert.match(firstAudit, /^eca-[0-9]$/);
  await page.getByRole("button", { name: "Another record" }).click();
  await page.waitForFunction((old) => {
    const el = document.querySelector(".assignment strong");
    return el && el.innerText !== old;
  }, firstAudit);
  const nextAudit = await value.innerText();
  await page.getByRole("button", { name: "Connect an assistant" }).click();
  await page.getByRole("button", { name: /Back/ }).click();
  assert.equal(await value.innerText(), nextAudit);
  await page.keyboard.press("Escape");
  await page.goto(site + "/?mission=" + id);
  assert.equal(await value.innerText(), id);
  await page.getByRole("button", { name: "Connect an assistant" }).click();
  await page.locator(".invitation button").click();
  const contact = await page.evaluate(() => window.copiedText);
  assert.match(contact, /https:\/\/dear-europe\.vercel\.app\/connect/);
  assert.match(contact, /MCP https:\/\/dear-europe\.vercel\.app\/mcp/);
  assert.match(
    contact,
    /GitHub https:\/\/github\.com\/ThisIsPedroMoreira\/dear-europe/,
  );
  assert(!contact.includes(id));
  await noFields();
  await page.goto(site + "/?join");
  await page.locator(".invitation button").click();
  assert.equal(await page.evaluate(() => window.copiedText), contact);
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 390, height: 844 });
  for (const lang of ["pt", "de"]) {
    await open(lang);
    await rows.nth(2).click();
    await value.waitFor();
    await noFields();
    await page.screenshot({ path: path + "mission-" + lang + ".png" });
    await page.keyboard.press("Escape");
    const t = JSON.parse(readFileSync("locales/" + lang + ".json", "utf8"));
    await page
      .getByRole("button", { name: t.how, exact: true })
      .first()
      .click();
    await page.waitForFunction(
      () => document.querySelector("video")?.readyState >= 2,
    );
    await page.locator("video").evaluate((v) => {
      v.pause();
      v.currentTime = 20;
    });
    await page.waitForFunction(() => {
      const v = document.querySelector("video");
      return !v.seeking && v.textTracks[0].activeCues?.length > 0;
    });
    assert.equal(
      await page.locator("video").evaluate((v) => v.textTracks[0].mode),
      "showing",
    );
    await page.screenshot({ path: path + "film-" + lang + ".png" });
  }
  assert.deepEqual([...origins], [new URL(site).origin]);
  assert.deepEqual([...methods], ["GET"]);
  assert.equal((await page.context().cookies()).length, 0);
  assert.deepEqual(
    await page.evaluate(async () => [
      localStorage.length,
      sessionStorage.length,
      (await indexedDB.databases()).length,
      (await navigator.serviceWorker.getRegistrations()).length,
    ]),
    [0, 0, 0, 0],
  );
  console.log(
    "Rolling board, timer, archive, mission links, setup, captions and read-only browser traffic verified.",
  );
} finally {
  await browser.close();
}
