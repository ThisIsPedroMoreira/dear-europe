// Run from the repository root with a local production site.
import {chromium} from "playwright";
import {copyFileSync,mkdirSync,readFileSync,writeFileSync} from "node:fs";
import assert from "node:assert/strict";
const dir="video/assets/";
const site=process.env.SITE||"http://127.0.0.1:3036";
mkdirSync(dir+"fonts",{recursive:true});
for(const [from,to] of [
 ["node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2","fonts/inter.woff2"],
 ["node_modules/@fontsource/oooh-baby/files/oooh-baby-latin-400-normal.woff2","fonts/letter.woff2"],
 ["public/icon.svg","mark.svg"],
 ["video/node_modules/gsap/dist/gsap.min.js","gsap.min.js"]
])copyFileSync(from,dir+to);
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||"msedge"});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1.75,reducedMotion:"reduce"});
 await page.goto(site);
 await page.waitForSelector(".map");
 await page.evaluate(()=>document.fonts.ready);
 await page.addStyleTag({content:".map-controls,.map-prompt{display:none!important}"});
 await page.locator(".map").screenshot({path:dir+"atlas.png"});
 await page.locator(".jumbo").click();
 await page.locator(".invitation").screenshot({path:dir+"setup.png"});
 const prompt=await page.locator(".invitation p").innerText();
 assert.match(prompt,/dear-europe\.vercel\.app\/connect/);
}finally{await browser.close()}
const a=JSON.parse(readFileSync("public/data/catalog.json","utf8")).audits.find(a=>a.id==="eca-1");
assert.equal(a.change,Math.round((a.revised/a.baseline-1)*100));
const v={base:a.baseline.toLocaleString("en-GB"),revised:a.revised.toLocaleString("en-GB"),change:a.change,project:a.name,ratio:(a.baseline/a.revised).toFixed(7)};
for(const scene of ["source","math","consent"]){
 const t=readFileSync("video/templates/"+scene+".html","utf8");
 const html=t.replace(/__([a-z]+)__/g,(_,k)=>{assert(k in v);return v[k]});
 writeFileSync("video/compositions/"+scene+".html",html);
}
