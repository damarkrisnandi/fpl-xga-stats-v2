"use client";

import { useMemo, useState } from "react";
import { ArrowRight, ArrowRightLeft, CalendarDays, ChevronDown, CircleAlert, Info, LoaderCircle, Wallet } from "lucide-react";
import useTransfers from "@/hooks/use-transfers";
import type { Bootstrap, Event } from "@/models/bootstrap";
import type { Fixture } from "@/models/fixture";
import type { LiveEvent } from "@/models/live-event";
import type { PickData } from "@/models/picks";
import { getExpectedPoints, positionMapping } from "@/utils";
import { suggestTransfers } from "@/utils/suggested-transfers";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Input } from "../ui/input";

function parseMillions(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d{1,3}(\.\d)?$/.test(trimmed)) return null;
  return Math.round(Number(trimmed) * 10);
}

export default function AppSuggestedTransfers({ bootstrap, bootstrapHistory, fixtures, last5, currentEvent, picks, managerId }: {
  bootstrap: Bootstrap;
  bootstrapHistory: Bootstrap;
  fixtures: Fixture[];
  last5?: LiveEvent[];
  currentEvent: Event;
  picks: PickData;
  managerId: number;
}) {
  const { transfers, isLoadingTransfers, errorTransfers } = useTransfers({ managerId });
  const [selectedPlayer, setSelectedPlayer] = useState("");
  const [bankInput, setBankInput] = useState((picks.entry_history.bank / 10).toFixed(1));
  const [saleInput, setSaleInput] = useState("");
  const bank = parseMillions(bankInput);
  const override = saleInput === "" ? undefined : parseMillions(saleInput);
  const scores = useMemo(() => {
    if (picks.active_chip === "freehit") return new Map<number, number>();
    const historyByCode = new Map(bootstrapHistory.elements.map(player => [player.code, player]));
    return new Map(bootstrap.elements.map(player => [player.id, [1, 2, 3].reduce((total, delta) =>
      total + getExpectedPoints(player, currentEvent.id, delta, fixtures, bootstrap.teams, historyByCode.get(player.code), last5), 0)]));
  }, [bootstrap, bootstrapHistory, currentEvent.id, fixtures, last5, picks.active_chip]);
  const suggestions = useMemo(() => {
    if (bank === null || override === null || isLoadingTransfers) return [];
    return suggestTransfers({ players: bootstrap.elements, picks: picks.picks, bank, scores,
      transfers: transfers ?? [], event: picks.entry_history.event, selectedPlayer: Number(selectedPlayer) || undefined,
      saleOverride: override });
  }, [bank, override, isLoadingTransfers, bootstrap.elements, picks, scores, transfers, selectedPlayer]);
  const selected = bootstrap.elements.find(player => player.id === Number(selectedPlayer));
  const invalidSale = override !== undefined && (override === null || !selected || override > selected.now_cost);
  const lastGW = Math.min(38, currentEvent.id + 3);
  const fixtureSummary = (teamId: number) => Array.from({ length: lastGW - currentEvent.id }, (_, index) => {
    const gameweek = currentEvent.id + index + 1;
    const matches = fixtures.filter(fixture => fixture.event === gameweek && (fixture.team_h === teamId || fixture.team_a === teamId));
    const opponents = matches.map(fixture => {
      const home = fixture.team_h === teamId;
      const opponent = bootstrap.teams.find(team => team.id === (home ? fixture.team_a : fixture.team_h));
      return `${opponent?.short_name ?? "?"} (${home ? "H" : "A"})`;
    });
    return `GW${gameweek}: ${opponents.length ? opponents.join(", ") : "blank"}`;
  }).join(" · ");

  if (picks.active_chip === "freehit") {
    return (
      <Card className="w-full mt-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg"><ArrowRightLeft className="h-5 w-5" aria-hidden="true" /> Transfers</CardTitle>
          <CardDescription>Free Hit squad detected. Check back next GW.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card className="w-full mt-2">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg"><ArrowRightLeft className="h-5 w-5" aria-hidden="true" /> Transfers</CardTitle>
        <CardDescription>One-move picks · Player xP · GW{currentEvent.id + 1}–{lastGW}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <details className="text-xs text-muted-foreground">
          <summary className="flex cursor-pointer items-center gap-1"><Info className="h-4 w-4" aria-hidden="true" /> Notes <ChevronDown className="h-3 w-3" aria-hidden="true" /></summary>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>GW{picks.entry_history.event} squad and bank; check FPL for updates.</li>
            <li>Sell prices may be estimates. Confirm them in FPL.</li>
            <li>Player xP excludes lineups, captaincy, subs and hits.</li>
            <li>Preview only; no transfers are sent.</li>
          </ul>
        </details>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-sm">Sell
            <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={selectedPlayer} onChange={event => { setSelectedPlayer(event.target.value); setSaleInput(""); }}>
              <option value="">All players</option>
              {picks.picks.map(pick => {
                const player = bootstrap.elements.find(element => element.id === pick.element);
                return player ? <option key={pick.element} value={player.id}>{player.web_name} ({positionMapping(player.element_type)})</option> : null;
              })}
            </select>
          </label>
          <label className="text-sm">Bank (£m)
            <Input value={bankInput} inputMode="decimal" onChange={event => setBankInput(event.target.value)} aria-invalid={bank === null} />
          </label>
          <label className="text-sm">Sell price (£m, optional)
            <Input value={saleInput} disabled={!selectedPlayer} inputMode="decimal" placeholder="Select player" onChange={event => setSaleInput(event.target.value)} aria-invalid={invalidSale} />
          </label>
        </div>
        {bank === null || invalidSale ? <p className="flex items-center gap-1 text-sm text-red-700"><CircleAlert className="h-4 w-4" aria-hidden="true" /> Use one decimal. Sell price must not exceed current price.</p> :
          isLoadingTransfers ? <p className="flex items-center gap-1 text-sm"><LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading...</p> : suggestions.length === 0 ?
            <p className="text-sm">No valid xP upgrades found.</p> :
            <ul className="space-y-2">
              {suggestions.map(item => <li key={`${item.outgoing.id}-${item.incoming.id}`} className="bg-slate-100 p-3 text-sm">
                <p className="flex flex-wrap items-center gap-1 font-semibold">{item.outgoing.web_name} <ArrowRight className="h-4 w-4" aria-label="to" /> {item.incoming.web_name} ({positionMapping(item.incoming.element_type)}){item.incoming.status === "d" ? " · Doubtful" : ""}</p>
                <p>xP {item.outgoingXP.toFixed(2)} → {item.incomingXP.toFixed(2)} (+{item.improvement.toFixed(2)}) · Buy £{(item.incoming.now_cost / 10).toFixed(1)}m</p>
                <p className="flex items-center gap-1 text-xs text-muted-foreground"><CalendarDays className="h-4 w-4 shrink-0" aria-label="Fixtures" /> {fixtureSummary(item.incoming.team)}</p>
                <p className="flex items-center gap-1 text-xs text-muted-foreground"><Wallet className="h-4 w-4 shrink-0" aria-label="Budget" /> Sell £{(item.sellingPrice / 10).toFixed(1)}m{item.sellingPriceEstimated ? " (est.)" : ""} · Bank £{(item.bankAfter / 10).toFixed(1)}m</p>
              </li>)}
            </ul>}
        {errorTransfers && <p className="flex items-center gap-1 text-xs text-amber-700"><CircleAlert className="h-4 w-4" aria-hidden="true" /> No transfer history. Sell prices are estimates.</p>}
      </CardContent>
    </Card>
  );
}
