import type { Element } from "../models/bootstrap";
import type { PlayerPicked } from "../models/picks";

export type TransferHistory = { element_in: number; element_in_cost: number; event: number; time?: string };
export type TransferSuggestion = {
  outgoing: Element;
  incoming: Element;
  sellingPrice: number;
  sellingPriceEstimated: boolean;
  bankAfter: number;
  outgoingXP: number;
  incomingXP: number;
  improvement: number;
};

// Prices are stored as tenths of a million, matching the FPL API.
export function sellingPrice(pick: PlayerPicked, player: Element, transfers: TransferHistory[], event: number) {
  if (Number.isInteger(pick.selling_price) && pick.selling_price! >= 0 && pick.selling_price! <= player.now_cost) {
    return { price: pick.selling_price!, estimated: false };
  }
  const latest = transfers.filter(transfer => transfer.element_in === player.id && transfer.event <= event &&
    Number.isInteger(transfer.element_in_cost) && transfer.element_in_cost > 0)
    .sort((a, b) => b.event - a.event || (b.time ?? "").localeCompare(a.time ?? ""))[0];
  const purchasePrice = latest?.element_in_cost ?? (Number.isFinite(player.cost_change_start)
    ? player.now_cost - player.cost_change_start : null);
  if (purchasePrice === null || purchasePrice <= 0) return null;
  const price = player.now_cost <= purchasePrice ? player.now_cost : purchasePrice + Math.floor((player.now_cost - purchasePrice) / 2);
  return { price, estimated: true };
}

export function suggestTransfers({
  players, picks, bank, scores, transfers, event, selectedPlayer, saleOverride, limit = 5,
}: {
  players: Element[];
  picks: PlayerPicked[];
  bank: number;
  scores: ReadonlyMap<number, number>;
  transfers: TransferHistory[];
  event: number;
  selectedPlayer?: number;
  saleOverride?: number;
  limit?: number;
}): TransferSuggestion[] {
  if (!Number.isInteger(bank) || bank < 0 || picks.length !== 15 || new Set(picks.map(p => p.element)).size !== 15) return [];
  const byId = new Map(players.map(player => [player.id, player]));
  const owned = picks.map(pick => byId.get(pick.element));
  if (owned.some(player => !player)) return [];
  const ownedIds = new Set(picks.map(pick => pick.element));
  const suggestions: TransferSuggestion[] = [];
  for (const pick of picks) {
    const outgoing = byId.get(pick.element)!;
    if (selectedPlayer && outgoing.id !== selectedPlayer) continue;
    const sale = selectedPlayer === outgoing.id && saleOverride !== undefined
      ? { price: saleOverride, estimated: false }
      : sellingPrice(pick, outgoing, transfers, event);
    if (!sale || !Number.isInteger(sale.price) || sale.price < 0 || sale.price > outgoing.now_cost) continue;
    const outgoingXP = scores.get(outgoing.id);
    if (!Number.isFinite(outgoingXP)) continue;
    for (const incoming of players) {
      if (ownedIds.has(incoming.id) || incoming.element_type !== outgoing.element_type || incoming.removed ||
          !["a", "d"].includes(incoming.status) || incoming.chance_of_playing_next_round === 0 ||
          !Number.isInteger(incoming.now_cost) || incoming.now_cost <= 0 || incoming.now_cost > bank + sale.price) continue;
      if (owned.filter(player => player!.id !== outgoing.id && player!.team === incoming.team).length >= 3) continue;
      const incomingXP = scores.get(incoming.id);
      if (!Number.isFinite(incomingXP) || incomingXP! <= outgoingXP!) continue;
      suggestions.push({ outgoing, incoming, sellingPrice: sale.price, sellingPriceEstimated: sale.estimated,
        bankAfter: bank + sale.price - incoming.now_cost, outgoingXP: outgoingXP!, incomingXP: incomingXP!,
        improvement: incomingXP! - outgoingXP! });
    }
  }
  return suggestions.sort((a, b) => b.improvement - a.improvement || a.incoming.now_cost - b.incoming.now_cost ||
    a.outgoing.id - b.outgoing.id || a.incoming.id - b.incoming.id).slice(0, Math.max(0, limit));
}
