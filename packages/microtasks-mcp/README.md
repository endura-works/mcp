# Microtasks for AI apps

Let your AI app work on your [Microtasks](https://microtasks.endura.works) board. Ask it to break a big job into tasks and "push it to Microtasks", and the tasks show up on your board with notes. It can also read, edit, group and tidy your tasks, put boxes exactly where you want them, and read, attach, rename and remove their files. Ask it to share a task or a group, and it gives you a public link.

The connection stays on your computer. Files your AI app attaches go to your Microtasks account, as if you had attached them yourself. It can attach a file from your disk by its path, but never a hidden one (such as `.env` or anything in `.ssh`). Anyone with a public link can open it; your links are listed in the app under **Shared links**, where you can remove them. Turn on **Read-only** in the Connect AI panel to stop all changes, public links included.

## Install

**Claude Code**
```sh
claude mcp add microtasks -- npx -y @endura.works/microtasks-mcp
```

**Codex**
```sh
codex mcp add microtasks -- npx -y @endura.works/microtasks-mcp
```

**Gemini CLI, Cursor, VS Code, LM Studio and other apps**
```json
{
  "mcpServers": {
    "microtasks": { "command": "npx", "args": ["-y", "@endura.works/microtasks-mcp"] }
  }
}
```

**Claude Desktop:** download `microtasks.mcpb` from [Releases](https://github.com/endura-works/mcp/releases) and double-click it.

You need [Node.js](https://nodejs.org) 20 or newer (Claude Desktop already includes it).

## Connect

Open **https://microtasks.endura.works/#mcp** in Chrome, Edge or Firefox. If the browser asks to allow local network access, allow it. The **Connect AI** panel then says *Connected*.

Keep that tab open while you work with your AI app.

## License

MIT
