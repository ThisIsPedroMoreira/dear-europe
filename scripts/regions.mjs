import { readdirSync, readFileSync, writeFileSync } from "node:fs";
const countries = Object.keys(
  JSON.parse(readFileSync("public/data/catalog.json")).countries,
);
const names = {};
for (const file of readdirSync("locales").sort()) {
  const lang = file.slice(0, 2);
  const formatter = new Intl.DisplayNames([lang === "pt" ? "pt-PT" : lang], {
    type: "region",
  });
  names[lang] = Object.fromEntries(countries.map((k) => [k, formatter.of(k)]));
}
writeFileSync("lib/regions.json", JSON.stringify(names, null, 2) + "\n");
