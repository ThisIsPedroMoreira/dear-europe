import { geoConicConformal, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import { readFileSync, writeFileSync } from "node:fs";
const world = JSON.parse(
  readFileSync("node_modules/world-atlas/countries-50m.json", "utf8"),
);
const geo = feature(world, world.objects.countries);
const projection = geoConicConformal()
  .parallels([39, 63])
  .rotate([-14, 0])
  .center([0, 52.4])
  .scale(963)
  .translate([365, 325])
  .clipExtent([
    [0, 0],
    [720, 670],
  ]);
const plot = geoPath(projection).digits(1);
const code =
  "040 AT 056 BE 100 BG 191 HR 196 CY 203 CZ 208 DK 233 EE 246 FI 250 FR 276 DE 300 GR 348 HU 372 IE 380 IT 428 LV 440 LT 442 LU 470 MT 528 NL 616 PL 620 PT 642 RO 703 SK 705 SI 724 ES 752 SE".split(
    " ",
  );
const eu = {},
  neighbors = [];
for (const f of geo.features) {
  const path = plot(f);
  if (!path) continue;
  if (code.includes(f.id)) {
    const cc = code[code.indexOf(f.id) + 1];
    eu[cc] = (eu[cc] || "") + path;
  } else if (f.properties.name === "N. Cyprus") eu.CY = (eu.CY || "") + path;
  else neighbors.push(path);
}
if (Object.keys(eu).length !== 27) throw Error("Missing territories");
const points = Object.fromEntries(
  Object.entries({
    FR: [2.4, 47],
    DE: [10, 51.2],
    PT: [-8, 39.8],
    ES: [-3.7, 40.5],
    SE: [15.3, 59.7],
    FI: [25.2, 63],
    PL: [19.8, 52],
    IT: [12.3, 43],
    RO: [25, 45.9],
    GR: [22, 39],
    IE: [-8, 53.2],
    LT: [24, 55.2],
    NL: [5.4, 52.45],
    CY: [33.25, 35],
    MT: [14.4, 35.9],
    LU: [6.1, 49.8],
  }).map(([k, p]) => [k, projection(p).map(Math.round)]),
);
console.log(points);
writeFileSync(
  "lib/map.json",
  JSON.stringify({ eu, context: neighbors.join(""), points }) + "\n",
);
