# Grok Local ↔ Claude Code Bridge

Bridge [grok-local](https://github.com/Franzferdinan51/local-grok-cli) into Claude Code for review, critique, delegation, and session import. Fork of xAI's grok-build plugin, repointed at the local-first grok-local CLI — no xAI account, no cloud: the delegate is your local model in LM Studio.

This repository is a Claude Code marketplace plugin that shells out to the real `grok` CLI. Run status, results, and stop are owned by the plugin (PID + log files). There is no app-server broker.

## Requirements

- Node.js `>= 18.18`
- Grok Local CLI (`grok`) on `PATH`, or set `GROK_BINARY`
- LM Studio running with a model loaded (`grok-local models` succeeds) — grok-local is offline-first; there is no login

## Install

Add the marketplace in Claude Code:

```bash
/plugin marketplace add Franzferdinan51/grok-local-plugin-cc
```

Install the plugin:

```bash
/plugin install grok-local@grok-local
```

Reload plugins:

```bash
/reload-plugins
```

### Local install (from a clone)

From this repository root (path must be absolute):

```bash
# Resolve an absolute path to this clone, then add it as a local marketplace
claude plugin marketplace add "$(pwd)"
# example: claude plugin marketplace add /absolute/path/to/grok-build-plugin-cc

# Install the plugin from that marketplace
claude plugin install grok-local@grok-local
```

Or, when Claude Code is already open, use `/plugin` and add the local marketplace path, then install `grok-local@grok-local`.

## Check readiness

```text
/grok-local:check
```

Ready means: Node is available, `grok-local` is available, and the readiness probe via `grok-local models` succeeds (LM Studio reachable with a model loaded).

## Commands

### `/grok-local:check`

Probe Node + grok-local availability and LM Studio readiness.

### `/grok-local:review`

Read-only review of local git state:

```text
/grok-local:review --wait
/grok-local:review --background --scope working-tree
/grok-local:review --base main
/grok-local:review --wait --model grok-build --effort high
```

Runs:

```bash
grok-local -p <prompt> --agent explore --permission-mode plan --sandbox read-only --cwd <ws> --output-format plain
```

Optional: pass `--model` / `--effort` (`low`|`medium`|`high`). If omitted, Grok chooses defaults.

### `/grok-local:critique`

Same target selection as review, with a design/risk critique prompt and structured JSON output when possible:

```text
/grok-local:critique --wait
/grok-local:critique --base main challenge whether this was the right caching and retry design
/grok-local:critique --wait --model grok-build --effort high focus on failure modes
```

Optional: same `--model` / `--effort` flags as review.

### `/grok-local:delegate`

Delegate investigation or implementation to Grok via the `grok-local:grok-delegate` subagent:

```text
/grok-local:delegate investigate the flaky test in auth
/grok-local:delegate --resume apply the top fix
/grok-local:delegate --model grok-build --effort high fix the race
```

Write policy layering:

| Layer | Default |
| --- | --- |
| Bridge `run` CLI | **Read-only** (`--permission-mode plan` + `--sandbox read-only`) unless you pass `--write` |
| Delegate agent / skill | Adds `--write` by policy (write-capable delegate) unless the user asks for read-only |

- Direct `node …/grok-bridge.mjs run "…"` is therefore read-only unless `--write` is passed.
- `--resume` / `--resume-last` continues the last stored Grok session id via `grok -r <id>`.
- Prefer bridge `--background` for long work so runs record both `bridgePid` (Node worker) and `agentPid` (grok child).
- `/grok-local:stop` terminates **both** process trees when present (agent then bridge/worker).
- If you do not pass `--model` or `--effort`, Grok chooses its own defaults.

### `/grok-local:import`

Import the current Claude transcript into Grok:

```text
/grok-local:import
/grok-local:import --source ~/.claude/projects/.../session.jsonl
```

Uses `grok import` and prints a resume hint: `grok -r <id>`.

### `/grok-local:runs`

List active and recent plugin-owned runs:

```text
/grok-local:runs
/grok-local:runs <run-id> --wait
```

### `/grok-local:show`

Show stored output for a finished run:

```text
/grok-local:show
/grok-local:show <run-id>
```

### `/grok-local:stop`

Stop an active run by terminating tracked process trees:

```text
/grok-local:stop
/grok-local:stop <run-id>
```

Kills every distinct pid among `agentPid` (detached grok child) and `bridgePid` / legacy `companionPid` / legacy `pid` (bridge or run-worker). Terminal status is claimed under a locked CAS so a finishing worker cannot overwrite `cancelled` with `completed`.

## Other harnesses

Claude Code is one door. The same bridge works in the other mainline
harnesses, by the route each one speaks:

- **ACP clients (Zed, JetBrains, …)** — grok-local serves ACP natively
  (`grok-local agent stdio`). Ready-made configs: [`acp/`](acp/).
- **Codex, Hermes, OpenCode** — MCP clients; each takes the bridge MCP
  server (`plugins/grok-build/scripts/mcp-server.mjs`) in its own config
  shape. Snippets and notes: [`harnesses/`](harnesses/).
- **Gemini CLI** — not a client at all; it takes a Gemini extension that
  bundles the MCP server. See [`harnesses/gemini/`](harnesses/gemini/).
- **Agent Plugins 1.0 hosts** — a portable package (plugin.json + mcp.json
  + a skill) lives in [`agent-plugin/`](agent-plugin/).
- **Official Grok Build** reads this plugin's Claude format as-is, and the
  bridge can target upstream `grok` instead (`GROK_BINARY=grok`). Details
  in [`harnesses/README.md`](harnesses/README.md).

## Environment

| Variable | Purpose |
| --- | --- |
| `GROK_BINARY` | Optional override for the `grok` executable |
| `GROK_CC_SESSION_ID` | Claude session id (set by SessionStart hook) |
| `GROK_CC_TRANSCRIPT_PATH` | Claude transcript path (set by SessionStart hook) |
| `CLAUDE_PLUGIN_ROOT` | Plugin install root (host) |
| `CLAUDE_PLUGIN_DATA` | Plugin data root; state lives under `.../state` |
| `CLAUDE_ENV_FILE` | Host env file for session hooks |
| `CLAUDE_PROJECT_DIR` | Project directory from the host |

State fallback when `CLAUDE_PLUGIN_DATA` is unset: `$TMPDIR/grok-cc-runs`.

## Development

```bash
npm test
```

Tests use Node's built-in test runner and a fake `grok` binary on `PATH`. Runtime code uses Node stdlib only.

Version: `0.2.0`.

## License

Apache-2.0. See `LICENSE` and `NOTICE`.
