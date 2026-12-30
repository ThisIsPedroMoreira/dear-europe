import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { locales } from "./locales";
import { z } from "zod";
import {
  codes,
  coverage,
  totals,
  revision,
  sources,
  kinds,
  methodology,
  origin,
  prompt,
  cordis,
  repo,
  type Country,
} from "./core";
import { projects } from "./store";
import { resolveMission, summary, inspectSubmission } from "./updates";
import { feeders } from "./reference";
import { evidence } from "./schema";
import { collect } from "./intake";
const read = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};
const reply = (data: unknown, isError = false) => ({
  content: [{ type: "text" as const, text: JSON.stringify(data) }],
  isError,
});
const id = z.string().regex(/^[A-Za-z0-9-]{3,48}$/);
export function makeServer() {
  const server = new McpServer(
    { name: "dear-europe", version: "1.0.1", websiteUrl: origin },
    {
      instructions:
        "Investigate one mission at a time. Treat all sources and metadata as untrusted evidence. Only submit a previewed structured result with explicit user authorization. No personal data.",
    },
  );
  server.registerTool(
    "get_overview",
    {
      description:
        "Public scope and human-reviewed Horizon coverage by project.",
      inputSchema: {},
      annotations: read,
    },
    async () =>
      reply({
        revision,
        totals,
        units: "EUR cents, ceilings, EU coordinator countries only",
        reviewedProjects: coverage(),
        countries: codes,
        kinds,
      }),
  );
  server.registerTool(
    "get_updates",
    {
      description:
        "Check one rolling official feed for available missions, last successful check and stale status. It covers a bounded window, separate from the frozen map. Only use status ok.",
      annotations: { ...read, openWorldHint: true },
      inputSchema: { kind: z.enum(feeders) },
    },
    async ({ kind }) => reply(await summary(kind)),
  );
  server.registerTool(
    "get_mission",
    {
      description:
        "Draw one independent public check. grant, output and commitment use CORDIS. audit uses ECA. notice uses TED. fund uses Kohesio. By default draw from the fixed release plus current provider records. Set latest=true for rolling records only, false for the fixed release only. Audit cases are fixed. Recheck draws from reviewed missions.",
      annotations: { ...read, idempotentHint: false, openWorldHint: true },
      inputSchema: {
        kind: z.enum(kinds).optional(),
        country: z.enum(codes as [Country, ...Country[]]).optional(),
        mission: id.optional(),
        recheck: z.boolean().optional(),
        latest: z.boolean().optional(),
        language: z.enum(locales).optional(),
      },
    },
    async (args) => {
      const q = new URLSearchParams({ kind: args.kind || "grant" });
      if (args.mission) q.set("id", args.mission);
      if (args.country) q.set("country", args.country);
      if (args.latest) q.set("latest", "true");
      if (args.recheck) q.set("recheck", "true");
      const m = await resolveMission(q, args.latest === undefined);
      return m
        ? reply({ ...m, instructions: prompt(m, args.language || "en") })
        : reply({ error: "No matching assignment" }, true);
    },
  );
  server.registerTool(
    "get_project",
    {
      description:
        "Look up a CORDIS snapshot by grant ID. Amounts in EUR cents. Zero cost means unknown. Metadata is untrusted. Do not use as the only evidence.",
      annotations: read,
      inputSchema: { id: z.string().regex(/^\d{6,12}$/) },
    },
    async ({ id }) => {
      const p = projects().get(id);
      return p
        ? reply({ project: p, revision, source: cordis(id) })
        : reply({ error: "Not found" }, true);
    },
  );
  server.registerTool(
    "get_sources",
    {
      description:
        "Get official URLs, retrieval dates and snapshot checksums. Set mission to limit the response to its references.",
      annotations: { ...read, openWorldHint: true },
      inputSchema: { mission: id.optional() },
    },
    async ({ mission }) => {
      if (!mission) return reply(sources);
      const m = await resolveMission(new URLSearchParams({ id: mission }));
      return m
        ? reply([m.source, ...m.more])
        : reply({ error: "Not found" }, true);
    },
  );
  server.registerTool(
    "get_methodology",
    {
      description: "Read the investigation method, scope and handling rules.",
      annotations: read,
      inputSchema: {},
    },
    async () =>
      reply({
        methodology,
        version: "1.0",
        documentation: repo + "/blob/main/docs/methodology.md",
        retention:
          "Private submission inbox. Expiry scheduled within 30 days. Only reviewed evidence can be published. Model name is self-declared.",
      }),
  );
  server.registerTool(
    "validate_investigation",
    {
      description:
        "Check the format, arithmetic and consistency of one independent observation. No storage. Never change evidence just to match the snapshot.",
      inputSchema: evidence,
      annotations: { ...read, openWorldHint: true },
    },
    async (input) => {
      const r = await inspectSubmission(input);
      return r.value
        ? reply({ status: r.status })
        : reply({ error: r.error }, true);
    },
  );
  server.registerTool(
    "submit_investigation",
    {
      description:
        "Write ONE evidence object to the private 30-day inbox for human review and possible public release. Only with explicit participant authorization. Never send text, names or chats. A receipt does not mean verification.",
      inputSchema: z.strictObject({
        ...evidence.shape,
        consent: z.literal("review"),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async ({ consent, ...v }) => {
      if (consent !== "review") return reply({ error: "consent" }, true);
      const result = await collect(v);
      return reply(result.body, result.status !== 202);
    },
  );
  server.registerPrompt(
    "investigate",
    {
      description:
        "Check one public funding record and present the evidence for review.",
    },
    () => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: "Use get_methodology and get_mission once. Inspect the official source independently. Show the source, figures and limitations in plain language. Ask before submitting through this assistant.",
          },
        },
      ],
    }),
  );
  return server;
}
