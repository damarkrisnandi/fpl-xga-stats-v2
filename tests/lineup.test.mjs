import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { orderLineup } from "../utils/lineup.ts";

// The application resolves extensionless TypeScript imports through Next.js.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (["./expected-points", "./lineup"].includes(specifier)) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
});
const { optimizationProcess } = await import("../utils/index.ts");

const pick = (element, element_type, multiplier, xp) => ({
  element, element_type, multiplier, xp, position: 0, is_captain: false, is_vice_captain: false,
});

test("orders formation, bench goalkeeper, and outfield bench priorities without mutating input", () => {
  const input = [pick(5, 3, 0, 3), pick(2, 4, 1, 4), pick(4, 1, 0, 20), pick(3, 2, 1, 5), pick(1, 1, 1, 2), pick(6, 2, 0, 4)];
  const result = orderLineup(input);
  assert.deepEqual(result.map(p => p.element), [1, 3, 2, 4, 6, 5]);
  assert.deepEqual(result.map(p => p.position), [1, 2, 3, 4, 5, 6]);
  assert.equal(result.find(p => p.is_captain).element, 3);
  assert.equal(result.find(p => p.is_vice_captain).element, 2);
  assert.equal(result[1].multiplier, 2);
  assert.equal(result[3].multiplier, 0);
  assert.equal(input[0].position, 0);
  assert.deepEqual(orderLineup([]), []);
});

function sampleData() {
  let id = 0;
  const elements = [3, 6, 7, 4].flatMap((count, index) => Array.from({ length: count }, () => {
    id++;
    return {
      id, code: id, team: Math.ceil(id / 4), team_code: Math.ceil(id / 4), web_name: `Player ${id}`, element_type: index + 1,
      now_cost: 50, status: "a", chance_of_playing_this_round: null, chance_of_playing_next_round: null,
      minutes: 900, starts: 10, expected_goals: String(id / 10), expected_assists: "1",
      expected_goals_conceded: "10", saves: 0, bonus: 0, yellow_cards: 0, red_cards: 0,
      own_goals: 0, penalties_saved: 0, penalties_missed: 0,
    };
  }));
  const fixtures = [...new Set(elements.map(player => player.team))].flatMap(team => [
    ...Array.from({ length: 10 }, (_, index) => ({ event: index + 1, team_h: team, team_a: 999, finished: true, team_h_difficulty: 3 })),
    { event: 11, team_h: team, team_a: 999, finished: false, team_h_difficulty: 3 },
  ]);
  return { bootstrap: { elements, teams: [], events: [{ id: 10, is_current: true }] }, bootstrapHistory: { elements: [] }, fixtures, deltaEvent: 1 };
}

function assertValidDraft(result) {
  assert.equal(result.length, 15);
  assert.deepEqual(result.map(player => player.position), Array.from({ length: 15 }, (_, i) => i + 1));
  const starters = result.slice(0, 11);
  const bench = result.slice(11);
  const count = position => starters.filter(player => player.element_type === position).length;
  assert.equal(new Set(result.map(player => player.element)).size, 15);
  assert.equal(count(1), 1);
  assert.ok(count(2) >= 3 && count(2) <= 5);
  assert.ok(count(3) >= 2 && count(3) <= 5);
  assert.ok(count(4) >= 1 && count(4) <= 3);
  assert.deepEqual(starters.map(player => player.element_type), starters.map(player => player.element_type).toSorted((a, b) => a - b));
  assert.equal(bench.length, 4);
  assert.equal(bench[0].element_type, 1);
  assert.ok(bench.every(player => player.multiplier === 0));
  assert.ok(starters.every(player => player.multiplier >= 1));
  assert.equal(starters.filter(player => player.is_captain && player.multiplier === 2).length, 1);
  assert.equal(starters.filter(player => player.is_vice_captain).length, 1);
  assert.ok(bench.every(player => !player.is_captain && !player.is_vice_captain));
}

test("wildcard solver returns a valid ordered starting eleven and four substitutes", () => {
  const data = sampleData();
  const original = data.bootstrap.elements.map(element => element.id);
  const draft = optimizationProcess(data);
  assertValidDraft(draft);
  assert.deepEqual(data.bootstrap.elements.map(element => element.id), original);
  assert.deepEqual([1, 2, 3, 4].map(position => draft.filter(player => player.element_type === position).length), [2, 5, 5, 3]);
  assert.ok(draft.reduce((total, player) => total + data.bootstrap.elements.find(element => element.id === player.element).now_cost, 0) <= 1000);
  for (const team of new Set(data.bootstrap.elements.map(element => element.team))) {
    assert.ok(draft.filter(player => data.bootstrap.elements.find(element => element.id === player.element).team === team).length <= 3);
  }
});

test("optimizes an existing squad irrespective of incoming order", () => {
  const data = sampleData();
  const draft = optimizationProcess(data);
  const result = optimizationProcess({ ...data, picksData: { picks: [...draft].reverse() } });
  assertValidDraft(result);
  assert.deepEqual(result.map(player => player.element), draft.map(player => player.element));
});

test("rejects incomplete or duplicate squads rather than returning an invalid lineup", () => {
  const data = sampleData();
  const saved = console.error;
  console.error = () => {};
  try {
    assert.deepEqual(optimizationProcess({ ...data, picksData: { picks: [] } }), []);
    assert.deepEqual(optimizationProcess({ ...data, picksData: { picks: Array(15).fill(pick(1, 1, 1, 1)) } }), []);
  } finally {
    console.error = saved;
  }
});
