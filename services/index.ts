import { fromStorage } from "./cache";

const API_URL = "https://fantasy-pl-vercel-proxy-rs.vercel.app";
// const API_URL = "http://localhost:3001"
const ARCHIVED_API_URL = "https://fpl-static-data.vercel.app";

export async function getBootstrap() {
  return fetch(`${API_URL}/bootstrap-static`).then((res) =>
    res.ok ? res.json() : null
  );
}

export function getBootstrapFromStorage() {
  return getBootstrap()
  // return fromStorage("boostrap-static", `${API_URL}/bootstrap-static`, 7);
}

export function getElementSummaryFromStorage(id: number | string) {
  return fromStorage(`/element-summary/${id}`, `${API_URL}/element-summary/${id}`, 15);
}

export function getFixtures() {
  return fromStorage("fixtures", `${API_URL}/fixtures`);
  //   return fetch(`${API_URL}/fixtures`).then((res) => res.json());
}

export function getLeagueData(league: string, page: number, phase?: number) {
  return fromStorage(
    `league/${league}/${page || 1}`,
    `${API_URL}/league/${league}/${page || 1}${phase ? "&phase=" + phase : ""}`,
  );
  // return fetch(`${API_URL}/league/${league}/${page || 1}`).then((res) =>
  //   res.json()
  // );
}

export function getManagerData(id: number | string) {
  return fromStorage(
    `manager/${id}`,
    `${API_URL}/manager/${id}`,
  );
  // return fetch(`${API_URL}/league/${league}/${page || 1}`).then((res) =>
  //   res.json()
  // );
}

export function getManagerTransferData(id: number | string) {
  return fromStorage(
    `manager/${id}/transfers`,
    `${API_URL}/manager/${id}/transfers`,
  );
}

export function getPicksData(managerId: number | string, gameweek: number) {
  return fromStorage(
    `picks/${managerId}/${gameweek}`,
    `${API_URL}/picks/${managerId}/${gameweek}`,
    5,
  );
  // return fetch(`${API_URL}/league/${league}/${page || 1}`).then((res) =>
  //   res.json()
  // );
}

export function getLiveEventData(event: number) {
  return fromStorage(
    `live-event/${event}`,
    `${API_URL}/live-event/${event}`,
  );
  // return fetch(`${API_URL}/league/${league}/${page || 1}`).then((res) =>
  //   res.json()
  // );
}

export function getArchivedBootstrap(season: string) {
  return fetch(`${ARCHIVED_API_URL}/${season}/bootstrap-static.json`).then(
    (res) => res.json(),
  );
}

export function getArchivedLeague(
  season: string,
  league: string,
  page?: number,
) {
  return fetch(
    `${ARCHIVED_API_URL}/${season}/leagues-classic/fplmgm/${league}/${page || 1
    }.json`,
  ).then((res) => res.json());
}

export function getArchivedLiveEventData(season: string, event: number) {
  return fetch(`${ARCHIVED_API_URL}/${season}/live-event/${event}.json`).then(
    (res) => res.json(),
  );
}
