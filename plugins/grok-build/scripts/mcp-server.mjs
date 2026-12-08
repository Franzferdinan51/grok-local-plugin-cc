#!/usr/bin/env node
/**
 * grok-local bridge — MCP server.
 *
 * Exposes the grok-bridge runtime (review / critique / delegate / jobs)
 * as Model Context Protocol tools over stdio, so any MCP-speaking
 * harness — Codex, Hermes, Claude Code, and others — can delegate to
 * the local grok-local CLI through the same job control the Claude
 * Code plugin uses. Zero dependencies: newline-delimited JSON-RPC.
 *
 * The heavy lifting stays in grok-bridge.mjs; this server translates
 * tool calls into bridge invocations and returns their output.
 *
 * Env:
 *   GROK_BINARY                grok-local binary (passed through)
 *   GROK_LOCAL_MCP_TIMEOUT_MS  per-call timeout for foreground runs
 *                              (default 1800000 = 30 min)
 */

import { spawn } from "node:child_process";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const SERVER_NAME = "grok-local-bridge";
const SERVER_VERSION = "0.3.0";
const SUPPORTED_PROTOCOLS = ["2025-03-26", "2024-11-05", "2024-10-07"];
const BRIDGE = path.join(path.dirname(fileURLToPath(import.meta.url)), "grok-bridge.mjs");
const DEFAULT_TIMEOUT_MS = 1_800_000;

const EFFORT = { type: "string", enum: ["low", "medium", "high"] };
const SCOPE = { type: "string", enum: ["working-tree", "branch", "commit"] };

const TOOLS = [
  {
    name: "grok_local_check",
    description:
      "Readiness probe: is the grok-local binary available, and does `grok-local models` succeed (LM Studio reachable with a model loaded)? Returns the bridge's JSON check report.",
    inputSchema: { type: "object", properties: { cwd: { type: "string" } } }
  },
  {
    name: "grok_local_review",
    description:
      "Read-only review of local git state by the local grok-local model. Runs in the foreground and returns the review text unless background=true, which queues a job and returns its id (poll with grok_local_runs / grok_local_show).",
    inputSchema: {
      type: "object",
      properties: {
        cwd: { type: "string", description: "Workspace directory (default: server cwd)." },
        scope: SCOPE,
        base: { type: "string", description: "Base ref for branch/commit scopes, e.g. main." },
        model: { type: "string", description: "Loaded LM Studio model id; omit for the configured default." },
        effort: EFFORT,
        focus: { type: "string", description: "Optional focus text for the review." },
        background: { type: "boolean" }
      }
    }
  },
  {
    name: "grok_local_critique",
    description:
      "Like grok_local_review but adversarial: grok-local critiques the change or the given focus instead of reviewing neutrally.",
    inputSchema: {
      type: "object",
      properties: {
        cwd: { type: "string" },
        scope: SCOPE,
        base: { type: "string" },
        model: { type: "string" },
        effort: EFFORT,
        focus: { type: "string", description: "What to critique (or extra focus on top of the git target)." },
        background: { type: "boolean" }
      }
    }
  },
  {
    name: "grok_local_delegate",
    description:
      "Delegate a task to grok-local. Read-only sandbox by default; write=true lifts the sandbox so the delegate can modify files. Runs in the foreground unless background=true.",
    inputSchema: {
      type: "object",
      required: ["task"],
      properties: {
        task: { type: "string", description: "The task for the delegate." },
        cwd: { type: "string" },
        model: { type: "string" },
        effort: EFFORT,
        write: { type: "boolean", description: "Allow file writes (default false = read-only sandbox)." },
        resume_last: { type: "boolean", description: "Continue the latest delegate session for this repo." },
        background: { type: "boolean" }
      }
    }
  },
  {
    name: "grok_local_runs",
    description: "List bridge jobs for the workspace (JSON). all=true includes jobs from other sessions.",
    inputSchema: {
      type: "object",
      properties: { cwd: { type: "string" }, all: { type: "boolean" } }
    }
  },
  {
    name: "grok_local_show",
    description: "Show one job's status and output (JSON). Omit job_id for the latest job.",
    inputSchema: {
      type: "object",
      properties: { cwd: { type: "string" }, job_id: { type: "string" } }
    }
  },
  {
    name: "grok_local_stop",
    description: "Stop a running bridge job (JSON). Omit job_id for the latest running job.",
    inputSchema: {
      type: "object",
      properties: { cwd: { type: "string" }, job_id: { type: "string" } }
    }
  },
  {
    name: "grok_local_import",
    description:
      "Import a Claude Code session transcript into grok-local (JSON report). source is a path to a Claude session .jsonl; omit to use the latest session for the workspace.",
    inputSchema: {
      type: "object",
      properties: { cwd: { type: "string" }, source: { type: "string" } }
    }
  }
];

function bridgeArgsFor(tool, args = {}) {
  const cwdFlag = args.cwd ? ["--cwd", String(args.cwd)] : [];
  const modelFlag = args.model ? ["--model", String(args.model)] : [];
  const effortFlag = args.effort ? ["--effort", String(args.effort)] : [];
  const modeFlag = args.background ? ["--background"] : [];
  switch (tool) {
    case "grok_local_check":
      return ["check", "--json"];
    case "grok_local_review":
    case "grok_local_critique": {
      const argv = [tool === "grok_local_review" ? "review" : "critique"];
      if (args.scope) argv.push("--scope", String(args.scope));
      if (args.base) argv.push("--base", String(args.base));
      argv.push(...modelFlag, ...effortFlag, ...cwdFlag, ...modeFlag);
      if (!args.background) argv.push("--wait");
      if (args.focus) argv.push(String(args.focus));
      return argv;
    }
    case "grok_local_delegate": {
      const argv = ["run"];
      argv.push(...modelFlag, ...effortFlag, ...cwdFlag);
      if (args.write) argv.push("--write");
      if (args.resume_last) argv.push("--resume-last");
      argv.push(...modeFlag);
      // The bridge's run command has no --wait flag: foreground is its
      // default when --background is absent.
      argv.push(String(args.task ?? ""));
      return argv;
    }
    case "grok_local_runs": {
      const argv = ["runs", "--json"];
      if (args.all) argv.push("--all");
      argv.push(...cwdFlag);
      return argv;
    }
    case "grok_local_show": {
      const argv = ["show", "--json"];
      if (args.job_id) argv.push(String(args.job_id));
      argv.push(...cwdFlag);
      return argv;
    }
    case "grok_local_stop": {
      const argv = ["stop", "--json"];
      if (args.job_id) argv.push(String(args.job_id));
      argv.push(...cwdFlag);
      return argv;
    }
    case "grok_local_import": {
      const argv = ["import", "--json"];
      if (args.source) argv.push("--source", String(args.source));
      argv.push(...cwdFlag);
      return argv;
    }
    default:
      return null;
  }
}

function runBridge(argv, cwd) {
  const timeoutMs = Number(process.env.GROK_LOCAL_MCP_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS;
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [BRIDGE, ...argv], {
      cwd: cwd || process.cwd(),
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"]
    });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      stderr += `\n[mcp-server] bridge call timed out after ${timeoutMs}ms`;
    }, timeoutMs);
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => { stdout += chunk; });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.on("error", (error) => {
      clearTimeout(timer);
      resolve({ status: 1, stdout, stderr: stderr || error.message });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ status: code ?? 1, stdout, stderr });
    });
  });
}

async function callTool(name, args = {}) {
  const argv = bridgeArgsFor(name, args);
  if (!argv) {
    return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
  }
  const result = await runBridge(argv, args.cwd ? String(args.cwd) : undefined);
  const text = (result.stdout || "").trim() || (result.stderr || "").trim() || "(no output)";
  return {
    content: [{ type: "text", text }],
    isError: result.status !== 0
  };
}

function reply(id, result) {
  process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, result }) + "\n");
}

function replyError(id, code, message) {
  process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, error: { code, message } }) + "\n");
}

async function handle(message) {
  const { id, method, params } = message;
  if (id === undefined || id === null) {
    return; // notification: nothing to answer
  }
  switch (method) {
    case "initialize": {
      const requested = params?.protocolVersion;
      const protocolVersion = SUPPORTED_PROTOCOLS.includes(requested) ? requested : SUPPORTED_PROTOCOLS[0];
      reply(id, {
        protocolVersion,
        capabilities: { tools: {} },
        serverInfo: { name: SERVER_NAME, version: SERVER_VERSION }
      });
      return;
    }
    case "ping":
      reply(id, {});
      return;
    case "tools/list":
      reply(id, { tools: TOOLS });
      return;
    case "tools/call": {
      const result = await callTool(params?.name, params?.arguments ?? {});
      reply(id, result);
      return;
    }
    default:
      replyError(id, -32601, `Method not found: ${method}`);
  }
}

let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let index;
  while ((index = buffer.indexOf("\n")) >= 0) {
    const line = buffer.slice(0, index).trim();
    buffer = buffer.slice(index + 1);
    if (!line) continue;
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      continue;
    }
    handle(message).catch((error) => {
      if (message.id !== undefined && message.id !== null) {
        replyError(message.id, -32603, error instanceof Error ? error.message : String(error));
      }
    });
  }
});
