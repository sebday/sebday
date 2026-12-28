import { isRecord } from "./weather";

export type RadarFrame = {
  time: number;
  path: string;
};

export type RainViewerMaps = {
  host: string;
  past: RadarFrame[];
};

const MAPS_URL = "https://api.rainviewer.com/public/weather-maps.json";

function parseFrame(value: unknown): RadarFrame | undefined {
  if (!isRecord(value)) return undefined;
  const time = value.time;
  const path = value.path;
  if (typeof time !== "number" || !Number.isFinite(time)) return undefined;
  if (typeof path !== "string" || !path.startsWith("/")) return undefined;
  return { time, path };
}

function allowedRadarOrigin(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return undefined;
  }
  if (parsed.protocol !== "https:") return undefined;
  if (parsed.username || parsed.password) return undefined;
  if (
    parsed.hostname !== "rainviewer.com" &&
    !parsed.hostname.endsWith(".rainviewer.com")
  ) {
    return undefined;
  }
  return parsed.origin;
}

export function parseRainViewerMaps(value: unknown): RainViewerMaps | undefined {
  if (!isRecord(value)) return undefined;
  const host = allowedRadarOrigin(value.host);
  if (!host) return undefined;
  const radar = value.radar;
  if (!isRecord(radar) || !Array.isArray(radar.past)) return undefined;
  const past: RadarFrame[] = [];
  for (const item of radar.past) {
    const frame = parseFrame(item);
    if (frame) past.push(frame);
  }
  if (past.length === 0) return undefined;
  return { host, past };
}

export async function loadRainViewerMaps(): Promise<RainViewerMaps> {
  const res = await fetch(MAPS_URL);
  const data = await res.json();
  const maps = parseRainViewerMaps(data);
  if (!res.ok || !maps) throw new Error("radar catalogue failed");
  return maps;
}

export function radarImageUrl(opts: {
  host: string;
  path: string;
  lat: number;
  lon: number;
  zoom: number;
  size: 256 | 512;
  color: number;
}): string {
  const lat = opts.lat.toFixed(4);
  const lon = opts.lon.toFixed(4);
  return `${opts.host}${opts.path}/${opts.size}/${opts.zoom}/${lat}/${lon}/${opts.color}/0_1.png`;
}

export function lonToTile(lon: number, zoom: number): number {
  return ((lon + 180) / 360) * 2 ** zoom;
}

export function latToTile(lat: number, zoom: number): number {
  const rad = (lat * Math.PI) / 180;
  return (
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) *
    2 ** zoom
  );
}

export function metresPerViewPixel(lat: number, zoom: number, viewSize: number): number {
  const earth = 40075016.686;
  const tileMetres = (Math.cos((lat * Math.PI) / 180) * earth) / 2 ** zoom;
  return tileMetres / viewSize;
}
