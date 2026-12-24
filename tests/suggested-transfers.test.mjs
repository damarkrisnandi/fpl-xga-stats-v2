import test from "node:test";
import assert from "node:assert/strict";
import { sellingPrice, suggestTransfers } from "../utils/suggested-transfers.ts";

const player = (id, team, position = 3, cost = 50, overrides = {}) => ({
  id, team, element_type: position, now_cost: cost, cost_change_start: 0,
  status: "a", removed: false, chance_of_playing_next_round: null, ...overrides,
});
const pick = (element, extra = {}) => ({ element, ...extra });
const roster = Array.from({ length: 15 }, (_, i) => player(i + 1, Math.floor(i / 3) + 1));
const picks = roster.map(p => pick(p.id));
const scores = new Map(roster.map(p => [p.id, 5]));
const calculate = (overrides = {}) => suggestTransfers({ players: roster, picks, bank: 10, scores, transfers: [], event: 10, ...overrides });

test("calculates estimated sale using latest eligible purchase and FPL half-profit rounding", () => {
  const p = player(1, 1, 3, 58, { cost_change_start: 8 });
  assert.deepEqual(sellingPrice(pick(1), p, [], 10), { price: 54, estimated: true });
  const transfers = [{ element_in: 1, element_in_cost: 52, event: 4 }, { element_in: 1, element_in_cost: 55, event: 9 }, { element_in: 1, element_in_cost: 57, event: 11 }];
  assert.deepEqual(sellingPrice(pick(1), p, transfers, 10), { price: 56, estimated: true });
  assert.deepEqual(sellingPrice(pick(1, { selling_price: 53 }), p, transfers, 10), { price: 53, estimated: false });
  assert.equal(sellingPrice(pick(1), player(1, 1, 3, 45, { cost_change_start: Number.NaN }), [], 10), null);
  assert.equal(sellingPrice(pick(1), player(1, 1, 3, 45), [{ element_in: 1, element_in_cost: 50, event: 9 }], 10).price, 45);
});

test("ranks positive upgrades and calculates cost and remaining bank", () => {
  const candidate = player(20, 6, 3, 55);
  const result = calculate({ players: [...roster, candidate], scores: new Map([...scores, [20, 9]]) });
  assert.equal(result.length, 5);
  assert.equal(result[0].outgoing.id, 1);
  assert.equal(result[0].incoming.id, 20);
  assert.equal(result[0].improvement, 4);
  assert.equal(result[0].bankAfter, 5);
  assert.equal(result[0].sellingPriceEstimated, true);
});

test("enforces budget, position, ownership, club limit, availability and positive xP", () => {
  const candidates = [player(20, 6, 3, 61), player(21, 6, 2), player(22, 2), player(23, 6, 3, 50, { status: "i" }), player(24, 6, 3, 50, { removed: true }), player(25, 6, 3, 50, { chance_of_playing_next_round: 0 }), player(26, 6)];
  const s = new Map([...scores, ...candidates.map(p => [p.id, p.id === 26 ? 4 : 20])]);
  const result = calculate({ players: [...roster, ...candidates], scores: s, selectedPlayer: 1 });
  assert.deepEqual(result, []);
  // Replacing a player with one from the same club keeps its count at three.
  const sameClub = player(27, 1);
  const allowed = calculate({ players: [...roster, sameClub], scores: new Map([...scores, [27, 7]]), selectedPlayer: 1 });
  assert.equal(allowed[0].incoming.id, 27);
});

test("uses a user-confirmed sale price for the selected player only", () => {
  const candidate = player(20, 6, 3, 65);
  const args = { players: [...roster, candidate], scores: new Map([...scores, [20, 10]]), selectedPlayer: 1 };
  assert.deepEqual(calculate(args), []);
  assert.deepEqual(calculate({ ...args, saleOverride: 55 }), []); // higher than current price
  const cheaper = player(20, 6, 3, 58);
  const result = calculate({ ...args, players: [...roster, cheaper], saleOverride: 48 });
  assert.equal(result[0].bankAfter, 0);
  assert.equal(result[0].sellingPriceEstimated, false);
});

test("rejects incomplete or duplicate squads, invalid bank and unavailable scores", () => {
  assert.deepEqual(calculate({ picks: picks.slice(0, 14) }), []);
  assert.deepEqual(calculate({ picks: Array(15).fill(pick(1)) }), []);
  assert.deepEqual(calculate({ bank: -1 }), []);
  assert.deepEqual(calculate({ bank: 1.1 }), []);
  assert.deepEqual(calculate({ picks: [...picks.slice(0, 14), pick(999)] }), []);
  assert.deepEqual(calculate({ scores: new Map(), players: [...roster, player(20, 6)] }), []);
});
