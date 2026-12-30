import { parse } from "csv-parse/sync";
import { unzipSync } from "fflate";
import { projects } from "./store";
import { admit, cents } from "./providers";
import type { Reference } from "./reference";

const recency = (a: Reference, b: Reference) =>
  b.day.localeCompare(a.day) || a.ref.localeCompare(b.ref);

export function parseOutputs(bytes: Uint8Array) {
  const name = "projectDeliverables.csv";
  const archive = unzipSync(bytes, {
    filter: (entry) =>
      entry.name === name &&
      entry.originalSize > 0 &&
      entry.originalSize <= 80_000_000,
  });
  if (!archive[name] || archive[name].length > 80_000_000)
    throw Error("Unexpected deliverables bundle");
  const records: Reference[] = [];
  const groups = new Map<string, { day: string; ids: Set<string> }>();
  const grants = projects();
  const lines = new TextDecoder("utf-8", { fatal: true })
    .decode(archive[name])
    .trimEnd()
    .split(/\r?\n/);
  function columns(line: string) {
    if (!line.startsWith('"') || !line.endsWith('"'))
      throw Error("Invalid CORDIS wrappers");
    return line.slice(1, -1).split('";"');
  }
  const header = columns(lines.shift()!);
  if (
    header.join("|") !==
    "deliverableType|description|url|projectID|projectAcronym|contentUpdateDate|rcn|collection"
  )
    throw Error("CORDIS columns changed");
  for (const line of lines) {
    const fields = columns(line);
    if (fields.length !== header.length || !/^\d+$/.test(fields[3]))
      throw Error("Invalid CORDIS row");
    const r = {
      projectID: fields[3],
      url: fields[2],
      contentUpdateDate: fields[5],
    };
    const p = grants.get(r.projectID);
    const id =
      /^https:\/\/ec\.europa\.eu\/research\/participants\/documents\/downloadPublic\?documentIds=([0-9a-fA-F]+)&appId=PPGMS$/.exec(
        r.url,
      )?.[1];
    if (!p || !id) continue;
    const day = r.contentUpdateDate.slice(0, 10);
    const group = groups.get(p.id) || { day, ids: new Set<string>() };
    if (day > group.day) group.day = day;
    group.ids.add(id);
    groups.set(p.id, group);
  }
  // Document identities are used only in memory to avoid counting the same link twice.
  for (const [ref, group] of groups) {
    admit(records, {
      kind: "output",
      ref,
      links: group.ids.size,
      day: group.day,
      country: grants.get(ref)!.country,
    });
  }
  return records.sort(recency).slice(0, 80);
}

export function parseCommitments(bytes: Uint8Array, year: number) {
  const groups = new Map<
    string,
    { ref: string; day: string; amount: number } | null
  >();
  const grants = projects();
  let header = true;
  parse(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength), {
    bom: true,
    skip_empty_lines: true,
    max_record_size: 500000,
    on_record: (row: string[]) => {
      if (header) {
        header = false;
        if (
          row[2] !== "Publication Date" ||
          row[5] !== "Reference (Budget)" ||
          row[20] !== "Commitment contracted amount (EUR) (A)" ||
          row[27] !== "Project ID" ||
          row[33] !== "Programme name"
        )
          throw Error("FTS schema changed");
        return null;
      }
      const ref = row[27],
        budget = row[5];
      if (
        !grants.has(ref) ||
        row[33] !== "1.0.11 - Horizon Europe" ||
        !budget ||
        budget === "-"
      )
        return null;
      const amount = /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(row[20])
        ? cents(row[20].replaceAll(",", ""))
        : undefined;
      const day = row[2].split("/").reverse().join("-");
      const previous = groups.get(budget);
      if (
        previous === null ||
        amount === undefined ||
        (previous && (previous.ref !== ref || previous.amount !== amount))
      ) {
        groups.set(budget, null);
      } else if (!previous || previous.day < day)
        groups.set(budget, { ref, day, amount });
      return null;
    },
  });
  const records: Reference[] = [];
  for (const [budget, row] of groups) {
    if (!row) continue;
    const p = grants.get(row.ref)!;
    if (
      year === 2025 &&
      p.fts?.[0][0] === budget &&
      p.fts?.[0][1] === row.amount
    )
      continue;
    admit(records, {
      kind: "commitment",
      country: p.country,
      year,
      budget,
      ...row,
    });
  }
  return records.sort(recency).slice(0, 80);
}
