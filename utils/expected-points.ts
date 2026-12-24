import type { Element, Team } from "../models/bootstrap";
import type { Fixture } from "../models/fixture";
import type { LiveEvent, LiveEventStat } from "../models/live-event";

type Totals = Pick<LiveEventStat, "minutes" | "starts" | "expected_goals" | "expected_assists" | "expected_goals_conceded" | "saves" | "bonus" | "yellow_cards" | "red_cards" | "own_goals" | "penalties_saved" | "penalties_missed">;
type Rates = { goals: number; assists: number; conceded: number; saves: number; bonus: number; yellow: number; red: number; ownGoals: number; penaltiesSaved: number; penaltiesMissed: number };

const nonNegative = (value: number | string | null | undefined) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
};
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const belongsToTeam = (fixture: Fixture, team: number) => fixture.team_h === team || fixture.team_a === team;

function ratesFromTotals(stats: Totals): Rates | null {
  const minutes = nonNegative(stats.minutes);
  if (!minutes) return null;
  const per90 = 90 / minutes;
  return {
    goals: nonNegative(stats.expected_goals) * per90,
    assists: nonNegative(stats.expected_assists) * per90,
    conceded: nonNegative(stats.expected_goals_conceded) * per90,
    saves: nonNegative(stats.saves) * per90,
    bonus: nonNegative(stats.bonus) * per90,
    yellow: nonNegative(stats.yellow_cards) * per90,
    red: nonNegative(stats.red_cards) * per90,
    ownGoals: nonNegative(stats.own_goals) * per90,
    penaltiesSaved: nonNegative(stats.penalties_saved) * per90,
    penaltiesMissed: nonNegative(stats.penalties_missed) * per90,
  };
}

function blendRates(base: Rates, other: Rates, weight: number): Rates {
  const blend = (key: keyof Rates) => base[key] * (1 - weight) + other[key] * weight;
  return { goals: blend("goals"), assists: blend("assists"), conceded: blend("conceded"), saves: blend("saves"), bonus: blend("bonus"), yellow: blend("yellow"), red: blend("red"), ownGoals: blend("ownGoals"), penaltiesSaved: blend("penaltiesSaved"), penaltiesMissed: blend("penaltiesMissed") };
}

// Expected floor(N / 3), with N modelled as a Poisson save count.
function expectedSavePoints(mean: number): number {
  let probability = Math.exp(-mean);
  let expected = 0;
  for (let count = 1; count <= 60; count++) {
    probability *= mean / count;
    expected += Math.floor(count / 3) * probability;
  }
  return expected;
}

function availability(element: Element, deltaEvent: number): number {
  if (deltaEvent < 0) return 1;
  const chance = deltaEvent === 0 ? element.chance_of_playing_this_round : element.chance_of_playing_next_round;
  if (chance != null && Number.isFinite(chance)) return clamp(chance / 100, 0, 1);
  if (element.status === "a") return 1;
  if (element.status === "d") return 0.5;
  return 0;
}

/** A transparent heuristic, not the official FPL expected-points model. */
export function getExpectedPoints(
  element: Element,
  currentGameWeek: number,
  deltaEvent: number,
  fixtures: Fixture[],
  _teams: Team[],
  elementHistory?: Element,
  last5?: LiveEvent[] | null,
): number {
  const target = currentGameWeek + deltaEvent;
  if (target < 1 || target > 38 || !fixtures) return 0;
  const targetFixtures = fixtures.filter(f => f.event === target && belongsToTeam(f, element.team));
  if (!targetFixtures.length) return 0;

  const seasonRates = ratesFromTotals(element);
  if (!seasonRates) return 0;
  let rates = seasonRates;
  const historyRates = elementHistory && ratesFromTotals(elementHistory);
  if (historyRates) rates = blendRates(rates, historyRates, 0.15);

  const recent = (last5 ?? []).filter(live => live.event != null && live.event <= currentGameWeek && Array.isArray(live.elements));
  const recentStats = recent.flatMap(live => {
    const stats = live.elements.find(player => player.id === element.id)?.stats;
    return stats ? [stats] : [];
  });
  const sum = (key: keyof Totals) => recentStats.reduce((total, stats) => total + nonNegative(stats[key]), 0);
  const recentTotals: Totals = {
    minutes: sum("minutes"), starts: sum("starts"), expected_goals: String(sum("expected_goals")),
    expected_assists: String(sum("expected_assists")), expected_goals_conceded: String(sum("expected_goals_conceded")),
    saves: sum("saves"), bonus: sum("bonus"), yellow_cards: sum("yellow_cards"), red_cards: sum("red_cards"),
    own_goals: sum("own_goals"), penalties_saved: sum("penalties_saved"), penalties_missed: sum("penalties_missed"),
  };
  const recentRates = ratesFromTotals(recentTotals);
  if (recentRates) rates = blendRates(rates, recentRates, 0.5 * Math.min(1, recentTotals.minutes / 450));

  const seasonFixtures = fixtures.filter(f => f.finished && belongsToTeam(f, element.team)).length;
  const recentEvents = new Set(recent.map(live => live.event));
  const recentFixtures = fixtures.filter(f => f.finished && recentEvents.has(f.event) && belongsToTeam(f, element.team)).length;
  const useRecentMinutes = recentFixtures > 0 && recentStats.length === recent.length;
  const minutes = useRecentMinutes ? recentTotals.minutes : nonNegative(element.minutes);
  const starts = useRecentMinutes ? recentTotals.starts : nonNegative(element.starts);
  const matches = useRecentMinutes ? recentFixtures : Math.max(seasonFixtures, Math.ceil(minutes / 90), starts, 1);
  const minutesFraction = clamp(minutes / (matches * 90), 0, 1);
  // Only minutes beyond 90 per start are unambiguously substitute minutes.
  const appearances = clamp((starts + Math.max(0, minutes - starts * 90) / 20) / matches, minutesFraction, 1);
  const sixtyMinutes = clamp(starts / matches * Math.min(1, minutes / Math.max(1, starts * 60)), 0, appearances);
  const goalPoints = [0, 10, 6, 5, 4][element.element_type] ?? 0;
  const cleanSheetPoints = [0, 4, 4, 1, 0][element.element_type] ?? 0;
  const chance = availability(element, deltaEvent);

  return targetFixtures.reduce((total, fixture) => {
    const difficulty = element.team === fixture.team_h ? fixture.team_h_difficulty : fixture.team_a_difficulty;
    const attackFactor = clamp(1 + (3 - (difficulty || 3)) * 0.08, 0.84, 1.16);
    const defenceFactor = clamp(1 + ((difficulty || 3) - 3) * 0.08, 0.84, 1.16);
    const conceded = rates.conceded * defenceFactor;
    const expectedConceded = conceded * minutesFraction;
    // For N ~ Poisson(lambda), E[floor(N / 2)] = lambda/2 - (1 - exp(-2*lambda))/4.
    const concededPenalty = element.element_type <= 2 ? expectedConceded / 2 - (1 - Math.exp(-2 * expectedConceded)) / 4 : 0;
    const points = appearances + sixtyMinutes +
      (rates.goals * goalPoints + rates.assists * 3) * minutesFraction * attackFactor +
      cleanSheetPoints * sixtyMinutes * Math.exp(-conceded) - concededPenalty +
      (element.element_type === 1 ? expectedSavePoints(rates.saves * minutesFraction) : 0) +
      (rates.bonus - rates.yellow - 3 * rates.red - 2 * rates.ownGoals + 5 * rates.penaltiesSaved - 2 * rates.penaltiesMissed) * minutesFraction;
    return total + points * chance;
  }, 0);
}
