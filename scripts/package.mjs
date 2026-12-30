import { zipSync } from "fflate";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const skills = ["skills/investigate/SKILL.md", "skills/countercheck/SKILL.md"];
const packages = {
  openai: [".codex-plugin/plugin.json", ".codex-plugin/mcp.json", ...skills],
  claude: [".claude-plugin/plugin.json", ...skills],
  gemini: ["gemini-extension.json", ...skills],
  investigate: [skills[0]],
  countercheck: [skills[1]],
};
// Publish a minimal, reproducible plugin root independent of the application.
const pluginRoot = "plugins/dear-europe/";
for (const path of new Set([...packages.openai, ...packages.claude])) {
  mkdirSync(pluginRoot + path.slice(0, path.lastIndexOf("/")), {
    recursive: true,
  });
  writeFileSync(pluginRoot + path, readFileSync(path));
}
const out = "public/downloads/";
mkdirSync(out, { recursive: true });
const checksums = [];
for (const [name, files] of Object.entries(packages)) {
  const zip = zipSync(
    Object.fromEntries(
      files.map((path) => [
        files.length === 1 ? path.replace("skills/", "") : path,
        readFileSync(path),
      ]),
    ),
    { mtime: new Date(2026, 0, 1), level: 9 },
  );
  writeFileSync(out + name + ".zip", zip);
  checksums.push(
    createHash("sha256").update(zip).digest("hex") + "  " + name + ".zip",
  );
}
writeFileSync(out + "SHA256SUMS", checksums.join("\n") + "\n");
