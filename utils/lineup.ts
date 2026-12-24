import type { PlayerPicked } from "../models/picks";

/** Put starters in formation order and bench the goalkeeper before outfield substitutes. */
export function orderLineup(players: PlayerPicked[]): PlayerPicked[] {
  const byExpectedPoints = (a: PlayerPicked, b: PlayerPicked) =>
    (b.xp ?? 0) - (a.xp ?? 0) || a.element - b.element;
  const starters = players.filter(player => player.multiplier > 0);
  const captaincy = [...starters].sort(byExpectedPoints);
  starters.sort((a, b) => a.element_type - b.element_type || byExpectedPoints(a, b));
  const bench = players.filter(player => player.multiplier === 0).sort((a, b) =>
    Number(b.element_type === 1) - Number(a.element_type === 1) || byExpectedPoints(a, b),
  );

  return [...starters, ...bench].map((player, index) => {
    const isCaptain = player.element === captaincy[0]?.element;
    return {
      ...player,
      position: index + 1,
      multiplier: isCaptain ? 2 : player.multiplier > 0 ? 1 : 0,
      is_captain: isCaptain,
      is_vice_captain: player.element === captaincy[1]?.element,
    };
  });
}
