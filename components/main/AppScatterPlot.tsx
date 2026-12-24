"use client";

import { useMemo, useState } from "react";
import { CartesianGrid, Legend, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from "recharts";
import useBootstrap from "@/hooks/use-bootstrap";
import useBootstrapHist from "@/hooks/use-bootstraphist";
import useCurrentEvent from "@/hooks/use-currentevent";
import useFixtures from "@/hooks/use-fixtures";
import useLastFiveGw from "@/hooks/use-lastfivegw";
import type { Element } from "@/models/bootstrap";
import { getExpectedPoints, previousSeason } from "@/utils";
import { chartPlayer, filterChartPlayers, METRICS, type ChartPlayer, type MetricKey } from "@/utils/data-viz";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import AppFailedToFetch from "./AppFailedToFetch";

const POSITIONS = [
  { id: 1, label: "GKP", color: "#8884d8" },
  { id: 2, label: "DEF", color: "#ff7300" },
  { id: 3, label: "MID", color: "#168a53" },
  { id: 4, label: "FWD", color: "#a3297a" },
];

const metricLabel = (key: MetricKey) => METRICS.find(metric => metric.key === key)?.label ?? key;
const isProjection = (key: MetricKey) => key === "xp" || key === "xp3";

export default function AppScatterPlot({ initialX }: { initialX: MetricKey }) {
  const [xAxis, setXAxis] = useState<MetricKey>(initialX);
  const [yAxis, setYAxis] = useState<MetricKey>("xp");
  const [position, setPosition] = useState(0);
  const [minMinutes, setMinMinutes] = useState(90);
  const { bootstrap, isLoadingBootstrap, errorBootstrap } = useBootstrap();
  const { bootstrapHist, isLoadingBootstrapHist, errorBootstrapHist } = useBootstrapHist({ season: previousSeason });
  const { currentEvent, isLoadingCurrentEvent } = useCurrentEvent({ bootstrap });
  const { fixtures, isLoadingFixtures, errorFixtures } = useFixtures();
  const { last5, isLoadingLast5, errorLast5 } = useLastFiveGw({ bootstrap, event: currentEvent, n: 5 });
  const wantsXP = isProjection(xAxis) || isProjection(yAxis);
  const wantsXP3 = xAxis === "xp3" || yAxis === "xp3";

  const data = useMemo((): ChartPlayer[] => {
    if (!bootstrap?.elements) return [];
    const historyByCode = new Map<number, Element>((bootstrapHist?.elements ?? []).map((player: Element) => [player.code, player]));
    const eventId: number = currentEvent?.id ?? 0;
    return bootstrap.elements.map((player: Element) => {
      let xp: number | null = null;
      let xp3: number | null = null;
      if (wantsXP && eventId < 38 && Array.isArray(fixtures)) {
        const history = historyByCode.get(player.code);
        xp = getExpectedPoints(player, eventId, 1, fixtures, bootstrap.teams, history, last5);
        if (wantsXP3) {
          xp3 = xp + [2, 3].reduce((total, delta) => total + getExpectedPoints(player, eventId, delta, fixtures, bootstrap.teams, history, last5), 0);
        }
      }
      return chartPlayer(player, xp, xp3);
    });
  }, [bootstrap, bootstrapHist, currentEvent?.id, fixtures, last5, wantsXP, wantsXP3]);

  if (isLoadingBootstrap || (wantsXP && (isLoadingBootstrapHist || isLoadingCurrentEvent || isLoadingFixtures || isLoadingLast5))) {
    return <Card className="w-full"><CardHeader><CardTitle>Loading...</CardTitle></CardHeader></Card>;
  }
  if (errorBootstrap || !bootstrap?.elements || (wantsXP && (errorFixtures || !Array.isArray(fixtures)))) return <AppFailedToFetch />;

  const plotted = filterChartPlayers(data, xAxis, yAxis, minMinutes, position);
  const incompleteData = wantsXP && (errorBootstrapHist || errorLast5 || !Array.isArray(bootstrapHist?.elements));
  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-lg">Compare Players</CardTitle>
        <CardDescription>Choose axes and hover for details. xP3 covers the next 3 GWs.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <label className="text-sm">X axis
            <select className="flex h-10 w-full rounded-md border border-input bg-background px-2 text-sm" value={xAxis} onChange={event => setXAxis(event.target.value as MetricKey)}>
              {METRICS.map(metric => <option key={metric.key} value={metric.key}>{metric.label}</option>)}
            </select>
          </label>
          <label className="text-sm">Y axis
            <select className="flex h-10 w-full rounded-md border border-input bg-background px-2 text-sm" value={yAxis} onChange={event => setYAxis(event.target.value as MetricKey)}>
              {METRICS.map(metric => <option key={metric.key} value={metric.key}>{metric.label}</option>)}
            </select>
          </label>
          <label className="text-sm">Position
            <select className="flex h-10 w-full rounded-md border border-input bg-background px-2 text-sm" value={position} onChange={event => setPosition(Number(event.target.value))}>
              <option value={0}>All</option>{POSITIONS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>
          <label className="text-sm">Min. minutes
            <input className="flex h-10 w-full rounded-md border border-input bg-background px-2 text-sm" type="number" min="0" step="90" value={minMinutes} onChange={event => setMinMinutes(Math.max(0, Number(event.target.value) || 0))} />
          </label>
        </div>
        <p className="text-xs text-muted-foreground">{plotted.length} players · Per-90 stats require minutes. xP is an estimate, not actual GW points.</p>
        {incompleteData && <p className="text-xs text-amber-700">Some form or historical data is unavailable; xP uses available data.</p>}
        {plotted.length === 0 ? <p className="py-8 text-center text-sm">No data for these filters.</p> : (
          <div className="h-[320px] w-full md:h-[500px]">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 20, bottom: 30, left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis type="number" dataKey={xAxis} name={metricLabel(xAxis)} domain={["auto", "auto"]} label={{ value: metricLabel(xAxis), position: "insideBottom", offset: -15 }} />
                <YAxis type="number" dataKey={yAxis} name={metricLabel(yAxis)} domain={["auto", "auto"]} width={50} label={{ value: metricLabel(yAxis), angle: -90, position: "insideLeft" }} />
                <Tooltip cursor={{ strokeDasharray: "3 3" }} content={({ active, payload }) => {
                  const player = payload?.[0]?.payload as ChartPlayer | undefined;
                  if (!active || !player) return null;
                  return <div className="rounded border bg-background p-2 text-xs shadow"><p className="font-semibold">{player.web_name}</p><p>{metricLabel(xAxis)}: {player[xAxis]?.toFixed(2)}</p><p>{metricLabel(yAxis)}: {player[yAxis]?.toFixed(2)}</p></div>;
                }} />
                <Legend verticalAlign="top" />
                {POSITIONS.filter(item => !position || position === item.id).map(item => (
                  <Scatter key={item.id} name={item.label} data={plotted.filter(player => player.element_type === item.id)} fill={item.color} />
                ))}
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
