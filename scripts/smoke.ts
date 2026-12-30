import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import assert from "node:assert/strict";
import { revision, origin, auditURL } from "../lib/core";
async function main() {
  const base = process.argv[2] || origin;
  const client = new Client({ name: "dear-europe-smoke", version: "1.0" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(base + "/mcp")),
  );
  try {
    const { tools } = await client.listTools();
    assert.equal(tools.length, 8);
    assert(tools.some((t) => t.name === "get_updates"));
    const call = async (name: string, args: Record<string, unknown> = {}) => {
      const r = await client.callTool({ name, arguments: args });
      assert(!r.isError, JSON.stringify(r.content).slice(0, 200));
      return JSON.parse((r.content as { text: string }[])[0].text);
    };
    assert.equal((await call("get_overview")).revision, revision);
    assert((await call("get_methodology")).methodology);
    assert.equal((await call("get_mission", { country: "PT" })).country, "PT");
    assert.equal(
      (await call("get_sources", { mission: "eca-1" }))[0],
      auditURL,
    );
    const p = await call("get_project", { id: "101039048" });
    assert.equal(p.project.name, "GanESS");
    const data = {
      mission: "eca-1",
      revision,
      source: auditURL,
      first: 7000,
      second: 18189,
      answer: 160,
      outcome: "observed",
      model: "Undisclosed",
    };
    assert.equal(
      (await call("validate_investigation", data)).status,
      "matches-snapshot",
    );
    const invalid = await client.callTool({
      name: "submit_investigation",
      arguments: { ...data, answer: 0, consent: "review" },
    });
    assert(invalid.isError);
    assert.equal((await client.listPrompts()).prompts[0].name, "investigate");
    for (const path of [
      "/",
      "/pt",
      "/api/projects?id=101039048",
      "/api/mission?id=eca-1",
      "/data/catalog.json",
      "/downloads/openai.zip",
      "/downloads/claude.zip",
      "/downloads/gemini.zip",
      "/downloads/investigate.zip",
      "/icon.svg",
    ]) {
      const res = await fetch(base + path);
      assert.equal(res.status, 200, path);
      if (path.endsWith(".zip"))
        assert.equal(
          Buffer.from(await res.arrayBuffer())
            .subarray(0, 2)
            .toString(),
          "PK",
        );
      else if (path.includes("projects"))
        assert.equal((await res.json()).id, "101039048");
      else if (path.includes("mission"))
        assert.equal((await res.json()).revision, revision);
      else if (path === "/" || path === "/pt")
        assert.match(await res.text(), /Dear Europe/);
      else await res.arrayBuffer();
    }
    const headers = { "Content-Type": "application/json" };
    const oldForm = await fetch(base + "/api/submit", {
      method: "POST",
      headers,
      body: "{}",
    });
    assert([404, 405, 410].includes(oldForm.status));
    const denied = await fetch(base + "/mcp", {
      method: "POST",
      headers: { ...headers, origin: base },
      body: "{}",
    });
    assert.equal(denied.status, 403);
    const setup = await (await fetch(base + "/connect")).text();
    assert(
      setup.includes("get_mission") &&
        setup.includes("https://dear-europe.vercel.app/mcp"),
    );
    console.log(
      "Site, languages, downloads, API, MCP handshake, prompt, 8 tools and validation passed. No evidence submitted.",
    );
  } finally {
    await client.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
