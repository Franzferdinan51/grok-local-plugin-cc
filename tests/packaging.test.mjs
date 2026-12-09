import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));
}

test("ACP configs launch grok-local as an ACP stdio agent", () => {
  for (const rel of ["acp/zed-settings.json", "acp/jetbrains-acp.json"]) {
    const config = readJson(rel);
    const server = config.agent_servers["grok-local"];
    assert.ok(server, `${rel}: missing agent_servers.grok-local`);
    assert.deepEqual(server.args, ["agent", "stdio"], `${rel}: args`);
    assert.match(server.command, /grok-local$/, `${rel}: command must end with the grok-local binary`);
  }
  const zed = readJson("acp/zed-settings.json");
  assert.equal(zed.agent_servers["grok-local"].type, "custom", "zed: custom agent type");
});

test("portable Agent Plugin package is complete and points at the bridge", () => {
  const manifest = readJson("agent-plugin/plugin.json");
  assert.equal(manifest.name, "grok-local");
  assert.equal(manifest.mcpServers, "./mcp.json");
  const mcp = readJson("agent-plugin/mcp.json");
  const server = mcp.mcpServers["grok-local"];
  assert.equal(server.command, "node");
  assert.ok(server.args.some((a) => a.endsWith("mcp-server.mjs")), "mcp.json must run the bridge MCP server");
  const target = path.resolve(ROOT, "agent-plugin", server.args[0]);
  assert.ok(fs.existsSync(target), `mcp.json target must exist: ${server.args[0]}`);
  const skill = fs.readFileSync(path.join(ROOT, "agent-plugin/skills/grok-local/SKILL.md"), "utf8");
  assert.match(skill, /^---\nname: grok-local\n/m, "skill frontmatter");
  for (const tool of ["grok_local_review", "grok_local_delegate", "grok_local_check"]) {
    assert.ok(skill.includes(tool), `skill must document ${tool}`);
  }
});

test("per-harness shims all wire the same MCP server", () => {
  const gemini = readJson("harnesses/gemini/gemini-extension.json");
  assert.ok(gemini.mcpServers["grok-local"].args[0].endsWith("mcp-server.mjs"));
  const opencode = readJson("harnesses/opencode/opencode.json");
  assert.equal(opencode.mcp["grok-local"].type, "local");
  assert.ok(opencode.mcp["grok-local"].command.some((a) => a.endsWith("mcp-server.mjs")));
  const codexPlugin = readJson("harnesses/codex/.codex-plugin/plugin.json");
  assert.equal(codexPlugin.name, "grok-local");
  const codexToml = fs.readFileSync(path.join(ROOT, "harnesses/codex/config.toml"), "utf8");
  assert.match(codexToml, /\[mcp_servers\.grok-local\]/);
  assert.ok(codexToml.includes("mcp-server.mjs"));
  const hermesYaml = fs.readFileSync(path.join(ROOT, "harnesses/hermes/config.yaml"), "utf8");
  assert.match(hermesYaml, /mcp_servers:/);
  assert.ok(hermesYaml.includes("mcp-server.mjs"));
});

test("packaging docs exist for every route", () => {
  for (const rel of [
    "acp/README.md",
    "harnesses/README.md",
    "harnesses/codex/README.md",
    "harnesses/gemini/README.md",
    "harnesses/hermes/README.md",
  ]) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `missing ${rel}`);
  }
});
