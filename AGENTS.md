# Repository instructions

## OpenAI developer documentation

For tasks involving OpenAI APIs, SDKs, or Codex plugin development, use the official OpenAI Developer Docs MCP server to verify current guidance. Reuse an existing connection, including the one supplied by the OpenAI Docs plugin. If the tools are missing, check `codex mcp list` for an existing registration at `https://developers.openai.com/mcp`. Register the endpoint only when it is absent:

```sh
codex mcp add openaiDeveloperDocs --url https://developers.openai.com/mcp
```

Verify the registration with `codex mcp get openaiDeveloperDocs`. If this session cannot load newly registered tools, use the official developer documentation directly for the current task. The registration is available to new Codex sessions.

## Publishing completed changes

For code and documentation changes in this repository, run the relevant checks, commit the completed task changes, merge them into the default branch (`main`), and push `main` to the canonical GitHub repository (`Wayzer107/codex-plugin-ports`) before finishing. This is the default workflow for Codex Cloud tasks. Follow any task-specific instruction to keep changes local or target another branch.

Fetch the current remote branch before merging. Keep unrelated workspace edits out of the commit, use a regular push, and verify that the remote branch contains the completed changes. If checks or branch protections block publication, report the blocker.

## Adding a plugin

Whenever you add a new plugin, update its marketplace catalog and verify that Codex or Claude Code can discover it, as applicable. Publish the plugin and catalog changes together.
