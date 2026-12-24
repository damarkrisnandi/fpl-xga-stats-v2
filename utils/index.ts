import type {
  Bootstrap,
  Element,
  Event,
  Team
} from "@/models/bootstrap";
import type { Fixture } from "@/models/fixture";
import type { LiveEvent } from "@/models/live-event";
import type { PickData, PlayerPicked } from "@/models/picks";
import { solve } from "yalps";
import { getExpectedPoints } from "./expected-points";
import { orderLineup } from "./lineup";

export { getExpectedPoints } from "./expected-points";

// Types imported from models for better type safety

export const leaguesData = [];

export const menuTree = [
  {
    name: "Main",
    current: true,
    children: [
      {
        name: "Home",
        id: "",
      },
      {
        name: "DataVis.",
        id: "data-visualization",
      },
      {
        name: "Live Event",
        id: "live-event",
      },
      {
        name: "My Team",
        id: "my-team",
      },
    ],
  },
];

export const currentSeason = "2025-2026";
export const previousSeason = "2024-2025";

export function getPlayerPhotoUrl(photo: string): string {
  const imageId = photo?.split(".")[0] || "";
  return `https://resources.premierleague.com/premierleague/photos/players/250x250/p${imageId}.png`;
}

export function getTeamLogoUrl(id: number): string {
  return `https://resources.premierleague.com/premierleague/badges/70/t${id}.png`;
}

export const sectionClassName = "w-11/12 md:w-10/12 lg:w-7/12 mb-2";

export function difficultyColor(code: number): string {
  const classArr = [
    "",
    "bg-green-700 text-white",
    "bg-green-500 text-white",
    "",
    "bg-red-500 text-white",
    "bg-red-900 text-white",
  ];
  return classArr[code] || "";
}

export function xPColor(value: number): string {
  if (value < 3) {
    return "text-red-700";
  } else if (value < 4) {
    return "text-yellow-500";
  } else if (value < 6) {
    return "text-lime-400";
  } else if (value < 9) {
    return "text-green-600";
  }

  return "text-green-700";
}
export function positionMapping(code: number): string {
  const position: any = {
    1: "GKP",
    2: "DEF",
    3: "MID",
    4: "FWD",
  };

  return position[code] || "";
}

export function statsMapping(code: string): string {
  const stats: any = {
    minutes: "🕑",
    goals_scored: "⚽️",
    assists: "👟",
    clean_sheets: "🔰",
    goals_conceded: "❌",
    own_goals: "x⚽️x",
    penalties_saved: "PS",
    penalties_missed: "PM",
    yellow_cards: "🟨",
    red_cards: "🟥",
    saves: "🧤",
    bonus: "⭐",
    bps: "BPS",
  };
  return stats[code] || "";
}

const wildcardOptimizationModel = (
  elements: Element[],
  elementsHistory: Element[],
  fixtures: Fixture[],
  teams: Team[],
  currentEvent: Event,
  deltaEvent: number,
  last5?: LiveEvent[]
) => {
  // const playerConstraints = Object.fromEntries(mandatoryPlayer.map(p => [p, {"equal": 1}]))
  const teamConstaints = Object.fromEntries(
    elements.map((e: any) => [`team_${e.team_code}`, { max: 3 }]),
  );

  // only integers
  const fplInts = Object.fromEntries(
    elements.map((e: any) => [`player_${e.id}`, 1]),
  );

  //#region pick optimization
  // variables
  const fplVariables2 = createVariables(
    elements,
    elementsHistory,
    fixtures,
    teams,
    "",
    (v: any) => {
      return v;
    },
    [],
    currentEvent.id,
    last5,
    deltaEvent
  );
  // constraints
  const maxPick2 = Object.fromEntries(
    elements.map((e: any) => [`player_${e.id}`, { max: 1, min: 0 }]),
  );
  const posConstraints2 = {
    gkp: { equal: 2 },
    def: { equal: 5 },
    mid: { equal: 5 },
    fwd: { equal: 3 },
  };
  // const playerConstraints2 = Object.fromEntries(mandatoryPlayer.map(p => [p, {"min": 0, "max": 1}]))

  // pick optimization model
  return {
    direction: "maximize" as const,
    objective: "xp",
    constraints: {
      ...maxPick2,
      now_cost: { max: 1000 },
      ...posConstraints2,
      ...teamConstaints,
      max_pick: { equal: 15 },
    },
    variables: {
      ...fplVariables2,
      // ...fplCaptaincyVariables2
    },
    integers: Object.keys(fplInts),
  };
};

const picksOptimizationModel = (
  elements: Element[],
  elementsHistory: Element[],
  fixtures: Fixture[],
  teams: Team[],
  currentEvent: Event,
  deltaEvent: number,
  picksData?: PickData,
  last5?: LiveEvent[]
) => {
  const pickedIds = new Set(picksData?.picks.map(pick => pick.element));
  const elements1 = elements.filter(element => pickedIds.has(element.id));

  // const playerConstraints = Object.fromEntries(mandatoryPlayer.map(p => [p, {"equal": 1}]))
  const teamConstaints = Object.fromEntries(
    elements1.map((e: any) => [`team_${e.team_code}`, { max: 3 }]),
  );

  // only integers
  const fplInts = Object.fromEntries(
    elements1.map((e: any) => [`player_${e.id}`, 1]),
  );

  //#region pick optimization
  // variables
  const fplVariables2 = createVariables(
    elements1,
    elementsHistory,
    fixtures,
    teams,
    "",
    (v: any) => {
      return v;
    },
    [],
    currentEvent.id,
    last5,
    deltaEvent
  );

  // constraints
  const maxPick2 = Object.fromEntries(
    elements1.map((e: any) => [`player_${e.id}`, { max: 1, min: 0 }]),
  );
  const posConstraints2 = {
    gkp: { min: 1, max: 1 },
    def: { min: 3, max: 5 },
    mid: { min: 2, max: 5 },
    fwd: { min: 1, max: 3 },
  };
  // const playerConstraints2 = Object.fromEntries(mandatoryPlayer.map(p => [p, {"min": 0, "max": 1}]))

  // pick optimization model
  return {
    direction: "maximize" as const,
    objective: "xp",
    constraints: {
      ...maxPick2,
      // "now_cost": {"max": money},
      ...posConstraints2,
      // ...playerConstraints2,
      ...teamConstaints,
      max_pick: { equal: 11 },
    },
    variables: {
      ...fplVariables2,
      // ...fplCaptaincyVariables2
    },
    integers: Object.keys(fplInts),
  };
};

export const optimizationProcess = ({
  bootstrap,
  bootstrapHistory,
  fixtures,
  last5,
  picksData,
  deltaEvent,
}: {
  bootstrap: Bootstrap;
  bootstrapHistory: Bootstrap;
  fixtures: Fixture[];
  last5?: LiveEvent[];
  picksData?: PickData;
  deltaEvent: number;
}): PlayerPicked[] => {
  const currentEvent = bootstrap.events.find(event => event.is_current) ?? bootstrap.events[0];

  try {
    const elementsById = new Map(bootstrap.elements.map(element => [element.id, element]));
    const historyByCode = new Map(bootstrapHistory.elements.map(element => [element.code, element]));
    let squad = picksData?.picks;

    if (!squad) {
      const draft = solve(wildcardOptimizationModel(
        bootstrap.elements, bootstrapHistory.elements, fixtures, bootstrap.teams,
        currentEvent, deltaEvent, last5,
      ));
      if (draft.status !== "optimal" || draft.variables.length !== 15) {
        throw new Error("Unable to select a valid 15-player squad");
      }
      squad = draft.variables.map(([key]) => {
        const element = elementsById.get(Number(key.split("_")[1]));
        if (!element) throw new Error(`Unknown player ${key}`);
        return {
          element: element.id, element_type: element.element_type, position: 0,
          multiplier: 0, is_captain: false, is_vice_captain: false,
        };
      });
    }

    if (squad.length !== 15 || new Set(squad.map(pick => pick.element)).size !== 15) {
      throw new Error("A valid squad must contain 15 distinct players");
    }
    const lineup = solve(picksOptimizationModel(
      bootstrap.elements, bootstrapHistory.elements, fixtures, bootstrap.teams,
      currentEvent, deltaEvent, { picks: squad } as PickData, last5,
    ));
    if (lineup.status !== "optimal" || lineup.variables.length !== 11) {
      throw new Error("Unable to select a valid starting eleven");
    }
    const starterIds = new Set(lineup.variables.map(([key]) => Number(key.split("_")[1])));
    const players = squad.map(pick => {
      const element = elementsById.get(pick.element);
      if (!element) throw new Error(`Unknown player ${pick.element}`);
      return {
        ...pick,
        element_type: element.element_type,
        web_name: element.web_name,
        multiplier: starterIds.has(element.id) ? 1 : 0,
        is_captain: false,
        is_vice_captain: false,
        xp: getExpectedPoints(element, currentEvent.id, deltaEvent, fixtures,
          bootstrap.teams, historyByCode.get(element.code), last5),
      };
    });
    return orderLineup(players);
  } catch (error) {
    console.error("Optimization process failed:", error);
    return [];
  }
};

/**
 * create variable models
 * @param {string} suffix
 * @param {function} filterCat
 * @param {Array} addEntries
 * @returns
 */
const createVariables = (
  elements: Element[],
  elementsHistory: Element[],
  fixtures: Fixture[],
  teams: Team[],
  suffix: string,
  filterCat: (element: Element & Record<string, unknown>) => boolean,
  addEntries: Array<[string, unknown]>,
  inputGw?: number,
  last5?: LiveEvent[],
  deltaEvent = 1
) =>
  Object.fromEntries(
    elements
      .map((e) => {
        const elementHist = elementsHistory.find((eh) => e.code === eh.code);

        const currentGameWeek = inputGw ?? 0;
        let entries = Object.fromEntries([
          [`player_${e.id}`, 1],
          ...addEntries,
          ["fwd", e.element_type === 4 ? 1 : 0],
          ["mid", e.element_type === 3 ? 1 : 0],
          ["def", e.element_type === 2 ? 1 : 0],
          ["gkp", e.element_type === 1 ? 1 : 0],
          ["xp", getExpectedPoints(e, currentGameWeek, deltaEvent, fixtures, teams, elementHist, last5)],
          [`team_${e.team_code}`, 1],
          [`is_playing_next`, e.chance_of_playing_next_round || 0],
        ]);

        return {
          ...e,
          max_pick: 1,
          ...entries,
        };
      })
      .filter(filterCat)
      .map((e: any) => [`player_${e.id}`, e]),
  );


export const getLocalStorageUsagePercentage = () => {
  // Step 1: Calculate the total size of data stored in localStorage
  let totalSize = 0;
  for (let key in localStorage) {
    if (localStorage.hasOwnProperty(key)) {
      totalSize += (localStorage.getItem(key)?.length || 0) + key.length;
    }
  }

  // Step 2: Define the maximum capacity of localStorage (in bytes)
  // The maximum capacity of localStorage is typically around 5MB (5 * 1024 * 1024 bytes)
  const maxCapacity = 5 * 1024 * 1024;

  // Step 3: Calculate the usage percentage
  const usagePercentage = (totalSize / maxCapacity) * 100;

  return usagePercentage;
};
