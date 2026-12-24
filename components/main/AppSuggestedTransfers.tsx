"use client";

import { useMemo, useState } from "react";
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
          <CardTitle className="text-lg">Suggested Transfer</CardTitle>
          <CardDescription>Rekomendasi tidak tersedia: skuad snapshot menggunakan Free Hit dan tidak mewakili skuad setelah chip berakhir. Coba lagi setelah data skuad berikutnya tersedia.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card className="w-full mt-2">
      <CardHeader>
        <CardTitle className="text-lg">Suggested Transfer</CardTitle>
        <CardDescription>
          Rekomendasi satu transfer berdasarkan selisih xP pemain GW{currentEvent.id + 1}–{lastGW}. Ini bukan perubahan poin starting XI dan belum memperhitungkan kapten, auto-sub, free transfer, atau penalti hit.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">Skuad dan bank berasal dari snapshot GW{picks.entry_history.event}. Periksa transfer setelah deadline serta chip Free Hit di FPL. Rekomendasi hanya simulasi dan tidak mengirim transfer.</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-sm">Pemain keluar
            <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={selectedPlayer} onChange={event => { setSelectedPlayer(event.target.value); setSaleInput(""); }}>
              <option value="">Semua pemain</option>
              {picks.picks.map(pick => {
                const player = bootstrap.elements.find(element => element.id === pick.element);
                return player ? <option key={pick.element} value={player.id}>{player.web_name} ({positionMapping(player.element_type)})</option> : null;
              })}
            </select>
          </label>
          <label className="text-sm">Bank (£m)
            <Input value={bankInput} inputMode="decimal" onChange={event => setBankInput(event.target.value)} aria-invalid={bank === null} />
          </label>
          <label className="text-sm">Harga jual FPL (£m, opsional)
            <Input value={saleInput} disabled={!selectedPlayer} inputMode="decimal" placeholder="Pilih pemain" onChange={event => setSaleInput(event.target.value)} aria-invalid={invalidSale} />
          </label>
        </div>
        <p className="text-xs text-muted-foreground">Harga jual bertanda estimasi dihitung dari riwayat transfer atau harga awal musim dan bisa tidak akurat, terutama setelah Free Hit. Pilih pemain dan masukkan harga jual aktual dari FPL untuk memastikannya.</p>
        {bank === null || invalidSale ? <p className="text-sm text-red-700">Masukkan angka dengan maksimal satu desimal; harga jual tidak boleh melebihi harga pemain saat ini.</p> :
          isLoadingTransfers ? <p className="text-sm">Memuat riwayat transfer...</p> : suggestions.length === 0 ?
            <p className="text-sm">Tidak ada peningkatan xP yang memenuhi batas posisi, anggaran, dan tiga pemain per klub.</p> :
            <ul className="space-y-2">
              {suggestions.map(item => <li key={`${item.outgoing.id}-${item.incoming.id}`} className="bg-slate-100 p-3 text-sm">
                <p className="font-semibold">{item.outgoing.web_name} → {item.incoming.web_name} ({positionMapping(item.incoming.element_type)}){item.incoming.status === "d" ? " · diragukan" : ""}</p>
                <p>xP {item.outgoingXP.toFixed(2)} → {item.incomingXP.toFixed(2)} (+{item.improvement.toFixed(2)}) · Harga masuk £{(item.incoming.now_cost / 10).toFixed(1)}m</p>
                <p className="text-xs text-muted-foreground">Jadwal {item.incoming.web_name}: {fixtureSummary(item.incoming.team)}</p>
                <p className="text-xs text-muted-foreground">Harga jual £{(item.sellingPrice / 10).toFixed(1)}m{item.sellingPriceEstimated ? " (estimasi)" : ""} · Sisa bank £{(item.bankAfter / 10).toFixed(1)}m</p>
              </li>)}
            </ul>}
        {errorTransfers && <p className="text-xs text-amber-700">Riwayat transfer tidak tersedia; harga jual otomatis memakai estimasi harga awal musim.</p>}
      </CardContent>
    </Card>
  );
}
