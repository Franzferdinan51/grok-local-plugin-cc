---
description: Check whether the local Grok Local CLI is ready for the Claude Code bridge
argument-hint: ''
allowed-tools: Bash(node:*), AskUserQuestion
---

Run:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/grok-bridge.mjs" check --json $ARGUMENTS
```

If the result says Grok is unavailable:
- Do not invent an install path. Tell the user to install the Grok Local CLI and ensure `grok` is on PATH (or set `GROK_BINARY`).
- Then rerun `/grok-local:check` after they install it.

If Grok is already installed:
- Do not ask about installation.

Output rules:
- Present the final check output to the user.
- If Grok is installed but not authenticated, preserve the guidance to authenticate (for example complete login via interactive `grok`, then verify with `grok models`).
