import test from "node:test";
import assert from "node:assert/strict";
import { getExpectedPoints } from "../utils/expected-points.ts";

const player = (overrides = {}) => ({
  id: 1, team: 1, element_type: 3, status: "a", chance_of_playing_this_round: null,
  chance_of_playing_next_round: null, minutes: 900, starts: 10, expected_goals: "4.0",
  expected_assists: "2.0", expected_goals_conceded: "10", saves: 0, bonus: 5,
  yellow_cards: 1, red_cards: 0, own_goals: 0, penalties_saved: 0, penalties_missed: 0,
  ...overrides,
});
const fixture = (event, overrides = {}) => ({
  id: event, event, team_h: 1, team_a: 2, team_h_difficulty: 3, team_a_difficulty: 3,
  finished: event <= 10, ...overrides,
});
const played = Array.from({ length: 10 }, (_, i) => fixture(i + 1));
const next = fixture(11);
const calculate = (p = player(), fs = [...played, next], delta = 1, recent, history) =>
  getExpectedPoints(p, 10, delta, fs, [], history, recent);
const near = (actual, expected, tolerance = 1e-10) => assert.ok(Math.abs(actual - expected) < tolerance, `${actual} != ${expected}`);

test("scores expected attack, appearance and clean sheets without double-counting minutes", () => {
  const expected = 2 + 0.4 * 5 + 0.2 * 3 + Math.exp(-1) + 0.5 - 0.1;
  near(calculate(), expected);
});

test("blank and out-of-season gameweeks return zero", () => {
  assert.equal(calculate(player(), played), 0);
  assert.equal(calculate(player(), [...played, next], -10), 0);
  assert.equal(getExpectedPoints(player(), 38, 1, [fixture(39)], []), 0);
});

test("double gameweek is the independent sum of its fixtures regardless of order", () => {
  const away = fixture(11, { id: 99, team_h: 3, team_a: 1, team_a_difficulty: 5 });
  const homeXP = calculate(player(), [...played, next]);
  const awayXP = calculate(player(), [...played, away]);
  near(calculate(player(), [...played, next, away]), homeXP + awayXP);
  near(calculate(player(), [...played, away, next]), homeXP + awayXP);
  assert.ok(homeXP > awayXP);
});

test("uses this- and next-round chances only once and handles unknown status", () => {
  const baseline = calculate();
  near(calculate(player({ status: "d", chance_of_playing_next_round: 50 })), baseline / 2);
  near(calculate(player({ status: "d" })), baseline / 2);
  assert.equal(calculate(player({ status: "i" })), 0);
  assert.equal(calculate(player({ status: "a", chance_of_playing_next_round: 0 })), 0);
  const currentFixture = fixture(10);
  const current = calculate(player(), [...played.slice(0, 9), currentFixture], 0);
  near(calculate(player({ chance_of_playing_this_round: 25 }), [...played.slice(0, 9), currentFixture], 0), current / 4);
  near(calculate(player({ status: "i" }), [...played.slice(0, 9), currentFixture], -1), calculate(player(), [...played.slice(0, 9), currentFixture], -1));
});

test("rotation and substitutes reduce minutes and appearance points", () => {
  const partTime = player({ minutes: 450, starts: 5, expected_goals: "2", expected_assists: "1", expected_goals_conceded: "5", bonus: 2.5, yellow_cards: 0.5 });
  near(calculate(partTime), calculate() / 2);
  const substitute = player({ minutes: 200, starts: 0, expected_goals: "0", expected_assists: "0", bonus: 0, yellow_cards: 0 });
  assert.ok(calculate(substitute) > 0);
  assert.ok(calculate(substitute) < calculate());
});

test("clean sheets and conceded penalties apply by position; saves apply to goalkeepers", () => {
  const quiet = { expected_goals: "0", expected_assists: "0", bonus: 0, yellow_cards: 0 };
  const defender = calculate(player({ ...quiet, element_type: 2 }));
  const forward = calculate(player({ ...quiet, element_type: 4 }));
  const keeper = calculate(player({ ...quiet, element_type: 1, saves: 30 }));
  assert.ok(defender > forward);
  assert.ok(keeper > defender);
  const hard = fixture(11, { team_h_difficulty: 5 });
  assert.ok(calculate(player({ ...quiet, element_type: 2 }), [...played, hard]) < defender);
});

test("recent completed gameweeks use minutes-weighted form and fixtures, including non-appearances", () => {
  const stats = { ...player(), minutes: 90, starts: 1, expected_goals: "1.8", expected_assists: "0", expected_goals_conceded: "1", bonus: 0, yellow_cards: 0 };
  const recent = [{ event: 10, elements: [{ id: 1, stats }] }];
  assert.ok(calculate(player(), [...played, next], 1, recent) > calculate());
  const zero = [{ event: 10, elements: [{ id: 1, stats: { ...stats, minutes: 0, starts: 0 } }] }];
  assert.equal(calculate(player(), [...played, next], 1, zero), 0);
  const future = [{ event: 11, elements: [{ id: 1, stats }] }];
  near(calculate(player(), [...played, next], 1, future), calculate());
});

test("incomplete recent data falls back to season and prior season is optional", () => {
  const missing = [{ event: 10, elements: [] }];
  near(calculate(player(), [...played, next], 1, missing), calculate());
  const history = player({ expected_goals: "8" });
  assert.ok(calculate(player(), [...played, next], 1, undefined, history) > calculate());
  near(calculate(player(), [...played, next], 1, undefined, player({ minutes: 0 })), calculate());
});

test("missing or malformed stats cannot produce NaN", () => {
  assert.equal(calculate(player({ minutes: 0 })), 0);
  const malformed = player({ expected_goals: undefined, expected_assists: "invalid", saves: undefined });
  assert.ok(Number.isFinite(calculate(malformed)));
  assert.ok(Number.isFinite(calculate(player({ element_type: 9 }))));
});

test("disciplinary events and penalties use FPL scoring", () => {
  const base = player({ element_type: 1, saves: 0 });
  const penalties = player({ ...base, yellow_cards: 10, red_cards: 10, own_goals: 10, penalties_missed: 10, penalties_saved: 10 });
  near(calculate(penalties) - calculate(base), -2.9);
});
