import { randomInt } from "node:crypto";
import { projects } from "./store";
import {
  catalog,
  revision,
  reviewed,
  cordis,
  ted,
  ftsHelp,
  sources,
  auditURL,
  region,
  kinds,
  codes,
  type Kind,
  type Country,
  type Mission,
  type Result,
} from "./core";
import { recordID, type Reference } from "./reference";
import { evidence } from "./schema";

type Task = {
  mission: Mission;
  key: [number, number | null, number | null];
};
const money = "EUR cents, without separators";
const empty = "null";
export const campaignIds = (kind: Kind): string[] => {
  if (kind === "audit") return catalog.audits.map((x) => x.id);
  if (kind === "notice")
    return catalog.procurement.map((x) => "notice-" + x.id);
  if (kind === "fund")
    return catalog.cohesion.map((x, i) => "fund-" + x.country + "-" + i);
  return [...projects().values()]
    .filter((p) => kind === "grant" || (kind === "output" ? p.links : p.fts))
    .map((p) => kind + "-" + p.id);
};
export function lookup(id: string, reference?: Reference): Task | undefined {
  const identity = reference ? recordID(reference) : undefined;
  if (identity && id !== identity.id) return;
  const [prefix, num, idx] = id.split("-");
  const kind = prefix === "eca" ? "audit" : (prefix as Kind);
  if (!kinds.includes(kind)) return;
  const base = {
    id,
    kind,
    revision: identity?.revision ?? revision,
    more: [] as string[],
  };
  if (kind === "audit") {
    const a = catalog.audits.find((v) => v.id === id);
    if (!a) return;
    return {
      mission: {
        ...base,
        name: a.name,
        title: "ECA 02/2026",
        source: auditURL,
        locator:
          "Special Report 02/2026, Table 1, p. 9, " +
          a.name +
          " including footnotes",
        question:
          "Compare the estimate in Special Report 10/2020 (column b) with the November 2025 revision (column c). Both are in millions of euros at 2019 prices. Calculate (c/b − 1) × 100 to the nearest integer. Check the notes on scope. These are estimates.",
        fields: [
          "b, millions of EUR",
          "c, millions of EUR",
          "signed change, whole percent",
        ],
      },
      key: [a.baseline, a.revised, a.change],
    };
  }
  if (kind === "notice") {
    const n =
      reference?.kind === "notice"
        ? {
            id: reference.ref,
            country: reference.country,
            amount: reference.amount,
            category: "TED · " + reference.day,
          }
        : catalog.procurement.find((v) => "notice-" + v.id === id);
    if (!n) return;
    return {
      mission: {
        ...base,
        country: n.country as Country,
        name: n.id,
        title: n.category,
        source: ted(n.id),
        more: ["html", "pdf", "xml"].map(
          (format) => "https://ted.europa.eu/en/notice/" + n.id + "/" + format,
        ),
        locator:
          "TED result " +
          n.id +
          " of " +
          (reference?.day || "27 November 2026") +
          ", section 6 (results)",
        question:
          "Read the official HTML, PDF or XML listed here. Keep the canonical TED URL in the evidence. Find the overall value of all contracts awarded in this notice, excluding VAT. Verify EUR. Do not substitute an individual lot, a framework ceiling or an estimate. A procurement notice is not evidence of EU financing or payment.",
        fields: ["total notice result value in " + money, empty, empty],
      },
      key: [n.amount, null, null],
    };
  }
  if (kind === "fund") {
    const f =
      reference?.kind === "fund"
        ? {
            country: reference.country,
            fund: reference.ref,
            rows: reference.rows,
            operations: reference.operations,
          }
        : catalog.cohesion[Number(idx)];
    if (!f || (!reference && id !== "fund-" + f.country + "-" + Number(idx)))
      return;
    const name = region(f.country, "en");
    return {
      mission: {
        ...base,
        country: f.country as Country,
        name: name + " · " + f.fund,
        title: "Kohesio 2014–2020",
        source: sources.kohesio.url,
        locator:
          "Kohesio single-country rows, country=" +
          name +
          ", fund_code=" +
          f.fund,
        question:
          "Compare the number of dataset rows and distinct operation identifiers. Calculate rows minus operations. Multiple records can describe one operation. Do not add rows across groups or infer double funding.",
        fields: ["records", "operations", "records minus operations"],
      },
      key: [f.rows, f.operations, f.rows - f.operations],
    };
  }
  if (!reference && id !== kind + "-" + num) return;
  const known = projects().get(num);
  const p:
    | Pick<
        import("./core").Project,
        "name" | "country" | "title" | "amount" | "cost" | "links" | "fts"
      >
    | undefined = !reference
    ? known
    : reference.kind === "grant"
      ? reference
      : {
          name: known?.name || "CORDIS " + num,
          title: known?.title || "Horizon Europe",
          country: reference.country,
          amount: 0,
          cost: 0,
          links: reference.kind === "output" ? reference.links : undefined,
          fts:
            reference.kind === "commitment"
              ? [[reference.budget, reference.amount]]
              : undefined,
        };
  if (!p) return;
  const shared = {
    ...base,
    country: p.country,
    name: p.name,
    title: p.title,
    source: cordis(num),
    locator: "CORDIS grant agreement " + num + " (" + p.name + ")",
  };
  if (kind === "grant") {
    return {
      mission: {
        ...shared,
        question:
          "Find the EU contribution and the total cost on the official project fact sheet. If total cost is zero or absent treat it as unavailable and leave second and answer null. Otherwise subtract the contribution from cost. A contribution ceiling is not expenditure. Check for changes since this data release.",
        fields: [
          "EU contribution in " + money,
          "total cost in " + money + " or null",
          "cost minus contribution in cents or null",
        ],
      },
      key: [p.amount, p.cost || null, p.cost ? p.cost - p.amount : null],
    };
  }
  if (kind === "output" && p.links) {
    return {
      mission: {
        ...shared,
        source: cordis(num) + "/results",
        more: [cordis(num)],
        locator: shared.locator + ", Results, Deliverables",
        question:
          "Inspect only the public CORDIS Results page. Never open or download the attachments. Count distinct Commission document links under Deliverables by the documentIds value of each downloadPublic link with appId PPGMS. Exclude publications, unrelated links and duplicates. If the listing cannot be fully inspected, use unclear or unavailable. A missing link is not evidence of incomplete work.",
        fields: [
          "distinct deliverable links on the public index",
          empty,
          empty,
        ],
      },
      key: [p.links, null, null],
    };
  }
  if (kind === "commitment" && p.fts) {
    const [ref, cents] = p.fts[0];
    const year = reference?.kind === "commitment" ? reference.year : 2025;
    return {
      mission: {
        ...shared,
        source: sources.ftsdata.url.replace("2025_", year + "_"),
        more: [ftsHelp, cordis(num)],
        locator:
          shared.locator + ", FTS " + year + " Reference (Budget) " + ref,
        question:
          "Check this specific Reference (Budget) in the " +
          year +
          " FTS CSV. Confirm Project ID and the commitment contracted amount (EUR) (A). Read one value for this reference even when repeated across participants. Compare IDs with the CORDIS sheet. Do not infer a payment or equate the commitment to the whole grant.",
        fields: [
          "FTS Project ID as integer",
          "commitment A in " + money,
          empty,
        ],
      },
      key: [Number(num), cents, null],
    };
  }
}
const pools = new Map<string, string[]>();
export function fixedIds(
  kind: Kind,
  country?: Country,
  recheck = false,
): readonly string[] {
  const key = kind + ":" + country + ":" + recheck;
  let ids = pools.get(key);
  if (!ids) {
    ids = campaignIds(kind).filter((id) => {
      if (recheck !== reviewed.has(id)) return false;
      if (!country) return true;
      if (kind === "audit") return false;
      return (
        (kind === "notice" || kind === "fund"
          ? lookup(id)?.mission.country
          : projects().get(id.split("-")[1])?.country) === country
      );
    });
    pools.set(key, ids);
  }
  return ids;
}
export function choose(
  kind: Kind,
  country?: Country,
  recheck = false,
  exclude?: string,
) {
  const ids = fixedIds(kind, country, recheck);
  if (!ids.length) return;
  const skip = exclude && ids.length > 1 ? ids.indexOf(exclude) : -1;
  const index = randomInt(ids.length - (skip >= 0 ? 1 : 0));
  return lookup(ids[skip >= 0 && index >= skip ? index + 1 : index])?.mission;
}
export function select(q: URLSearchParams) {
  const id = q.get("id"),
    kind = q.get("kind") ?? "grant",
    cc = q.get("country");
  if (id) return lookup(id)?.mission;
  if (!kinds.includes(kind as Kind) || (cc && !codes.includes(cc as Country)))
    return;
  return choose(
    kind as Kind,
    (cc || undefined) as Country | undefined,
    q.get("recheck") === "true",
    q.get("exclude") || undefined,
  );
}
export function inspect(value: unknown, reference?: Reference) {
  const parsed = evidence.safeParse(value);
  if (!parsed.success) return { error: "format" } as const;
  const v = parsed.data;
  if (v.revision !== (reference ? recordID(reference).revision : revision))
    return { error: "revision" } as const;
  const t = lookup(v.mission, reference);
  if (!t || v.source !== t.mission.source) return { error: "source" } as const;
  const nums = [v.first, v.second, v.answer];
  if (v.outcome !== "observed") {
    if (nums.some((x) => x !== null)) return { error: "format" } as const;
    return { value: v, status: "unresolved" } as const;
  }
  if (v.first === null || v.first < 0 || (v.second !== null && v.second < 0))
    return { error: "format" } as const;
  const kind = t.mission.kind;
  if (kind === "grant") {
    if (
      v.second === null
        ? v.answer !== null
        : v.second <= 0 || v.answer !== v.second - v.first
    )
      return { error: "math" } as const;
  } else if (kind === "audit") {
    if (
      !v.first ||
      !v.second ||
      v.answer !== Math.round((v.second / v.first - 1) * 100)
    )
      return { error: "math" } as const;
  } else if (kind === "fund") {
    if (
      v.second === null ||
      v.first < v.second ||
      v.answer !== v.first - v.second
    )
      return { error: "math" } as const;
  } else if (nums.some((n, i) => (n === null) !== (t.key[i] === null)))
    return { error: "format" } as const;
  return {
    value: v,
    status: t.key.every((x, i) => x === nums[i])
      ? "matches-snapshot"
      : "differs-from-snapshot",
  } as const;
}
export const fingerprint = (v: Result) =>
  [v.mission, v.revision, v.first, v.second, v.answer, v.outcome, v.model].join(
    ":",
  );
