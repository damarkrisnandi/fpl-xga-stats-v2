import type { Element } from "../models/bootstrap";

export const METRICS = [
  { key: "points_per_game", label: "Points / game" },
  { key: "event_points", label: "GW points" },
  { key: "total_points", label: "Total points" },
  { key: "xp", label: "xP next GW" },
  { key: "xp3", label: "xP next 3 GWs" },
  { key: "price", label: "Price (£m)" },
  { key: "points_per_million", label: "Points / £m" },
  { key: "selected_by_percent", label: "Ownership (%)" },
  { key: "minutes", label: "Minutes" },
  { key: "goals_scored", label: "Goals" },
  { key: "assists", label: "Assists" },
  { key: "expected_goals", label: "xG" },
  { key: "expected_assists", label: "xA" },
  { key: "expected_goals_per_90", label: "xG / 90" },
  { key: "expected_assists_per_90", label: "xA / 90" },
  { key: "expected_goal_involvements_per_90", label: "xGI / 90" },
  { key: "expected_goals_conceded_per_90", label: "xGC / 90" },
  { key: "clean_sheets", label: "Clean sheets" },
  { key: "saves_per_90", label: "Saves / 90" },
  { key: "bonus", label: "Bonus" },
  { key: "defensive_contribution", label: "Defensive contribution" },
] as const;

export type MetricKey = (typeof METRICS)[number]["key"];
export type ChartPlayer = Record<MetricKey, number | null> & { id: number; web_name: string; element_type: number };

function numberOrNull(value: unknown): number | null {
  if ((typeof value !== "number" && typeof value !== "string") || (typeof value === "string" && value.trim() === "")) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function chartPlayer(player: Element, xp: number | null, xp3: number | null): ChartPlayer {
  const price = numberOrNull(player.now_cost);
  const points = numberOrNull(player.total_points);
  return {
    id: player.id, web_name: player.web_name, element_type: player.element_type,
    points_per_game: numberOrNull(player.points_per_game), event_points: numberOrNull(player.event_points),
    total_points: points, xp: numberOrNull(xp), xp3: numberOrNull(xp3),
    price: price === null ? null : price / 10,
    points_per_million: price && points !== null ? points / (price / 10) : null,
    selected_by_percent: numberOrNull(player.selected_by_percent), minutes: numberOrNull(player.minutes),
    goals_scored: numberOrNull(player.goals_scored), assists: numberOrNull(player.assists),
    expected_goals: numberOrNull(player.expected_goals), expected_assists: numberOrNull(player.expected_assists),
    expected_goals_per_90: numberOrNull(player.expected_goals_per_90),
    expected_assists_per_90: numberOrNull(player.expected_assists_per_90),
    expected_goal_involvements_per_90: numberOrNull(player.expected_goal_involvements_per_90),
    expected_goals_conceded_per_90: numberOrNull(player.expected_goals_conceded_per_90),
    clean_sheets: numberOrNull(player.clean_sheets), saves_per_90: numberOrNull(player.saves_per_90),
    bonus: numberOrNull(player.bonus), defensive_contribution: numberOrNull(player.defensive_contribution),
  };
}

export function filterChartPlayers(players: ChartPlayer[], xAxis: MetricKey, yAxis: MetricKey, minMinutes: number, position: number): ChartPlayer[] {
  const per90 = xAxis.endsWith("_per_90") || yAxis.endsWith("_per_90");
  return players.filter(player => player.element_type >= 1 && player.element_type <= 4 &&
    (player.minutes ?? 0) >= minMinutes && (!position || player.element_type === position) &&
    (!per90 || (player.minutes ?? 0) > 0) && player[xAxis] !== null && player[yAxis] !== null);
}

const BINS = [
  { label: "<0", min: -Infinity, max: 0 },
  { label: "0–<2", min: 0, max: 2 },
  { label: "2–<4", min: 2, max: 4 },
  { label: "4–<6", min: 4, max: 6 },
  { label: "6–<8", min: 6, max: 8 },
  { label: "8–<10", min: 8, max: 10 },
  { label: "≥10", min: 10, max: Infinity },
];

export function generateDistribution(elements: Element[]) {
  const positions = [
    { position: 1, key: "gkp_points" }, { position: 2, key: "def_points" },
    { position: 3, key: "mid_points" }, { position: 4, key: "fwd_points" },
  ] as const;
  const values = positions.map(({ position }) => elements
    .filter(player => player.element_type === position && player.minutes > 0)
    .map(player => numberOrNull(player.points_per_game))
    .filter((value): value is number => value !== null));
  return BINS.map(bin => {
    const result: { x: string; gkp_points: number; def_points: number; mid_points: number; fwd_points: number } =
      { x: bin.label, gkp_points: 0, def_points: 0, mid_points: 0, fwd_points: 0 };
    positions.forEach(({ key }, index) => {
      const points = values[index];
      const count = points.filter(value => value >= bin.min && value < bin.max).length;
      result[key] = points.length ? Math.round(count / points.length * 1000) / 10 : 0;
    });
    return result;
  });
}
