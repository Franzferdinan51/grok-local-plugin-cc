# grok-local in other harnesses

One bridge, three doors — pick by what the harness speaks:

| Harness | Route | Where |
| --- | --- | --- |
| Claude Code | Native plugin (this repo's marketplace) | repo root README |
| Zed, JetBrains, other ACP clients | ACP — grok-local serves it natively | `../acp/` |
| Codex | MCP server (TOML config) | `codex/` |
| Hermes | MCP server (YAML config) or the Agent Plugin package | `hermes/` |
| Gemini CLI | Extension bundling the MCP server | `gemini/` |
| OpenCode | MCP server (JSON config) | `opencode/opencode.json` |
| Any Agent Plugins 1.0 host | Portable package | `../agent-plugin/` |
| Aider | No MCP/ACP/plugin surface — use grok-local directly from the shell | — |

## Official Grok Build as a host

xAI's Grok Build reads Claude-format plugins, skills, and MCP configs with
zero conversion, so this repo's Claude Code plugin works in it as-is.
Grok's own plugin directories are `.grok/plugins/` and `--plugin-dir`
(passed to `grok agent`; ignored in leader mode), and its own MCP config
lives in `~/.grok/config.toml` under `[mcp_servers.*]` — the Codex TOML
snippet in `codex/` is the same shape with a different file location.

Pointed the other way — official `grok` as the delegate instead of
grok-local — the bridge already supports it: set `GROK_BINARY=grok`. The
effort flag is picked per binary (`--reasoning-effort` for grok-local,
`--effort` for upstream grok; override with `GROK_EFFORT_FLAG`).

## The one rule every route shares

The MCP server is `plugins/grok-build/scripts/mcp-server.mjs` in this repo,
run with `node`, no dependencies. Every config above is just a different
harness's way of writing that one line.
