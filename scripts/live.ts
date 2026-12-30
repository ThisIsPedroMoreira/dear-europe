// Live-source diagnostics. Does not submit a contribution.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { origin, type Mission } from "../lib/core";
import { feeders } from "../lib/reference";
import assert from "node:assert/strict";
async function check() {
  const base = process.argv[2] || process.env.SITE || origin;
  const client = new Client({
    name: "dear-europe-feed-check",
    version: "1.0.0",
  });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(base + "/mcp")),
  );
  try {
    const call = async (name: string, args: Record<string, unknown>) => {
      const r = await client.callTool({ name, arguments: args }, undefined, {
        timeout: 125000,
      });
      const data = JSON.parse((r.content as { text: string }[])[0].text);
      assert(!r.isError, JSON.stringify(data).slice(0, 120));
      return data;
    };
    const checks = await Promise.allSettled(
      feeders.map(async (kind) => {
        const data = await (
          await fetch(base + "/api/updates?kind=" + kind)
        ).json();
        console.log(
          kind,
          data.status,
          data.checkedAt,
          data.items?.length,
          data.items?.[0]?.id,
        );
        assert.equal(data.status, "ok", kind);
        assert(data.items.length > 0);
        const until = Date.parse(data.nextCheckAt);
        assert(
          Number.isFinite(until) && until % (data.refreshSeconds * 1000) === 0,
        );
        const api = await call("get_updates", { kind });
        assert.equal(api.status, "ok", kind + " MCP");
        const first = data.items[0].id;
        const task: Mission = await call("get_mission", { mission: first });
        assert.equal(task.kind, kind);
        assert.equal(task.id, first);
        const web = await (
          await fetch(base + "/api/mission?id=" + first)
        ).json();
        assert.equal(task.source, web.source);
        const result = await call("validate_investigation", {
          mission: first,
          revision: task.revision,
          source: task.source,
          first: null,
          second: null,
          answer: null,
          outcome: "unavailable",
          model: "Undisclosed",
        });
        assert.equal(result.status, "unresolved");
        const choice = await call("get_mission", { kind, latest: true });
        assert.equal(choice.kind, kind);
        assert(api.items.some((r: { id: string }) => r.id === choice.id));
      }),
    );
    for (const result of checks)
      if (result.status === "rejected") {
        console.error(result.reason);
        process.exitCode = 1;
      }
    if (!process.exitCode)
      console.log(
        "All five windows served by web and MCP. No evidence submitted.",
      );
  } finally {
    await client.close();
  }
}
check().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
