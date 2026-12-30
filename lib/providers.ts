// Pure extraction from bounded official responses. No participant-supplied URLs or queries.
import { z } from "zod";
import { codes, region, sources, type Country } from "./core";
import { referenceSchema, type Reference } from "./reference";

export const cordisQuery =
  "https://cordis.europa.eu/search?format=json&q=contenttype%3D%27project%27&srt=/project/contentUpdateDate:decreasing&num=40";
export const tedQuery = {
  query: "form-type = result SORT BY publication-date DESC",
  fields: [
    "publication-number",
    "buyer-country",
    "form-type",
    "publication-date",
    "total-value",
    "total-value-cur",
  ],
  limit: 100,
  page: 1,
};
export const official = {
  grant: cordisQuery,
  notice: sources.ted.url,
  fund: sources.kohesio.url,
  output: sources.deliverables.url,
  commitment: sources.ftsdata.url,
};
const iso3: Record<string, Country> = {
  AUT: "AT",
  BEL: "BE",
  BGR: "BG",
  HRV: "HR",
  CYP: "CY",
  CZE: "CZ",
  DNK: "DK",
  EST: "EE",
  FIN: "FI",
  FRA: "FR",
  DEU: "DE",
  GRC: "GR",
  HUN: "HU",
  IRL: "IE",
  ITA: "IT",
  LVA: "LV",
  LTU: "LT",
  LUX: "LU",
  MLT: "MT",
  NLD: "NL",
  POL: "PL",
  PRT: "PT",
  ROU: "RO",
  SVK: "SK",
  SVN: "SI",
  ESP: "ES",
  SWE: "SE",
};
export function cents(value: unknown) {
  if (typeof value !== "string" && typeof value !== "number") return;
  // Only unambiguous EUR amounts with no more than two decimals.
  const m = /^(\d{1,13})(?:\.(\d{1,2}))?$/.exec(String(value));
  if (!m) return;
  const n = Number(m[1] + (m[2] || "").padEnd(2, "0"));
  if (Number.isSafeInteger(n)) return n;
}
export function admit(rows: Reference[], value: unknown) {
  const result = referenceSchema.safeParse(value);
  if (result.success) rows.push(result.data);
}
const cordisEntry = z.object({
  source: z.object({
    id: z.string(),
    title: z.string(),
    acronym: z.string(),
    contentUpdateDate: z.string(),
    ecMaxContribution: z.string(),
    totalCost: z.string(),
    relations: z.object({
      associations: z.array(
        z.object({
          attributes: z.object({ type: z.string() }),
          frameworkProgramme: z.string().optional(),
          address: z.object({ country: z.string() }).optional(),
        }),
      ),
    }),
  }),
});
const text = (s: string) => s.replace(/\s+/gu, " ").trim();
export function parseGrants(json: unknown) {
  const hits = z
    .object({
      content: z.object({ hits: z.array(z.unknown()).min(1).max(40) }),
    })
    .parse(json).content.hits;
  const results: Reference[] = [];
  for (const raw of hits) {
    const entry = cordisEntry.safeParse(raw);
    if (!entry.success) continue;
    const s = entry.data.source;
    const links = s.relations.associations;
    if (!links.some((x) => x.frameworkProgramme === "HORIZON")) continue;
    const coords = links.filter((x) => x.attributes.type === "coordinator");
    if (coords.length !== 1) continue;
    const code = coords[0].address?.country;
    admit(results, {
      kind: "grant",
      ref: s.id,
      name: text(s.acronym),
      title: text(s.title),
      day: s.contentUpdateDate.slice(0, 10),
      country: code === "EL" ? "GR" : code,
      amount: cents(s.ecMaxContribution),
      cost: cents(s.totalCost),
    });
  }
  return results;
}
export function parseNotices(json: unknown) {
  const response = z
    .object({
      notices: z.array(z.record(z.string(), z.unknown())).min(1).max(100),
      timedOut: z.literal(false).optional(),
    })
    .parse(json);
  const results: Reference[] = [];
  for (const n of response.notices) {
    const buyers = n["buyer-country"],
      currencies = n["total-value-cur"];
    if (
      !Array.isArray(buyers) ||
      buyers.length !== 1 ||
      typeof buyers[0] !== "string" ||
      !Array.isArray(currencies) ||
      currencies.length !== 1 ||
      currencies[0] !== "EUR" ||
      n["form-type"] !== "result"
    )
      continue;
    const amount = cents(n["total-value"]);
    if (!amount) continue;
    admit(results, {
      kind: "notice",
      ref: n["publication-number"],
      day: String(n["publication-date"]).slice(0, 10),
      country: iso3[buyers[0]],
      amount,
    });
  }
  return results;
}
export function parseFunds(json: unknown, day: string) {
  const groups = z
    .array(z.record(z.string(), z.unknown()))
    .min(1)
    .max(499)
    .parse(json);
  const results: Reference[] = [];
  for (const group of groups) {
    const country = codes.find((c) => region(c, "en") === group.country);
    if (
      !country ||
      !group.fund_code ||
      !/^\d+$/.test(String(group.records)) ||
      !/^\d+$/.test(String(group.operations))
    )
      continue;
    if (Number(group.records) < Number(group.operations))
      throw Error("Invalid operation counts");
    admit(results, {
      kind: "fund",
      country,
      ref: group.fund_code,
      day,
      rows: Number(group.records),
      operations: Number(group.operations),
    });
  }
  return results;
}
