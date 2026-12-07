# Clangd LSP

Use clangd for C and C++ code navigation and diagnostics in Codex. Supported source extensions are `.c`, `.h`, `.cpp`, `.cc`, `.cxx`, `.hpp`, `.hxx`, `.C`, `.H`.

## Prerequisites

- Node.js 22 or newer on the Codex host's PATH.
- Use the project's compilation database for accurate build flags. [Language-server documentation](https://clangd.llvm.org/installation)

## Automatic clangd installation

If clangd is unavailable on PATH, the plugin downloads the latest stable x64 release from the official [clangd releases](https://github.com/clangd/clangd/releases) and verifies GitHub's published SHA-256 digest. It extracts the binary and builtin headers into the user's cache.

- Windows: `%LOCALAPPDATA%\codex-plugin-ports\clangd-lsp`
- macOS: `~/Library/Caches/codex-plugin-ports/clangd-lsp`
- Linux: `$XDG_CACHE_HOME/codex-plugin-ports/clangd-lsp`, defaulting to `~/.cache/codex-plugin-ports/clangd-lsp`

The first download requires an internet connection. When using an HTTP proxy, set the proxy environment variables before starting Codex and make curl available on PATH. The Codex MCP manifest forwards the proxy and curl CA settings to the installer. Install clangd manually on other operating systems and architectures.

## Use in Codex

After adding the marketplace, install this plugin and start a new Codex conversation.

~~~powershell
codex plugin add 'clangd-lsp@codex-plugin-ports'
~~~

Ask Codex to use the clangd language-server tools for your project. Call `lsp_start` with the absolute project root and poll `lsp_status` if initialization is pending. Queries use saved files and zero-based UTF-16 positions. The available features and indexing behavior depend on the native server.

Open trusted workspaces. A native language server can run build or project tools while indexing. Stop the workspace with `lsp_stop` when you finish or before starting another workspace.

## Upstream and changes

Adapted from Anthropic's [clangd-lsp](https://github.com/anthropics/claude-plugins-official/tree/0412be76f50ab4f4f8abff3753efa9269fbbca5b/plugins/clangd-lsp) under the [Apache License 2.0](LICENSE). This port keeps the upstream file mappings and uses a local MCP bridge to start the language server and query it from Codex.
