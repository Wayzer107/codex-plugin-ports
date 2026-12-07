# Latest model guide

This file is a curated fallback, last verified against developers.openai.com on 2026-12-07. Fetch `https://developers.openai.com/api/docs/guides/latest-model.md` and the relevant model page before repeating a recommendation, and disclose when you rely on this file instead.

## Default policy for this package

Recommend `gpt-6.2-sol` as the default text and reasoning model, including when current OpenAI guidance names GPT-6.2 Astra as its flagship. Name `gpt-6.2-astra` only when the user asks for it or explicitly asks for the most capable model regardless of cost, and state that it costs more than Sol.

## Current model map

| Model ID | Use for |
| --- | --- |
| `gpt-6.2-sol` | Default for new apps: everyday coding, agents, and tool-heavy workflows |
| `gpt-6.1-terra` | Lower-latency, lower-cost work: visual reasoning, computer use, and writing |
| `gpt-6-luna` | Cheapest current text model for focused, high-volume tasks, routing, and classification |
| `gpt-6-luna` with `reasoning.effort: none` | Explicit no-reasoning text path (GPT-6.2 Sol rejects `none`) |
| `gpt-6.2-astra` | Most capable and most expensive; only on explicit request (see policy above) |
| `gpt-6.1-sol` | Previous Sol release; keep for existing GPT-6.1 integrations |
| `gpt-image-2.6-sunburst` | Image generation and editing for detailed visual work |
| `gpt-image-2.6-flare` | Image generation and editing for fast iteration |
| `gpt-transcribe` | Speech-to-text for files and Realtime input |
| `gpt-realtime-2.1` | Realtime voice sessions with reasoning and tool use |
| `gpt-realtime-2.1-mini` | Cheaper realtime sessions; also the migration target for text-to-speech |
| `gpt-audio-1.5` | Chat Completions audio input and output |
| `omni-moderation-latest` | Text and image moderation |
| `text-embedding-3-large` | Higher-quality retrieval embeddings; default in this skill because no best-specific row exists |
| `text-embedding-3-small` | Lower-cost embeddings |

## Retired or deprecated entries

- `gpt-4.1-mini`, `gpt-5-mini`, `gpt-5.4-nano`, `gpt-5.3-codex`, `gpt-image-2`, `gpt-4o-mini-transcribe`: deprecated. Use the rows above.
- `gpt-4.1-nano`: shut down.
- `tts-1`, `tts-1-hd`, `gpt-4o-mini-tts`: deprecated and shutting down on 2027-01-06. Migrate to `gpt-realtime-2.1-mini` through the Realtime API; it is not a `/v1/audio/speech` model, so this is a workflow change.
- `sora-2`, `sora-2-pro`: shut down with the Videos API on 2026-09-24. OpenAI lists no one-to-one replacement.

## Maintenance notes

- This file will drift unless it is periodically re-verified against current OpenAI docs.
- If this file conflicts with current docs, the docs win, except for the Sol-over-Astra default, which is a deliberate choice of this package.
