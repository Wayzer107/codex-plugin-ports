# Fortune’s Weave Map

Search the bundled Fire Emblem: Fortune’s Weave map for item sources, exchange costs, shop stock, hidden locations, and travel routes. Both clients use the same skill and the same 27 December 2026 snapshot of Yu Phas’s Temple, an unofficial fan map. Lookups run offline. Route calculations and filtered queries use Node.js on the agent’s execution host and require no npm dependencies.

The router checks reveal points in travel order. If a shortcut depends on your save, the skill asks one question about up to two places and gives the route available without those unlocks when possible. You can also mention places you have visited, places already visible, or places to avoid.

The default estimate assumes you pass through intermediate dungeons. When exploring would delay you, the skill also shows the timing if each exploration ends that turn. Ask it to plan for exploration to recalculate the route, nearby places and item rankings with those stops. The map does not establish whether entering a dungeon forces exploration.

## Codex

After adding or refreshing the `codex-plugin-ports` marketplace, run:

```sh
codex plugin add fortunes-weave-map@codex-plugin-ports
```

In a new conversation, use `$fortunes-weave-map:search-weave-map` or ask a map question.

## Claude Code

After adding or refreshing the same marketplace, run:

```text
/plugin install fortunes-weave-map@codex-plugin-ports
```

Use `/reload-plugins` or start a new session, then invoke `/fortunes-weave-map:search-weave-map` or ask a map question.

Try “Where can I get Zamir near Mintaka Rockway on Leda’s path if Purification Shrine is hidden?”
