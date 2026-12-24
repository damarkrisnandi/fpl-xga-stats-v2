"use client";

import withQueryClientProvider from "../react-query/MainProvider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import AppScatterPlot from "./AppScatterPlot";
import PointDistribution from "./PointsDistribution";

const DataVizContent = () => (
  <div className="w-11/12 md:w-10/12 lg:w-7/12">
    <h1 className="text-2xl font-bold">Player Stats</h1>
    <Tabs defaultValue="ppg" className="w-full h-full">
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="ppg">Points / Game</TabsTrigger>
        <TabsTrigger value="event_points">GW Points</TabsTrigger>
      </TabsList>
      <TabsContent value="ppg" className="w-full">
        <AppScatterPlot initialX="points_per_game" />
      </TabsContent>
      <TabsContent value="event_points" className="w-full">
        <AppScatterPlot initialX="event_points" />
      </TabsContent>
    </Tabs>
    <div className="w-full mt-2"><PointDistribution /></div>
  </div>
);

export default withQueryClientProvider(DataVizContent);
