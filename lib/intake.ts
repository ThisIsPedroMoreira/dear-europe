import { createHash, randomUUID } from "node:crypto";
import { list, put } from "@vercel/blob";
import { fingerprint } from "./mission";
import { inspectSubmission } from "./updates";

const dailyLimit = 15;
const attempts = new Map<string, number>();
let minute = 0;
let closedDay = "";
let busy = false;
export function permit(req: Request) {
  const from = req.headers.get("origin");
  if (from && !["https://chatgpt.com", "https://claude.ai"].includes(from))
    return 403;
  if (req.headers.get("sec-fetch-site") === "same-origin") return 403;
  if (
    req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  )
    return 415;
  const now = Math.floor(Date.now() / 60000);
  if (now !== minute) {
    minute = now;
    attempts.clear();
  }
  const ip = process.env.VERCEL
    ? req.headers.get("x-vercel-forwarded-for") || "unknown"
    : "local";
  const k = createHash("sha256")
    .update(String(now) + ":mcp:" + ip)
    .digest("hex");
  const count = (attempts.get(k) || 0) + 1;
  if (count > 90 || attempts.size > 5000) return 429;
  attempts.set(k, count);
  return 0;
}
export async function readJSON(req: Request, max = 6000) {
  if (Number(req.headers.get("content-length")) > max || !req.body) return;
  const reader = req.body.getReader(),
    chunks = [];
  let length = 0;
  while (true) {
    const res = await reader.read();
    if (res.done) break;
    length += res.value.length;
    if (length > max) {
      await reader.cancel();
      return;
    }
    chunks.push(res.value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString()) as unknown;
  } catch {
    return;
  }
}
type Reply = {
  status: number;
  body: { error: string } | { receipt: string; state: "pending" };
};
const problem = (status: number, error: string): Reply => ({
  status,
  body: { error },
});
export async function collect(input: unknown): Promise<Reply> {
  const checked = await inspectSubmission(input);
  if (!checked.value) return problem(400, checked.error);
  if (!process.env.BLOB_READ_WRITE_TOKEN || process.env.INTAKE_PAUSED === "1")
    return problem(503, "paused");
  const date = new Date().toISOString().slice(0, 10);
  if (closedDay === date) return problem(429, "full");
  if (busy) return problem(429, "busy");
  busy = true;
  try {
    const prefix = "inbox/" + date + "/";
    const hash = createHash("sha256")
      .update(fingerprint(checked.value))
      .digest("hex");
    const pathname = prefix + hash + ".json";
    const { blobs } = await list({ prefix, limit: dailyLimit });
    if (blobs.some((b) => b.pathname === pathname))
      return problem(409, "duplicate");
    if (blobs.length >= dailyLimit) {
      closedDay = date;
      return problem(429, "full");
    }
    const receipt = randomUUID();
    const record = {
      date,
      receipt,
      check: checked.status,
      evidence: checked.value,
      reference: checked.reference,
    };
    await put(pathname, JSON.stringify(record), {
      access: "private",
      contentType: "application/json",
      addRandomSuffix: false,
      allowOverwrite: false,
      // Blob rounds expiry up to UTC midnight. Keep the public 30-day bound.
      ttlDays: 29,
    });
    return { status: 202, body: { state: "pending", receipt } };
  } catch {
    return problem(503, "paused");
  } finally {
    busy = false;
  }
}
