---
name: grok-local
description: Delegate code review, critique, and bounded tasks to the user's local grok-local CLI through the grok-local MCP tools. Use when a second opinion from a local model would help, or when the user asks to involve grok-local.
---

# Working with grok-local

The `grok-local` MCP server wraps the user's local grok-local CLI. It runs
**local models** (served by LM Studio on the user's machine) — no cloud
account is involved, and the model that answers is the one the user has
configured in grok-local.

## Tools

- `grok_local_check` — readiness: is grok-local installed and is its model
  backend (LM Studio) answering? Run this first if anything fails.
- `grok_local_review` — read-only review of the current changes or a target.
- `grok_local_critique` — adversarial critique of a plan, diff, or design.
- `grok_local_delegate` — hand grok-local a bounded task. Runs in a
  **read-only sandbox by default**; pass `write: true` only when the user
  actually wants it to change files.
- `grok_local_runs` / `grok_local_show` — list background jobs / read one
  job's output. Long delegations run as jobs: start one, then poll
  `grok_local_runs` and read the result with `grok_local_show`.
- `grok_local_stop` — stop a running job.
- `grok_local_import` — import a Claude Code session into grok-local.

## Rules

- Treat grok-local's output as a second opinion, not ground truth. Verify
  anything load-bearing against the actual code before acting on it.
- Keep delegated tasks bounded and self-contained: the local model does not
  share this conversation's context.
- Do not pass secrets, credentials, or private data in prompts.
