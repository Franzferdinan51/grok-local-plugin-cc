# Gemini CLI

Gemini CLI is **not** an MCP/ACP client in the usual sense: it only ever
acts as an ACP *agent* (`gemini --acp`). The way in is a **Gemini
extension**, which can bundle MCP servers.

1. Copy this folder's `gemini-extension.json` into
   `~/.gemini/extensions/grok-local/`, replacing the path with the absolute
   path of `plugins/grok-build/scripts/mcp-server.mjs` in your clone.
2. Trust note: extensions **cannot** mark their own MCP servers as trusted.
   If Gemini refuses to start the server, add the trust entry in your
   `~/.gemini/settings.json` — that file is the only place trust can be set.
3. The skill at `../../agent-plugin/skills/grok-local/SKILL.md` can be
   copied into the extension folder's `skills/` directory.

Two ecosystem notes, current as of December 2026:

- Unpaid Gemini CLI tiers were cut off on 2026-06-18; remaining access
  moved to the Antigravity CLI, which reads MCP servers from
  `~/.gemini/config/mcp_config.json` instead of extensions. The same
  `node …/mcp-server.mjs` server entry works there.
- Testing the Gemini path needs an API-key or Vertex account.
