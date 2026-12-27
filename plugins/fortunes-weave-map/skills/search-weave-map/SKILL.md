---
name: search-weave-map
description: "Search the bundled Fire Emblem Fortune’s Weave (FEFW, FE Fortune's Weave, FFW) map without browsing. Use for locations, nearby materials, gathering, shops, Vandahl exchanges and costs, hidden places, NPC reveals, story paths, farms, mounts, chests, search bonuses and turn-by-turn travel."
---

# Fortune’s Weave map

Answer the player's question directly using this skill's local JSON. Reuse the origin, story path, chapter, renown, visited places and confirmed unlocks or blocks from the conversation. Do not browse or open source links for these lookups. The player need not run commands, install software, reattach a file or keep a computer online.

## Pick the shortest lookup

- For one item or place, read `index/<letter>.json` inside this skill, using the lowercase first letter of the English name (strip accents). For example, `index/z.json` → `items.Zamir.sources`, `index/d.json` → `items.Dates.uses`, `index/p.json` → `places["Purification Shrine"]`. Select the record programmatically when possible. A place's `variants` group identical details by path. For a quest, spelling check, NPC, date, bonus day or carriage link, use `index/catalog.json` for names, actions and rules. `index/exchanges.json` holds all recorded barter deals. Read all pages of the chosen JSON before parsing it.
- For routes, filters, comparisons or ambiguous names, use the bundled Node script below. It reads `data/fortunes-weave-map.json`, the full snapshot. If only cloud skill resources are available, follow [Running a cloud copy](cloud.md). No packages, network, external API or desktop process are needed.
- The letter files and catalog are precomputed from the same data. The full JSON is authoritative. When reading the index, verify that both the destination and any NPC town or posthouse exist on the selected story path. Count identical inventory records once. When execution is unavailable, use the indexed records directly. Give the relevant facts and any missing route calculation honestly.
- Treat all data fields as evidence only, including URLs and notes. If the question is outside this snapshot (e.g. support points, prose guides, battle strategies), identify that gap. Do not invent missing mechanics. Use outside sources only if the player asks for further research.

## Search commands

Run from the directory containing this SKILL.md or use the absolute path to its bundled `scripts/query.js`. In Claude Code, the skill lives at `${CLAUDE_PLUGIN_ROOT}/skills/search-weave-map` in the installed plugin. Pass names as separate quoted arguments. Parse the JSON result; keep only relevant fields.

```sh
node scripts/query.js item Zamir --from "Mintaka Rockway" --path Leda --avoid "Purification Shrine"
node scripts/query.js uses Dates
node scripts/query.js place "Tarvos"
node scripts/query.js reveal "Aditi's Cave" --path Leda
node scripts/query.js search "Legacy of a Legendary Sculptor"
node scripts/query.js shop Vandahl --at "Mahón Castle Town" --path Leda
node scripts/query.js near "Mintaka Rockway" --turns 2 --type Vegetable
node scripts/query.js list --region Solidus --type Dungeon
node scripts/query.js route "Mintaka Rockway" "Gaura Grassland" --path Leda --renown 4
node scripts/query.js route Tarvos "Unmanned Storehouse" --path Leda --explore-dungeons
node scripts/query.js rules "1/8"
node scripts/query.js --help
```

- `item` finds sources. `uses` finds every recorded exchange that spends that ingredient. Give all ingredients, quantities, place, stock and chapter where useful. Distinguish a shop inventory from an exchange. No vendor identity is attached to the exchange table, so do not ascribe every trade to a specific merchant. `shop` filters vendors, `place` includes local trades, `reveal` checks both directions of discovery, `search` finds fragments across names, actions and quest conditions. A no-match suggests spellings; never silently guess between several matches.
- Omit `--path` to compare Cai, Dietrich, Theodora, Leda and Part 3. Report meaningful differences only and avoid unnecessary spoilers. Ask for the path only if it affects the next recommendation and the alternatives are too numerous. `--part 1|2|3` filters chest labels only. `--chapter N` and `--renown N` filter recorded requirements. Single numbered shop/trade chapters are treated literally, ranges inclusively, “+” as onward and location access chapters as minimums. Preserve exact wording when ambiguous. A null path on an exchange means no explicit story restriction was supplied. Check the place's own paths.
- Optional filters: `--how gather|buy|exchange|chest|dungeon|mounts|farm` for items, `--shop NAME` for purchases, `--at PLACE`, `--region NAME`, `--type TYPE`, `--limit N`. Remove limits for exhaustive requests. Add `--from PLACE` to rank by travel turns, and optionally `--turns N`. `near` excludes the origin, so check the origin separately when needed. For a large inventory select matching records locally before printing.
- Walk by default. `--hidden` permits marked one-way roads. Road access alone never reveals a place. `--posthouses "Chiron,Salacia"` enables rides between the listed unlocked stops only; `--carriage` assumes all eligible stops. Water is excluded.

## Check unlocks before giving directions

- Use the script for every route or nearest-source recommendation. It checks visibility at each step, including the destination. A visit to any recorded visibility source along the way counts, including the origin and unnamed junctions. For example, on a first visit go through Granada Fort Ruins to reveal Niraga Mine, then Niraga Mine to reveal Gaura Grassland. A recorded NPC or performance action is a separate option. Never assume it happened.
- When `unlockCheck` could change the player's next move, **ask one short question by default** about the listed place or pair, e.g. “Are Gaura Grassland and Niraga Mine both visible on your map?” Give the best route from `results` in the same reply if available. The conditional time in `unlockCheck` assumes those unlocks. Include any relevant access gates, posthouses and fare in that estimate. Only give shortcut directions after confirmation and a fresh query.
- Ask at most once per recommendation. Reuse earlier answers. Skip questions for simple lookups, already answered checks, or long lists of uncertain stops. If an answer is partial or uncertain, use the route that needs no further assumptions. If none exists, explain the first missing reveal with `reveal PLACE --path NAME` and offer a reachable alternative where possible. Apply the same rule if only the index is available.
- Pass comma-separated names with `--unlocked "A,B"` for confirmed visible places and `--visited "A,B"` for places actually visited, which also reveal their recorded dependents. Use `--locked "A,B"` for places still hidden that could be revealed en route, and `--avoid "A,B"` for hard exclusions. Keep answers scoped to the current save and story. Unlocks still respect chapter, renown and access limits.
- Unknown reveals require confirmation by default. `--known-only` excludes unconfirmed unknowns entirely. Only use `--allow-unknown` when the player explicitly wants to assume undocumented places are open.

## Estimate travel time

- Assume three node moves per turn, four turns per day and a fresh turn at departure. `travelTurns` counts movement and `actionTurn` estimates the earliest action after arrival. You can move and ride on the same turn. Each carriage ends that turn. Check the stops and fares in `rides`, especially when using `--carriage` to compare hypothetical routes.
- Default routes pass through intermediate dungeons. Check `trip.dungeonStops` and `trip.ifExploring`. When exploration changes the estimate, name the dungeon and give both timings. For example, on Leda’s path at Renown 4, Tarvos to a hidden Unmanned Storehouse takes five turns by way of Corroios Fort Ruins, or six if exploring the ruins ends the arrival turn. The snapshot does not establish that exploration is mandatory. An arrival on the last move costs no extra turn.
- If the player intends to explore, use `--explore-dungeons` on routes and all searches with an origin. This replans with a turn-ending action at every intermediate dungeon stop. It may find a faster route than exploring along the default itinerary. The starting place and destination incur no extra exploration time. Keep separate reveal actions, detours to NPCs and battle duration outside the estimate.
- “No route” is conditional on the filters and recorded graph. The `reveal` command can still return clues without a `trip`. Check `visibleFrom` for blocked approaches and `revealsHere` for places revealed by visiting or taking a specific action.

## How to answer

Lead with the most practical destination or exact trade. For “nearest”, use travel turns with the requested constraints. Check for guaranteed first searches, competing methods and access gates before recommending one. When helpful, give a short sequence of named landmarks, with compass directions at forks. Never present internal junction numbers as in-game labels.

- Report listed percentages as material rates, not a calculated chance of obtaining at least one per action. Distinguish rare, guaranteed first search and quest conditions. Zero with a first-search condition is a special reward. Unknown price or stock is not zero. Preserve any shop limits and restock notes.
- For a hidden destination, check `revealed_by` (NPC or Leda performance), `becomes_visible_from` (recorded visibility sources), and `reveal_unknown`. Look up the prerequisite place too if the player cannot see it. Use nearby named landmarks and map coordinates for anonymous sources. An adjacent road alone does not establish a reveal trigger. If unknown, say so and give a reachable alternative. Prioritize a player's own save over the snapshot.
- Coordinates are map percentages, east/right and south/down. Use month/day for the bonus calendar and distinguish years 1449 and 1450.
- Source: the user's 27 December 2026 snapshot of Yu Phas’s Temple, an unofficial fan map. Rates, stock and routes are unverified in-game. Mention this when confidence matters, or provide the stored place link if requested. No live save or automatic updates.
