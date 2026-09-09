import {
  compassFromDegrees,
  formatTemp,
  isRecord,
  readJson,
  weatherLabel,
} from "@/utils/weather";
import {
  latToTile,
  loadRainViewerMaps,
  lonToTile,
  metresPerViewPixel,
  radarImageUrl,
  type RadarFrame,
} from "@/utils/rainViewer";

const GRID = 64;
const VIEW = 512;
const ZOOM = 6;
const COLOR = 6;
const WEAK_ALPHA = 28;
const FRAME_MS = 420;
const RINGS_KM = [25, 50, 100] as const;

type Place = {
  name: string;
  lat: number;
  lon: number;
  home?: boolean;
};

const PLACES: Place[] = [
  { name: "Derby", lat: 52.9225, lon: -1.4746, home: true },
  { name: "Nottingham", lat: 52.9548, lon: -1.1505 },
  { name: "Leicester", lat: 52.6369, lon: -1.1398 },
  { name: "Birmingham", lat: 52.4862, lon: -1.8904 },
  { name: "Sheffield", lat: 53.3811, lon: -1.4701 },
];

type RadarSession = {
  lat: number;
  lon: number;
  canvas: HTMLCanvasElement;
  status: HTMLElement;
  play: HTMLButtonElement;
  frames: { time: number; pixels: ImageData }[];
  index: number;
  playing: boolean;
  timer: number | undefined;
  abort: AbortController;
};

let session: RadarSession | undefined;
let bootId = 0;

function setText(el: Element | null, value: string) {
  if (el) el.textContent = value;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("radar tile failed"));
    img.src = url;
  });
}

function sampleFrame(img: HTMLImageElement): ImageData {
  const src = document.createElement("canvas");
  src.width = img.width;
  src.height = img.height;
  const sctx = src.getContext("2d", { willReadFrequently: true });
  if (!sctx) throw new Error("no canvas");
  sctx.imageSmoothingEnabled = false;
  sctx.drawImage(img, 0, 0);
  const raw = sctx.getImageData(0, 0, src.width, src.height);
  const pixels = new ImageData(GRID, GRID);
  const stepX = src.width / GRID;
  const stepY = src.height / GRID;
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const sx = Math.min(src.width - 1, Math.floor((x + 0.5) * stepX));
      const sy = Math.min(src.height - 1, Math.floor((y + 0.5) * stepY));
      const si = (sy * src.width + sx) * 4;
      const di = (y * GRID + x) * 4;
      pixels.data[di] = raw.data[si] ?? 0;
      pixels.data[di + 1] = raw.data[si + 1] ?? 0;
      pixels.data[di + 2] = raw.data[si + 2] ?? 0;
      pixels.data[di + 3] = raw.data[si + 3] ?? 0;
    }
  }
  return pixels;
}

function cssColor(name: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  return value || fallback;
}

function project(lat: number, lon: number, originLat: number, originLon: number) {
  const x = (lonToTile(lon, ZOOM) - lonToTile(originLon, ZOOM)) * VIEW + VIEW / 2;
  const y = (latToTile(lat, ZOOM) - latToTile(originLat, ZOOM)) * VIEW + VIEW / 2;
  return { x, y };
}

function paintFrame(current: RadarSession) {
  const ctx = current.canvas.getContext("2d");
  if (!ctx) return;
  const frame = current.frames[current.index];
  if (!frame) return;

  const cell = VIEW / GRID;
  ctx.clearRect(0, 0, VIEW, VIEW);
  ctx.fillStyle = cssColor("--sl-color-gray-6", "#1a1b26");
  ctx.fillRect(0, 0, VIEW, VIEW);

  ctx.fillStyle = cssColor("--sl-color-gray-5", "#24283b");
  for (let i = 0; i < GRID; i++) {
    ctx.fillRect(i * cell, 0, 1, VIEW);
    ctx.fillRect(0, i * cell, VIEW, 1);
  }

  const accent = cssColor("--sl-color-accent", "#7aa2f7");
  const muted = cssColor("--sl-color-gray-3", "#565f89");
  const ink = cssColor("--sl-color-gray-1", "#c0caf5");
  const mpp = metresPerViewPixel(current.lat, ZOOM, VIEW);

  ctx.strokeStyle = muted;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.55;
  for (const km of RINGS_KM) {
    const r = (km * 1000) / mpp;
    ctx.beginPath();
    ctx.arc(VIEW / 2, VIEW / 2, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const data = frame.pixels.data;
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const i = (y * GRID + x) * 4;
      const a = data[i + 3] ?? 0;
      if (a < WEAK_ALPHA) continue;
      const r = data[i] ?? 0;
      const g = data[i + 1] ?? 0;
      const b = data[i + 2] ?? 0;
      ctx.fillStyle = `rgba(${r},${g},${b},${a / 255})`;
      ctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }

  ctx.font = "12px Pixelify Sans, monospace";
  ctx.textBaseline = "top";
  for (const place of PLACES) {
    const pt = project(place.lat, place.lon, current.lat, current.lon);
    if (pt.x < 8 || pt.x > VIEW - 8 || pt.y < 8 || pt.y > VIEW - 8) continue;
    ctx.fillStyle = place.home ? accent : ink;
    ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
    ctx.fillStyle = place.home ? accent : muted;
    ctx.fillText(place.name, pt.x + 6, pt.y - 5);
  }

  ctx.strokeStyle = accent;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(VIEW / 2 - 8, VIEW / 2);
  ctx.lineTo(VIEW / 2 + 8, VIEW / 2);
  ctx.moveTo(VIEW / 2, VIEW / 2 - 8);
  ctx.lineTo(VIEW / 2, VIEW / 2 + 8);
  ctx.stroke();

  paintStatus(current, frame.time);
}

function formatScan(time: number): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(time * 1000));
}

function paintStatus(current: RadarSession, time: number) {
  const ageMin = Math.max(0, Math.round((Date.now() / 1000 - time) / 60));
  const flag = ageMin <= 20 ? "LIVE" : "STALE";
  current.status.textContent = `${flag}  ${formatScan(time)}  ${ageMin}m`;
  current.play.textContent = current.playing ? "pause" : "play";
}

function showIndex(current: RadarSession, index: number) {
  if (current.frames.length === 0) return;
  current.index = (index + current.frames.length) % current.frames.length;
  paintFrame(current);
}

function stopPlay(current: RadarSession) {
  if (current.timer !== undefined) {
    window.clearInterval(current.timer);
    current.timer = undefined;
  }
  current.playing = false;
  current.play.textContent = "play";
}

function startPlay(current: RadarSession) {
  stopPlay(current);
  current.playing = true;
  current.play.textContent = "pause";
  current.timer = window.setInterval(() => {
    showIndex(current, current.index + 1);
  }, FRAME_MS);
}

function bindControls(current: RadarSession) {
  const { signal } = current.abort;
  current.play.addEventListener(
    "click",
    () => {
      if (current.playing) stopPlay(current);
      else startPlay(current);
      paintStatus(current, current.frames[current.index]?.time ?? 0);
    },
    { signal },
  );

  current.canvas.addEventListener(
    "keydown",
    event => {
      if (event.key === " " || event.key === "Spacebar") {
        event.preventDefault();
        current.play.click();
      }
      if (event.key === "[") showIndex(current, current.index - 1);
      if (event.key === "]") showIndex(current, current.index + 1);
    },
    { signal },
  );
}

async function loadFrames(
  host: string,
  past: RadarFrame[],
  lat: number,
  lon: number,
): Promise<{ time: number; pixels: ImageData }[]> {
  const loaded = await Promise.all(
    past.map(async frame => {
      const url = radarImageUrl({
        host,
        path: frame.path,
        lat,
        lon,
        zoom: ZOOM,
        size: 512,
        color: COLOR,
      });
      const img = await loadImage(url);
      return { time: frame.time, pixels: sampleFrame(img) };
    }),
  );
  loaded.sort((a, b) => a.time - b.time);
  return loaded;
}

async function bootRadar() {
  const id = ++bootId;
  if (session) {
    session.abort.abort();
    stopPlay(session);
    session = undefined;
  }

  const root = document.querySelector("[data-weather-radar]");
  if (!(root instanceof HTMLElement)) return;

  const canvas = root.querySelector("[data-radar-canvas]");
  const status = root.querySelector("[data-radar-status]");
  const play = root.querySelector("[data-radar-play]");
  if (
    !(canvas instanceof HTMLCanvasElement) ||
    !(status instanceof HTMLElement) ||
    !(play instanceof HTMLButtonElement)
  ) {
    return;
  }

  const lat = Number(root.dataset.lat);
  const lon = Number(root.dataset.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    status.textContent = "UNAVAILABLE";
    return;
  }

  canvas.width = VIEW;
  canvas.height = VIEW;
  status.textContent = "LOADING";

  try {
    const maps = await loadRainViewerMaps();
    const frames = await loadFrames(maps.host, maps.past, lat, lon);
    if (id !== bootId) return;
    session = {
      lat,
      lon,
      canvas,
      status,
      play,
      frames,
      index: frames.length - 1,
      playing: false,
      timer: undefined,
      abort: new AbortController(),
    };
    bindControls(session);
    showIndex(session, session.index);
  } catch {
    if (id !== bootId) return;
    status.textContent = "UNAVAILABLE";
  }
}

type HourRow = {
  time: string;
  temp: number;
  precip: number;
  chance: number;
};

function parseHours(value: unknown): HourRow[] {
  if (!isRecord(value) || !isRecord(value.hourly)) return [];
  const hourly = value.hourly;
  if (
    !Array.isArray(hourly.time) ||
    !Array.isArray(hourly.temperature_2m) ||
    !Array.isArray(hourly.precipitation) ||
    !Array.isArray(hourly.precipitation_probability)
  ) {
    return [];
  }
  const rows: HourRow[] = [];
  const now = Date.now();
  for (let i = 0; i < hourly.time.length; i++) {
    const time = hourly.time[i];
    const temp = hourly.temperature_2m[i];
    const precip = hourly.precipitation[i];
    const chance = hourly.precipitation_probability[i];
    if (typeof time !== "string") continue;
    if (typeof temp !== "number" || typeof precip !== "number") continue;
    if (typeof chance !== "number") continue;
    const stamp = Date.parse(time);
    if (Number.isNaN(stamp) || stamp < now - 30 * 60 * 1000) continue;
    rows.push({ time, temp, precip, chance });
    if (rows.length === 12) break;
  }
  return rows;
}

function hourLabel(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    hour: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

async function bootConditions() {
  const root = document.querySelector("[data-weather-page]");
  if (!(root instanceof HTMLElement)) return;
  const lat = root.dataset.lat;
  const lon = root.dataset.lon;
  if (!lat || !lon) return;

  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${encodeURIComponent(lat)}` +
    `&longitude=${encodeURIComponent(lon)}` +
    `&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,relative_humidity_2m,precipitation` +
    `&hourly=temperature_2m,precipitation,precipitation_probability` +
    `&timezone=Europe%2FLondon`;

  try {
    const res = await fetch(url);
    const data = await readJson(res);
    if (!res.ok || !isRecord(data) || !isRecord(data.current)) {
      throw new Error("bad weather payload");
    }
    const cur = data.current;
    const temp = cur.temperature_2m;
    const feels = cur.apparent_temperature;
    const code = cur.weather_code;
    const wind = cur.wind_speed_10m;
    const dir = cur.wind_direction_10m;
    const humidity = cur.relative_humidity_2m;
    const precip = cur.precipitation;
    if (typeof temp !== "number" || typeof code !== "number") {
      throw new Error("bad weather fields");
    }

    setText(root.querySelector("[data-wx-temp]"), formatTemp(temp));
    setText(root.querySelector("[data-wx-desc]"), weatherLabel(code));
    if (typeof feels === "number") {
      setText(root.querySelector("[data-wx-feels]"), `feels ${formatTemp(feels)}`);
    }
    if (typeof wind === "number" && typeof dir === "number") {
      setText(
        root.querySelector("[data-wx-wind]"),
        `${Math.round(wind)} km/h ${compassFromDegrees(dir)}`,
      );
    }
    if (typeof humidity === "number") {
      setText(root.querySelector("[data-wx-humidity]"), `${Math.round(humidity)}%`);
    }
    if (typeof precip === "number") {
      setText(root.querySelector("[data-wx-precip]"), `${precip.toFixed(1)} mm`);
    }

    const hours = parseHours(data);
    const list = root.querySelector("[data-wx-hours]");
    if (list) {
      list.replaceChildren();
      for (const row of hours) {
        const item = document.createElement("li");
        item.className = "min-w-14 text-center";
        const hour = document.createElement("p");
        hour.className = "font-pixel text-xs text-foreground/60";
        hour.textContent = hourLabel(row.time);
        const tempEl = document.createElement("p");
        tempEl.className = "mt-1 text-sm";
        tempEl.textContent = formatTemp(row.temp);
        const rain = document.createElement("p");
        rain.className = "text-xs text-foreground/60";
        rain.textContent = row.precip > 0 ? `${row.precip.toFixed(1)}` : `${row.chance}%`;
        item.append(hour, tempEl, rain);
        list.append(item);
      }
    }
  } catch {
    setText(root.querySelector("[data-wx-temp]"), "—");
    setText(root.querySelector("[data-wx-desc]"), "Unavailable");
  }
}

function bootWeatherPage() {
  void bootRadar();
  void bootConditions();
}

document.addEventListener("astro:page-load", bootWeatherPage);
