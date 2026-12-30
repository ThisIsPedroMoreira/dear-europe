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
    for (const w of [1440, 1024, 768, 390, 320]) {
      await page.setViewportSize({ width: w, height: 885 });
      const result = await page.evaluate(() => {
        const broken = [];
        for (const n of document.querySelectorAll(
          "body,.top, .message, .ink, .metrics button, .hero, .tableRow, footer, .primary",
        )) {
          if (n.scrollWidth > n.clientWidth + 3 && !n.matches(".hero"))
            broken.push(n.className + "+" + (n.scrollWidth - n.clientWidth));
        }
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
      if (result.length) issues.add(lang + " " + w + " " + result.join(" "));
      if (
        (w === 1440 || w === 390) &&
        ["en", "pt", "el", "ga", "de"].includes(lang)
      )
        await shot(lang + w);
    }
    await button(copy.contribute).click();
    await page
      .getByRole("dialog")
      .getByText(copy.manual, { exact: true })
      .click();
    await button(copy.start).click();
    await button(copy.prompt).waitFor();
    await page.keyboard.press("Escape");
  }
  console.log(
    "Language routes and contribution dialogs checked:",
    readdirSync("locales").length,
  );
  await page.setViewportSize({ width: 1366, height: 850 });
  await page.goto(host);
  await page.waitForSelector("button.tableRow");
  await page.getByRole("button", { name: /^Portugal ·/ }).click();
  await button("View projects").click();
  await page.waitForSelector("button.tableRow");
  assert.equal(
    await page.getByLabel("Country", { exact: true }).inputValue(),
    "PT",
  );
  await page.getByRole("searchbox").fill("101039048");
  await page.getByText("No matching records").waitFor();
  await button("Reset").last().click();
  await page.getByRole("searchbox").fill("101039048");
  await page.getByRole("button", { name: /GanESS/ }).click();
  await button("Check a research grant").click();
  await button("Copy mission").waitFor();
  await page.getByRole("textbox").fill('{"name":"not allowed"}');
  await button("Preview").click();
  await page.locator("dialog [role=alert]").waitFor();
  await page.keyboard.press("Escape");
  await button("+160%").click();
  await page.getByText("Correct", { exact: true }).waitFor();
  await page
    .getByRole("button", { name: "Recalculate a cost estimate", exact: true })
    .click();
  await button("Copy mission").waitFor();
  const json = JSON.parse(
    (await page.locator("pre").textContent()).split("\n").at(-1),
  );
  Object.assign(json, {
    first: 7000,
    second: 18189,
    answer: 160,
    outcome: "observed",
  });
  await page.getByRole("textbox").fill(JSON.stringify(json));
  await button("Preview").click();
  await button("Submit for review").waitFor();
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
