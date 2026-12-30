// Exercise a local or public site without making a real submission.
import { chromium } from "playwright";
import { readFileSync, mkdirSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const host = process.env.SITE || "http://127.0.0.1:3036";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
});
const dir = "output/playwright/";
mkdirSync(dir, { recursive: true });
const issues = new Set();
const page = await browser.newPage({ reducedMotion: "reduce" });
page.setDefaultTimeout(7500);
page.on("pageerror", (e) => issues.add(page.url() + e.message.slice(0, 200)));
page.on("console", (m) => {
  if (m.type() === "error") issues.add(page.url() + m.text().slice(0, 130));
});
const button = (name) =>
  page.getByRole("button", { name, exact: true }).first();
const shot = async (n) => page.screenshot({ path: dir + n + ".png" });
try {
  for (const file of readdirSync("locales").filter((f) =>
    f.endsWith(".json"),
  )) {
    const lang = file.slice(0, -5),
      copy = JSON.parse(readFileSync("locales/" + file));
    const url = host + "/" + (lang === "en" ? "" : lang);
    const res = await page.goto(url);
    assert(res.ok(), url);
    assert.equal(await page.locator("html").getAttribute("lang"), lang);
    await page.waitForSelector("button.tableRow");
    await page.evaluate(() => document.fonts.ready);
    for (const [w, h] of [
      [1440, 885],
      [1280, 720],
      [1280, 540],
      [1024, 680],
      [768, 885],
      [844, 390],
      [740, 360],
      [667, 375],
      [568, 320],
      [480, 320],
      [430, 740],
      [390, 844],
      [375, 560],
      [360, 640],
      [320, 480],
      [320, 568],
    ]) {
      await page.setViewportSize({ width: w, height: h });
      const result = await page.evaluate(() => {
        const broken = [];
        for (const n of document.querySelectorAll(
          "body,.top, .message, .ink, .metrics button, .hero, .tableRow, footer, .primary",
        )) {
          if (n.scrollWidth > n.clientWidth + 3 && !n.matches(".hero"))
            broken.push(n.className + "+" + (n.scrollWidth - n.clientWidth));
        }
        if (
          document.querySelector(".opening").getBoundingClientRect().bottom >
          innerHeight + 1
        )
          broken.push("opening too large");
        if (
          document.querySelector(".map").clientHeight <
          (innerHeight <= 520 ? 104 : 118)
        )
          broken.push("missing map");
        const nav = document.querySelector(".top nav");
        if (nav.offsetHeight > 84) broken.push("tall header");
        const map = document.querySelector(".atlas"),
          hero = document.querySelector(".hero");
        if (
          map.getBoundingClientRect().bottom >
          hero.getBoundingClientRect().bottom + 33
        )
          broken.push("map overlaps");
        return broken;
      });
      if (result.length)
        issues.add(lang + " " + w + "x" + h + " " + result.join(" "));
      if (
        (w === 1440 || w === 390 || w === 844 || w === 568) &&
        ["en", "pt", "el", "ga", "de"].includes(lang)
      )
        await shot(lang + w);
    }
    await button(copy.contribute).click();
    await button(copy.copySetup).waitFor();
    assert(
      await button(copy.copySetup).evaluate(
        (b) => b.getBoundingClientRect().bottom <= innerHeight,
      ),
      lang + " setup button below viewport",
    );
    assert.match(
      await page.locator(".invitation p").innerText(),
      /https:\/\/dear-europe\.vercel\.app\/connect/,
    );
    assert.equal(
      await page.locator("form,input,textarea,[contenteditable=true]").count(),
      0,
    );
    if (lang === "en" || lang === "pt") await shot(lang + "-connect");
    await page.keyboard.press("Escape");
  }
  console.log(
    "Language routes and contribution dialogs checked:",
    readdirSync("locales").length,
  );
  await page.setViewportSize({ width: 1366, height: 850 });
  await page.goto(host);
  await page.waitForSelector("button.tableRow");
  await button("How it works").click();
  await page.waitForFunction(
    () => document.querySelector("video")?.readyState >= 2,
  );
  assert.equal(await page.locator("video").evaluate((v) => v.duration), 34);
  assert.equal(
    await page.locator("video track").getAttribute("src"),
    "/captions/en.vtt",
  );
  await page.locator("video").evaluate((v) => {
    v.pause();
    v.currentTime = 20;
  });
  await page.waitForFunction(() => !document.querySelector("video").seeking);
  await shot("film");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /^Portugal ·/ }).click();
  await button("View projects").click();
  await page.waitForSelector("button.tableRow");
  assert.equal(
    await page.getByLabel("Country", { exact: true }).inputValue(),
    "PT",
  );
  await button("Cost unavailable").click();
  await page.getByText(/An empty field/).waitFor();
  await page.locator("button.tableRow").first().click();
  await button("Check a research grant").click();
  await page.locator(".assignment").waitFor();
  await button("Connect an assistant").click();
  await button("Copy setup prompt").waitFor();
  await page.keyboard.press("Escape");
  await button("+160%").click();
  await page.getByText("Correct", { exact: true }).waitFor();
  await page
    .getByRole("button", { name: "Recalculate a cost estimate", exact: true })
    .click();
  await page.locator(".assignment").waitFor();
  assert.equal(await page.locator(".assignment strong").innerText(), "eca-1");
  assert.equal(await page.locator("input,textarea,form").count(), 0);
  await shot("mission");
  await page.keyboard.press("Escape");
  await button("Benchmark").click();
  await page.getByText(/Models must complete/).waitFor();
  await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
  const audit = await page.evaluate(async () => {
    const r = await window.axe.run(document, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
      },
    });
    return r.violations.map((v) => [
      v.id,
      v.nodes.length,
      v.nodes[0]?.target,
      v.nodes[0]?.failureSummary,
    ]);
  });
  console.log("WCAG issues", audit);
  if (audit.length) process.exitCode = 1;
} finally {
  console.log("Layout/console issues", [...issues].slice(0, 50));
  if (issues.size) process.exitCode = 1;
  await browser.close();
}
