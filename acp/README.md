# grok-local over ACP (Agent Client Protocol)

grok-local speaks ACP natively — no bridge code needed. Any ACP client can
drive it as an agent:

- `grok-local agent stdio` — ACP over stdio (what most clients launch)
- `grok-local agent serve` — ACP over WebSocket (default `127.0.0.1:2419`)

These configs target **ACP v1** (the stable protocol; v2 is in preview).

First, find the binary's absolute path — clients do not inherit your shell
PATH:

```sh
which grok-local   # e.g. ~/.local/bin/grok-local
```

Replace `/REPLACE/WITH/PATH/TO/grok-local` in the files below with that path.

## Zed

Merge `zed-settings.json` from this folder into your Zed `settings.json`
(or copy the `agent_servers` block into it), fix the path, restart Zed, and
pick **grok-local** in the agent panel.

## JetBrains IDEs (2025.3+)

Copy `jetbrains-acp.json` to `~/.jetbrains/acp.json` (merge the
`agent_servers` block if the file already exists), fix the path, and restart
the IDE. grok-local appears in the AI Chat agent picker.

## Other ACP clients

The same command — the grok-local binary with args `["agent", "stdio"]` —
is what every ACP client needs. Community integrations exist for Neovim,
Emacs, VS Code, Qt Creator, Sublime Text, and Obsidian; their config shapes
differ, but the command and args are identical. marimo cannot register
custom self-serve agents yet.

## Notes

- grok-local is offline-first: ACP sessions run against your local models
  (LM Studio) and the model you have configured — the client never needs an
  xAI account.
- WebSocket mode (`agent serve`) binds localhost by default. Do not expose
  it beyond your machine without your own access controls.
