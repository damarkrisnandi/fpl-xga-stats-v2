"use client";

import type { Bootstrap, Event } from "@/models/bootstrap";
import type { LiveEvent } from "@/models/live-event";
import { getLiveEventData } from "@/services";
import { selectRecentGameweeks } from "@/utils/last-five-gameweeks";
import { useQuery } from "@tanstack/react-query";

const useLastFiveGw = ({ bootstrap, event, n = 5 }: {
  bootstrap?: Bootstrap | null;
  event?: Event | { id: number } | null;
  n?: number;
}) => {
  const eventIds = selectRecentGameweeks(bootstrap?.events ?? [], event?.id ?? 0, n);

  const { data: last5, isLoading: isLoadingLast5, error: errorLast5 } = useQuery({
    queryKey: ["last5", eventIds],
    queryFn: async (): Promise<LiveEvent[]> => Promise.all(eventIds.map(async id => {
      const data = await getLiveEventData(id);
      if (!Array.isArray(data?.elements)) throw new Error(`Failed to load GW${id} statistics`);
      return { ...data, event: id };
    })),
    enabled: !!bootstrap && !!event,
  });

  return { last5, isLoadingLast5, errorLast5 };
};

export default useLastFiveGw;
