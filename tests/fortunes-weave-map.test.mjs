import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { consult } from "../plugins/fortunes-weave-map/skills/search-weave-map/scripts/query.js";

const snapshot = new URL("../plugins/fortunes-weave-map/skills/search-weave-map/data/fortunes-weave-map.json", import.meta.url);
const map = JSON.parse(readFileSync(snapshot, "utf8"));
const query = (...args) => consult(map, [...args, "--path", "Leda"]);
const lake = "Garamantes Lake";
const mine = "Niraga Mine";
const grassland = "Gaura Grassland";

function stops(result) {
  return result.results[0].trip.turns.flatMap(([, ...steps]) =>
    steps.map(step => step.split(" → ")[1]));
}

test("a shortcut through Gaura cannot reveal Niraga in reverse", () => {
  const route = query("route", lake, mine);
  assert.deepEqual(route.unlockCheck.places, [grassland, mine]);
  assert.equal(route.unlockCheck.travelTurns, 5);
  assert.equal(route.results[0].trip.travelTurns, 6);
  assert.ok(stops(route).includes("Granada Fort Ruins"));
  assert.ok(!stops(route).includes(grassland));

  const firstVisit = query("route", lake, grassland, "--locked", grassland, "--renown", "4");
  assert.equal(firstVisit.unlockCheck, undefined);
  assert.deepEqual(stops(firstVisit).slice(-4), ["Granada Fort Ruins", "junction #276", mine, grassland]);
  assert.equal(firstVisit.results[0].trip.travelTurns, 7);
});

test("visible and visited places have different effects, and exclusions still win", () => {
  const visible = query("route", lake, mine, "--unlocked", mine);
  assert.deepEqual(visible.unlockCheck.places, [grassland]);
  const visited = query("route", lake, mine, "--visited", mine);
  assert.ok(stops(visited).includes(grassland));
  assert.equal(visited.unlockCheck, undefined);
  const both = query("route", lake, mine, "--unlocked", [grassland, mine].join(","));
  assert.deepEqual(stops(both), stops(visited));
  const avoided = query("route", lake, mine, "--visited", mine, "--avoid", grassland);
  assert.ok(!stops(avoided).includes(grassland));
  assert.equal(avoided.unlockCheck, undefined);
});

test("only a competitive shortcut triggers a check for ranked and nearby searches", () => {
  const items = query("item", "Zamir", "--from", lake, "--avoid", "Purification Shrine");
  assert.deepEqual(items.unlockCheck.places, [grassland]);
  assert.equal(items.results[0].place, grassland);
  assert.equal(items.results[0].trip.travelTurns, 7);
  const nearby = query("near", lake, "--turns", "4", "--at", grassland);
  assert.equal(nearby.count, 0);
  assert.deepEqual(nearby.unlockCheck.places, [grassland]);
  assert.equal(query("near", lake, "--turns", "4").unlockCheck, undefined);
  assert.equal(query("item", "Zamir").unlockCheck, undefined);
});

test("recorded sources work from the origin or earlier in a route", () => {
  for (const [source, destination] of [
    ["Sunset Fortress", "Staying Stone"],
    ["Valhalla Mine", "Lake Brontes"],
    ["Corroios Fort Ruins", "Unmanned Storehouse"],
  ]) {
    const direct = query("route", source, destination);
    assert.equal(direct.count, 1);
    assert.equal(direct.unlockCheck, undefined);
  }
  assert.ok(stops(query("route", "Moonwatch Pass", "Lake Brontes")).includes("Valhalla Mine"));
  const store = query("route", "Gorbea Stronghold Ruins", "Unmanned Storehouse");
  assert.ok(stops(store).includes("Corroios Fort Ruins"));
  assert.equal(query("route", "Farewell Stone", "Staying Stone", "--avoid", "Sunset Fortress").count, 0);
});

test("undocumented reveals require confirmation and respect a negative answer", () => {
  const shrine = "Purification Shrine";
  const request = query("route", lake, shrine);
  assert.equal(request.count, 0);
  assert.deepEqual(request.unlockCheck.places, [shrine]);
  assert.equal(query("route", lake, shrine, "--unlocked", shrine).count, 1);
  assert.equal(query("route", lake, shrine, "--known-only").unlockCheck, undefined);
  const locked = query("route", lake, shrine, "--locked", shrine, "--allow-unknown");
  assert.equal(locked.count, 0);
  assert.equal(locked.unlockCheck, undefined);
});

test("returning to a fork after visiting a reveal point preserves the unlock", () => {
  // A three-step loop returns to the same fork in the same movement phase.
  const nodes = ["Start", null, null, null, "End"].map((name, id) => ({ id, name, x: id, y: 0 }));
  const places = {};
  for (const { id, name } of nodes.filter(node => node.name)) {
    places[name] = {
      node: id, paths: { Leda: { types: [] } }, revealed_by: [],
      becomes_visible_from: name === "End" ? [{ node: 3 }] : [],
    };
  }
  const roads = [[0, 1], [1, 2], [2, 3], [3, 1], [1, 4]].map(([a, b]) =>
    ({ a, b, direction: "a_to_b", kind: "road" }));
  const fixture = { ...map, nodes, places, roads, items: {} };
  const result = consult(fixture, ["route", "Start", "End", "--path", "Leda"]);
  assert.deepEqual(stops(result), ["junction #1", "junction #2", "junction #3", "junction #1", "End"]);
});

test("confirm an unknown intermediate unlock before taking a shortcut", () => {
  const request = ["route", "Pale Raven's Perch", "Kunlun", "--path", "Part 3", "--unlocked"];
  const uncertain = consult(map, [...request, "Kunlun"]);
  assert.deepEqual(uncertain.unlockCheck.places, ["Northern Passage"]);
  assert.ok(!stops(uncertain).includes("Northern Passage"));
  const confirmed = consult(map, [...request, "Kunlun,Northern Passage"]);
  assert.equal(confirmed.unlockCheck, undefined);
  assert.ok(stops(confirmed).includes("Northern Passage"));
  assert.equal(confirmed.results[0].trip.travelTurns, uncertain.unlockCheck.travelTurns);
});
