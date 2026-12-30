import { createHash } from "node:crypto";
import { z } from "zod";
import { codes, type Country } from "./core";
const nonnegative = z.number().int().safe().nonnegative();
const id = z.string().regex(/^\d{6,12}$/);
const shared = {
  country: z.enum(codes as [Country, ...Country[]]),
  day: z.iso.date(),
};
const title = z
  .string()
  .min(1)
  .max(340)
  .regex(/^[^\u0000-\u001F\u007F]+$/);
export const referenceSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    ...shared,
    kind: z.literal("grant"),
    ref: id,
    name: title,
    title,
    amount: nonnegative,
    cost: nonnegative,
  }),
  z.strictObject({
    ...shared,
    kind: z.literal("notice"),
    ref: z.string().regex(/^\d{1,7}-20\d\d$/),
    amount: nonnegative,
  }),
  z.strictObject({
    ...shared,
    kind: z.literal("fund"),
    ref: z.string().regex(/^[A-Z0-9 |/]{1,28}$/),
    rows: nonnegative,
    operations: nonnegative,
  }),
  z.strictObject({
    ...shared,
    kind: z.literal("output"),
    ref: id,
    doc: z.string().regex(/^[a-fA-F0-9]{6,80}$/),
  }),
  z.strictObject({
    ...shared,
    kind: z.literal("commitment"),
    ref: id,
    budget: z.string().regex(/^[a-zA-Z0-9._/-]{1,70}$/),
    amount: nonnegative,
    year: z.number().int().min(2025).max(2100),
  }),
]);
export type Reference = z.infer<typeof referenceSchema>;
export const feeders = [
  "grant",
  "notice",
  "fund",
  "output",
  "commitment",
] as const;
export type FeedKind = (typeof feeders)[number];
export type Feed = {
  kind: FeedKind;
  checkedAt: string;
  records: Reference[];
  sourceURL: string;
  hash: string;
  upstreamDate?: string;
};
export function recordID(input: Reference) {
  // Sort keys explicitly so a re-serialized reference retains its identity.
  const hash = createHash("sha256")
    .update(JSON.stringify(input, Object.keys(input).sort()))
    .digest("hex")
    .slice(0, 12);
  const visible = input.kind === "fund" ? input.country : input.ref;
  return { revision: hash, id: input.kind + "-" + visible + "-v" + hash };
}
export function feedFor(id: string): FeedKind | undefined {
  const kind = id.split("-")[0] as FeedKind;
  return feeders.includes(kind) &&
    /^[a-z]+-[0-9A-Z-]{2,18}-v[a-f0-9]{12}$/.test(id)
    ? kind
    : undefined;
}
