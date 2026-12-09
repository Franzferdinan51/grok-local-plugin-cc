# Hermes

Hermes is an MCP client, so the integration is the bridge MCP server.

1. Merge `config.yaml` from this folder into `~/.hermes/config.yaml`,
   replacing the path with the absolute path of
   `plugins/grok-build/scripts/mcp-server.mjs` in your clone of this repo.
2. Restart Hermes (or its gateway). The bridge tools appear namespaced as
   `mcp__grok-local__grok_local_review`, `mcp__grok-local__grok_local_delegate`,
   and so on.
3. Hermes also consumes portable Agent Plugins 1.0 packages — the package
   in `../../agent-plugin/` (plugin.json + mcp.json + skills) can be
   installed as one instead of editing YAML by hand.

Note the direction: Hermes can also *serve* ACP (`hermes acp`), but it does
not consume ACP, so there is no ACP route from Hermes to grok-local — MCP
is the way.
