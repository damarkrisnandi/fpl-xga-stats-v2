import test from "node:test";
import assert from "node:assert/strict";
import { chartPlayer, filterChartPlayers, generateDistribution, METRICS } from "../utils/data-viz.ts";

const player = (id, position, points, minutes = 90) => ({
  id, web_name: `Player ${id}`, element_type: position, points_per_game: points, minutes,
  event_points: -1, total_points: 60, now_cost: 75, selected_by_percent: "12.5",
  goals_scored: 5, assists: 3, expected_goals: "4.5", expected_assists: "2.0",
  expected_goals_per_90: 0.3, expected_assists_per_90: 0.2, expected_goal_involvements_per_90: 0.5,
  expected_goals_conceded_per_90: 1.2, clean_sheets: 4, saves_per_90: 2, bonus: 6, defensive_contribution: 30,
});

test("maps FPL statistics to numeric chart values without losing negative points", () => {
  const p = chartPlayer(player(1, 3, "4.2"), 4.5, 12.7);
  assert.equal(p.points_per_game, 4.2);
  assert.equal(p.event_points, -1);
  assert.equal(p.price, 7.5);
  assert.equal(p.points_per_million, 8);
  assert.equal(p.expected_goals, 4.5);
  assert.equal(p.xp, 4.5);
  assert.equal(p.xp3, 12.7);
  assert.equal(p.defensive_contribution, 30);
  assert.deepEqual(Object.keys(p).filter(key => !["id", "web_name", "element_type"].includes(key)).sort(), METRICS.map(metric => metric.key).sort());
});

test("leaves missing, invalid, and zero-cost metrics unavailable", () => {
  const p = chartPlayer({ ...player(1, 2, "bad"), now_cost: 0, selected_by_percent: null, expected_goals: undefined }, NaN, null);
  assert.equal(p.points_per_game, null);
  assert.equal(p.points_per_million, null);
  assert.equal(p.selected_by_percent, null);
  assert.equal(p.expected_goals, null);
  assert.equal(p.xp, null);
  assert.equal(p.xp3, null);
});

test("distribution bins are non-overlapping and include negative, boundary and 10+ values", () => {
  const elements = [-1, 0, 2, 4, 6, 8, 10, 11].map((points, index) => player(index + 1, 3, String(points)));
  elements.push(player(20, 3, "not a number"), player(21, 3, "12", 0), player(22, 1, "2"));
  const result = generateDistribution(elements);
  assert.deepEqual(result.map(bin => bin.x), ["<0", "0–<2", "2–<4", "4–<6", "6–<8", "8–<10", "≥10"]);
  assert.deepEqual(result.map(bin => bin.mid_points), [12.5, 12.5, 12.5, 12.5, 12.5, 12.5, 25]);
  assert.equal(result.reduce((sum, bin) => sum + bin.mid_points, 0), 100);
  assert.equal(result[2].gkp_points, 100);
  assert.equal(result[2].def_points, 0);
});

test("chart filters honor minutes, position, missing data and per-90 eligibility", () => {
  const players = [
    chartPlayer(player(1, 3, "4", 90), 3, null),
    chartPlayer(player(2, 2, "3", 30), 2, null),
    chartPlayer(player(3, 3, "2", 0), 1, null),
    chartPlayer(player(4, 5, "2", 90), 1, null),
    chartPlayer(player(5, 3, "bad", 90), 1, null),
  ];
  assert.deepEqual(filterChartPlayers(players, "points_per_game", "xp", 90, 0).map(p => p.id), [1]);
  assert.deepEqual(filterChartPlayers(players, "expected_goals_per_90", "xp", 0, 3).map(p => p.id), [1, 5]);
  assert.deepEqual(filterChartPlayers(players, "xp3", "xp", 0, 0), []);
  assert.deepEqual(filterChartPlayers(players, "points_per_game", "xp", 0, 2).map(p => p.id), [2]);
});

test("empty positions and missing points stay at zero", () => {
  const result = generateDistribution([player(1, 4, ""), player(2, 4, "2", 0)]);
  assert.ok(result.every(bin => bin.fwd_points === 0));
});
