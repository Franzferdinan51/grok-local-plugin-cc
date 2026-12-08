import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

import { buildEnv, installFakeGrok } from "./fake-grok-fixture.mjs";
import { makeTempDir } from "./helpers.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SERVER = path.join(ROOT, "plugins", "grok-build", "scripts", "mcp-server.mjs");

function startServer(env) {
  const child = spawn("node", [SERVER], { cwd: ROOT, env, stdio: ["pipe", "pipe", "pipe"] });
  const pending = new Map();
  let buffer = "";
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
    buffer += chunk;
    let index;
    while ((index = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, index).trim();
      buffer = buffer.slice(index + 1);
      if (!line) continue;
      const message = JSON.parse(line);
      if (message.id !== undefined && pending.has(message.id)) {
        pending.get(message.id)(message);
        pending.delete(message.id);
      }
    }
  });
  let nextId = 1;
  const request = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, resolve);
      child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
      setTimeout(() => reject(new Error(`timeout waiting for ${method}`)), 30000);
    });
  const notify = (method) => {
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method }) + "\n");
  };
  return { child, request, notify };
}

function hermeticEnv() {
  const binDir = makeTempDir();
  const pluginDataDir = makeTempDir();
  installFakeGrok(binDir);
  return buildEnv(binDir, { CLAUDE_PLUGIN_DATA: pluginDataDir });
}

test("mcp server negotiates initialize and lists the bridge tools", async () => {
  const { child, request, notify } = startServer(hermeticEnv());
  try {
    const init = await request("initialize", { protocolVersion: "2024-11-05", capabilities: {} });
    assert.equal(init.result.serverInfo.name, "grok-local-bridge");
    assert.equal(init.result.protocolVersion, "2024-11-05");
    notify("notifications/initialized");

    const list = await request("tools/list");
    const names = list.result.tools.map((tool) => tool.name).sort();
    assert.deepEqual(names, [
      "grok_local_check",
      "grok_local_critique",
      "grok_local_delegate",
      "grok_local_import",
      "grok_local_review",
      "grok_local_runs",
      "grok_local_show",
      "grok_local_stop"
    ]);
  } finally {
    child.kill();
  }
});

test("mcp grok_local_check returns the bridge JSON report via the fake binary", async () => {
  const { child, request, notify } = startServer(hermeticEnv());
  try {
    await request("initialize", { protocolVersion: "2024-11-05", capabilities: {} });
    notify("notifications/initialized");

    const call = await request("tools/call", { name: "grok_local_check", arguments: {} });
    assert.equal(call.result.isError, false);
    const payload = JSON.parse(call.result.content[0].text);
    assert.equal(payload.ready, true);
    assert.equal(payload.grok.available, true);
  } finally {
    child.kill();
  }
});

test("mcp grok_local_runs returns a JSON snapshot for a fresh workspace", async () => {
  const { child, request, notify } = startServer(hermeticEnv());
  try {
    await request("initialize", { protocolVersion: "2024-11-05", capabilities: {} });
    notify("notifications/initialized");

    const call = await request("tools/call", { name: "grok_local_runs", arguments: {} });
    assert.equal(call.result.isError, false);
    const payload = JSON.parse(call.result.content[0].text);
    assert.ok(payload && typeof payload === "object");
  } finally {
    child.kill();
  }
});

test("mcp unknown tool is an error result, not a crash", async () => {
  const { child, request, notify } = startServer(hermeticEnv());
  try {
    await request("initialize", { protocolVersion: "2024-11-05", capabilities: {} });
    notify("notifications/initialized");

    const call = await request("tools/call", { name: "nope", arguments: {} });
    assert.equal(call.result.isError, true);
    assert.match(call.result.content[0].text, /Unknown tool/);
  } finally {
    child.kill();
  }
});
