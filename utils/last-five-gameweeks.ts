import type { Event } from "../models/bootstrap";

/** Select finished gameweeks only, most recent first; never request a future GW. */
export function selectRecentGameweeks(events: Event[], currentGameweek: number, limit = 5): number[] {
  return events
    .filter(event => event.finished && event.id <= currentGameweek)
    .map(event => event.id)
    .sort((a, b) => b - a)
    .slice(0, Math.max(0, limit));
}
