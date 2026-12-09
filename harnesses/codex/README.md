# Codex

Codex is an MCP client (not an ACP client), so the integration is the
bridge MCP server.

1. Merge `config.toml` from this folder into `~/.codex/config.toml`,
   replacing the path with the absolute path of
   `plugins/grok-build/scripts/mcp-server.mjs` in your clone of this repo.
2. Restart Codex. The bridge tools appear as `grok_local_check`,
   `grok_local_review`, `grok_local_critique`, `grok_local_delegate`,
   `grok_local_runs`, `grok_local_show`, `grok_local_stop`,
   `grok_local_import`.
3. Optional: the `.codex-plugin/plugin.json` in this folder is a Codex
   plugin manifest for the same package, and the portable skill lives at
   `../../agent-plugin/skills/grok-local/SKILL.md` — copy it into
   `.agents/skills/` if you want Codex to know when to reach for the tools.
