import { chromium } from "playwright";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
});
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
  });
  await page.goto("http://127.0.0.1:3035/");
  await page.addStyleTag({
    content: `.top,.actions,.map-controls,.map-prompt,.metrics,.footnote,section,footer{display:none!important}.hero{height:630px;margin-block:0}.message p{margin-bottom:0}.atlas{width:59%}`,
  });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "public/share.png" });
} finally {
  await browser.close();
}
