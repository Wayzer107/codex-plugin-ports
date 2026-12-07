# Active Context

## Current Focus
Audited all 19 Codex plugins for leftover Anthropic-specific content and fixed the findings; PR #5 merged into `main` at `4103c91`. The ports are Codex-native; the remaining risk is that hooks and LSP MCP servers have not been run inside Codex since these changes.

## Recent Changes
- Audit (2026-12-07) against the current Codex manual and upstream at the pinned commit: no Anthropic SDK calls, Claude tool names or Claude config paths affect behaviour; remaining Anthropic mentions are Apache-2.0 attribution and stay. Findings fixed below; the LSP profiles match upstream `lspServers` exactly and codex-setup and agents-md-management match the documented Codex behaviour.
- Model references on the Codex side now use current OpenAI models: Ultrapowers Dev examples use `gpt-6-luna` (`1.2.0+codex.7`); OpenAI Docs (`0.2.0`) has a refreshed model map, GPT-6.2 upgrade guide and GPT-6.2 prompting guide, and defaults to `gpt-6.2-sol` (Astra only on explicit request, at the user's cost preference).
- Hookify `0.1.1` applies Codex's `Edit`/`Write` → `apply_patch` matcher aliases and accepts `new_string`/`old_string`; Memory Bank `0.1.2` ignores `.codex/`. Both hooks' `commandWindows` now let Python read `PLUGIN_ROOT` (`python -I -c ... runpy`), so they no longer depend on PowerShell syntax.
- Verified against the Agent Plugins schemas: `${PLUGIN_ROOT}` in `mcp.json` `cwd` is allowed by the spec. Not yet runtime-tested in Codex; neither are the new Windows hook commands on Windows.
- Registered the OpenAI Developer Docs MCP server (`openaiDeveloperDocs`, `https://developers.openai.com/mcp`) in `.mcp.json` for Claude Code; verified it connects when project servers are approved. `AGENTS.md` already covers the Codex registration.
- Updated `AGENTS.md` to require committing, pushing, and merging each new plugin addition into `main`.
- Added `openai-docs@codex-plugin-ports` at `0.1.0` with the curated OpenAI Docs skill and the public Developer Docs MCP server. The package uses the bundled connection and supports HTTP proxies in the model metadata helper.
- Added `ultrapowers-dev@codex-plugin-ports` at `1.2.0+codex.2`. Scoped browser authentication to a dedicated session, limited fetched design guidelines to review criteria, and updated the installation instructions for this marketplace. Codex installed the plugin and discovered all 55 skills in an isolated profile.
- Ran the claude-md-optimizer audit: `CLAUDE.md` is 46 lines (threshold 200), no `AGENTS.md`/Copilot files, no git-crypt, nothing parses `CLAUDE.md`; no restructuring done. Optional follow-ups offered: drop hard-coded plugin counts, merge the `.mcp.json` regeneration note into the add-a-plugin checklist.
- Added `claude-ports/project-lsp/` (Claude Code port of the Codex project-lsp): skill + plugin SessionStart hook; detects languages and enables matching `*-lsp@claude-plugins-official` in the project's `.claude/settings.json`, tracking its entries in `.claude/project-lsp.json`. Listed in `.claude-plugin/marketplace.json`; 11 tests in `tests/claude-project-lsp.test.mjs`. This repo now enables `pyright-lsp` and `typescript-lsp` at project scope.
- Enable policy changed: repo hook and setup script install all LSP plugins but set them `false` at user scope; `claude-md-management` and `project-lsp` stay enabled; `project-lsp` is installed from this checkout's marketplace.
- Added `.mcp.json` with the 12 LSP bridge servers (`${CLAUDE_PROJECT_DIR:-.}/plugins/<name>-lsp/server/`) and `enableAllProjectMcpServers: true` in `.claude/settings.json`; noted in `CLAUDE.md`.
- Added `CLAUDE.md` (about 400 tokens): commands including single-test runs, architecture (generated LSP bridge, manifest styles, MCPB), hook behaviour, pointer to this memory bank.
- `.claude/hooks/session-start.sh` now, in Claude cloud sessions only, installs and enables `claude-md-management` and every `*-lsp` plugin from `claude-plugins-official` (stamp-skipped), and on every start runs `claude plugin enable` for any disabled at user or local scope (project-scope disable only warns).
- The "plugin ports" cloud environment setup script installs the same plugins on fresh containers and sets `enableAllProjectMcpServers: true` in user settings, so the `.mcp.json` servers are approved (stored on the environment, not in git).
- `scripts/build-mcpb.mjs` and 12 committed bundles in `dist/mcpb/`.
- `.claude/settings.json` enables `claude-md-management@claude-plugins-official`.

## Next Steps
- In a logged-in Codex session, re-trust and exercise the Hookify and Memory Bank hooks, and start one LSP MCP server to confirm `${PLUGIN_ROOT}` in `mcp.json` `cwd` works at runtime.
- Test the new `commandWindows` hook commands on Windows.
- Re-verify the OpenAI Docs bundled references (`references/latest-model.md` was last verified 2026-12-07) when OpenAI ships new models.
- The setup script sets `enableAllProjectMcpServers`. Optional follow-ups include trimming `.mcp.json` to used languages, documenting Codex trust steps, and adding a staleness check for `dist/mcpb/`.

## Active Decisions & Considerations
- project-lsp's hook auto-writes committed `.claude/settings.json` in any Git repo (agreed); it writes at the Git root, which is unverified when Claude Code is started in a subdirectory.
- `claude-`-prefixed plugins stay out of our Claude marketplace (reserved names).
- `dist/` is tracked on purpose (user request).
- Hook and setup script duplicate the plugin logic; change both together.
- Hookify and Memory Bank keep the legacy `.codex-plugin/plugin.json` manifest: the manual still supports it, Hookify's README says it is needed for Codex CLI to load the hooks, and a conversion could not be tested here.
- OpenAI Docs keeps this port's SKILL.md workflow; its references were rebuilt from the live docs, using OpenAI's newer copy of the skill in `openai/codex` (`codex-rs/skills/src/assets/samples/openai-docs`) as the model, because `openai/skills` is equally stale.

## Important Patterns & Preferences
Copies in `claude-plugins/` stay unmodified. Commits end with the Co-Authored-By and Claude-Session lines. User prefers a formal tone and Dutch context for general advice.
- Model choice on the Codex side: default to `gpt-6.2-sol`; avoid `gpt-6.2-astra` (too expensive) unless explicitly requested; use `gpt-6-luna` for low-cost examples.
- Fix findings test-first where a test suite exists (`tests/hookify_test.py`, `tests/memory_bank_test.py`).

## Learnings & Insights
- The memory-bank Stop hook compares file mtimes; after a fresh clone every file shares the checkout time, so it flags `src/` and `scripts/` files that did not change (check `git status`/`git log` before assuming work happened).
- A project-scope `enabledPlugins: true` overrides a user-scope `false` (verified with `claude plugin list`).
- `claude plugin marketplace add owner/repo#branch` pins a branch; the repo hook uses `marketplace add "$PWD"` instead.
- Claude LSP plugins live in marketplace entries (`lspServers`).
- A fresh Claude CLI knows only `anthropic-plugin-directory`; `claude plugin marketplace add` is needed for `claude-plugins-official`.
- `claude plugin enable` exits 1 on an already-enabled plugin; `disable` without `--scope` may write to the committed project settings.
- The cloud container sets `CLAUDE_CODE_REMOTE=true` in its own environment, so the Codex path must be gated on `SESSION_HOOK_FORCE` explicitly.
- `enableAllProjectMcpServers` is honoured from project settings only once the project is trusted (user settings work regardless); no environment-variable equivalent found in the CLI.
- Codex needs project trust and hook trust before running project hooks.
- The Codex manual is at `https://developers.openai.com/codex/codex-manual.md` (follow the 308 redirect with `curl -L`; about 3.7 MB). Its hooks and plugin-packaging sections are the reference for porting.
- Codex hook input always reports file edits as `tool_name: "apply_patch"` (`tool_input.command` holds the patch); `Edit` and `Write` are accepted only as matcher aliases. Shell calls report `Bash`. Codex also sets `CLAUDE_PLUGIN_ROOT` for compatibility, but ports should use `PLUGIN_ROOT`.
- The Agent Plugins MCP schema (`agent-plugins.org/schemas/1.0.0/mcp.schema.json`) allows `cwd` as `./…`, `${PLUGIN_ROOT}…` or `${PLUGIN_DATA}…`.
- OpenAI model pages are readable as Markdown by appending `.md` (e.g. `/api/docs/models/gpt-6-luna.md`). As of 2026-12-07: `gpt-4.1-mini` and `gpt-5-mini` are deprecated; `gpt-6.2-sol` rejects `reasoning.effort: none`; GPT-6.2 appends top-level `instructions` after `input` (affects caching).
- `python -c` run in a project directory imports modules from that directory (a planted `json.py` shadows the stdlib); hook commands of that form need `-I`. Running a script by path is safe because only the script's folder joins `sys.path`.
- The public OpenAI Docs MCP endpoint answers JSON-RPC over plain `curl` (`Accept: application/json, text/event-stream`), useful when the tools are not loaded in a session.
