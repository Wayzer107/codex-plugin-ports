# Ultrapowers Dev for Codex

A skills-only Codex plugin with 55 reusable software-development skills for language practices, framework patterns, architecture, testing, security, and agent workflows. It is the Codex package of [Ultrapowers Dev](https://github.com/ennio-datatide/ultrapowers-dev), a companion to [Ultrapowers](https://github.com/ennio-datatide/ultrapowers).

## What's included

- 55 skills under skills/.
- The original MIT license and supplied Ultrapowers Dev icons.
- A root Agent Plugins 1.0 plugin.json manifest for Codex and other portable plugin hosts.
- A Codex-focused rewrite of skills/plugin-development/SKILL.md.
- Codex-compatible skill IDs in frontmatter, matching each skill's folder name.

The marketplace revision uses a dedicated browser session for authenticated automation and treats fetched web design guidelines as review reference material.

This is a skills-only package. It does not include an MCP server, hooks, or executable code.

## Run the OpenAI examples

The agent-workflow examples use the [OpenAI Python SDK](https://github.com/openai/openai-python) and the [Responses API](https://developers.openai.com/api/docs/guides/migrate-to-responses). To run them separately, install the SDK in your Python environment with `python -m pip install openai` and configure `OPENAI_API_KEY`. All examples use [`gpt-6-luna`](https://developers.openai.com/api/docs/models/gpt-6-luna), OpenAI's most efficient current model. Simple worker calls set `reasoning={"effort": "none"}`, the agent loop uses `low`, and planning or judging steps keep the default `medium`. If you substitute another model, use one with support for [function calling](https://developers.openai.com/api/docs/guides/function-calling) or [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs) as required by the example. Installing and reading the Codex skills requires neither the Python SDK nor a separate API key.

## Install in Codex

Register the marketplace and install the plugin.

~~~sh
codex plugin marketplace add Wayzer107/codex-plugin-ports
codex plugin add ultrapowers-dev@codex-plugin-ports
~~~

For a local checkout, pass its absolute path to `codex plugin marketplace add`. If you already registered the GitHub marketplace, run `codex plugin marketplace upgrade codex-plugin-ports` before installing the updated package.

Start a new Codex conversation and use `$` to select a skill from Ultrapowers Dev. For example, choose `$ultrapowers-dev:api-design` to review an API contract.

## Upstream and attribution

- Upstream source: [Ultrapowers Dev v1.2.0](https://github.com/ennio-datatide/ultrapowers-dev/tree/11b7abc233259fa7600faef096eaa11fa95327de)
- Upstream documentation: [datatide.io/ultrapowers](https://datatide.io/ultrapowers)
- Publisher: Ennio Maldonado / DataTide
- Licenses: [Datatide MIT](LICENSE), [Frontend Design Apache-2.0](skills/frontend-design/LICENSE.txt), and [Vercel Web Interface Guidelines MIT](skills/web-design-guidelines/LICENSE.txt).

The Codex package version is `1.2.0+codex.7`. The version keeps the upstream release number and marks this Codex packaging revision.
