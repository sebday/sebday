const GRID = 64;
const VIEW = 512;
const ZOOM = 6;
const COLOR = 6;
const WEAK_ALPHA = 28;
const FRAME_MS = 420;
const RINGS_KM = [25, 50, 100];
const PLACES = [
  { name: "Derby", lat: 52.9225, lon: -1.4746, home: true },
  { name: "Nottingham", lat: 52.9548, lon: -1.1505 },
  { name: "Leicester", lat: 52.6369, lon: -1.1398 },
  { name: "Birmingham", lat: 52.4862, lon: -1.8904 },
  { name: "Sheffield", lat: 53.3811, lon: -1.4701 },
];

function isRecord(v) { return typeof v === "object" && v !== null; }
function setText(el, val) { if (el) el.textContent = val; }
function formatTemp(v) { const r = Math.round(v * 10) / 10; return `${Number.isInteger(r) ? r : r.toFixed(1)}°C`; }
function compass(deg) {
  const pts = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return pts[Math.round(deg / 45) % 8] || "N";
}
function weatherLabel(c) {
  if (c === 0) return "Clear";
  if (c === 1) return "Mainly clear";
  if (c === 2) return "Partly cloudy";
  if (c === 3) return "Overcast";
  if (c === 45 || c === 48) return "Fog";
  if (c >= 51 && c <= 57) return "Drizzle";
  if (c >= 61 && c <= 67) return "Rain";
  if (c >= 71 && c <= 77) return "Snow";
  if (c >= 80 && c <= 82) return "Showers";
  if (c === 85 || c === 86) return "Snow showers";
  if (c >= 95 && c <= 99) return "Thunder";
  return "Unknown";
}
function lonToTile(lon, z) { return ((lon + 180) / 360) * 2 ** z; }
function latToTile(lat, z) {
  const rad = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * 2 ** z;
}
function metresPerPx(lat, z, size) {
  return ((Math.cos((lat * Math.PI) / 180) * 40075016.686) / 2 ** z) / size;
}
function cssColor(name, fb) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fb;
}
function allowedOrigin(raw) {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" || u.username || u.password) return undefined;
    if (u.hostname !== "rainviewer.com" && !u.hostname.endsWith(".rainviewer.com")) return undefined;
    return u.origin;
  } catch { return undefined; }
}
function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("tile failed"));
    img.src = url;
  });
}
function sampleFrame(img) {
  const src = document.createElement("canvas");
  src.width = img.width;
  src.height = img.height;
  const sctx = src.getContext("2d", { willReadFrequently: true });
  sctx.imageSmoothingEnabled = false;
  sctx.drawImage(img, 0, 0);
  const raw = sctx.getImageData(0, 0, src.width, src.height);
  const pixels = new ImageData(GRID, GRID);
  const sxStep = src.width / GRID;
  const syStep = src.height / GRID;
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const sx = Math.min(src.width - 1, Math.floor((x + 0.5) * sxStep));
      const sy = Math.min(src.height - 1, Math.floor((y + 0.5) * syStep));
      const si = (sy * src.width + sx) * 4;
      const di = (y * GRID + x) * 4;
      pixels.data[di] = raw.data[si];
      pixels.data[di + 1] = raw.data[si + 1];
      pixels.data[di + 2] = raw.data[si + 2];
      pixels.data[di + 3] = raw.data[si + 3];
    }
  }
  return pixels;
}

async function bootRadar() {
  const root = document.querySelector("[data-weather-radar]");
  if (!(root instanceof HTMLElement)) return;
  const canvas = root.querySelector("[data-radar-canvas]");
  const status = root.querySelector("[data-radar-status]");
  const play = root.querySelector("[data-radar-play]");
  if (!(canvas instanceof HTMLCanvasElement) || !status || !play) return;
  const lat = Number(root.dataset.lat);
  const lon = Number(root.dataset.lon);
  canvas.width = VIEW;
  canvas.height = VIEW;
  status.textContent = "LOADING";
  try {
    const res = await fetch("https://api.rainviewer.com/public/weather-maps.json");
    const data = await res.json();
    const host = allowedOrigin(data?.host);
    const past = Array.isArray(data?.radar?.past) ? data.radar.past.filter(f => typeof f?.time === "number" && typeof f?.path === "string" && f.path.startsWith("/")) : [];
    if (!res.ok || !host || past.length === 0) throw new Error();
    const frames = (await Promise.all(past.map(async f => {
      const url = `${host}${f.path}/512/${ZOOM}/${lat.toFixed(4)}/${lon.toFixed(4)}/${COLOR}/0_1.png`;
      return { time: f.time, pixels: sampleFrame(await loadImage(url)) };
    }))).sort((a, b) => a.time - b.time);

    let index = frames.length - 1;
    let playing = false;
    let timer;

    const paint = () => {
      const ctx = canvas.getContext("2d");
      const frame = frames[index];
      if (!ctx || !frame) return;
      const cell = VIEW / GRID;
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
      const mpp = metresPerPx(lat, ZOOM, VIEW);
      ctx.strokeStyle = muted;
      ctx.globalAlpha = 0.55;
      for (const km of RINGS_KM) {
        ctx.beginPath();
        ctx.arc(VIEW / 2, VIEW / 2, (km * 1000) / mpp, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      const d = frame.pixels.data;
      for (let y = 0; y < GRID; y++) {
        for (let x = 0; x < GRID; x++) {
          const i = (y * GRID + x) * 4;
          if (d[i + 3] < WEAK_ALPHA) continue;
          ctx.fillStyle = `rgba(${d[i]},${d[i + 1]},${d[i + 2]},${d[i + 3] / 255})`;
          ctx.fillRect(x * cell, y * cell, cell, cell);
        }
      }
      ctx.font = '12px "Google Sans Code", monospace';
      ctx.textBaseline = "top";
      for (const p of PLACES) {
        const px = (lonToTile(p.lon, ZOOM) - lonToTile(lon, ZOOM)) * VIEW + VIEW / 2;
        const py = (latToTile(p.lat, ZOOM) - latToTile(lat, ZOOM)) * VIEW + VIEW / 2;
        if (px < 8 || px > VIEW - 8 || py < 8 || py > VIEW - 8) continue;
        ctx.fillStyle = p.home ? accent : ink;
        ctx.fillRect(px - 2, py - 2, 4, 4);
        ctx.fillStyle = p.home ? accent : muted;
        ctx.fillText(p.name, px + 6, py - 5);
      }
      const age = Math.max(0, Math.round((Date.now() / 1000 - frame.time) / 60));
      const scan = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(frame.time * 1000));
      status.textContent = `${age <= 20 ? "LIVE" : "STALE"}  ${scan}  ${age}m`;
      play.textContent = playing ? "pause" : "play";
    };

    play.addEventListener("click", () => {
      playing = !playing;
      if (timer) clearInterval(timer);
      timer = playing ? setInterval(() => { index = (index + 1) % frames.length; paint(); }, FRAME_MS) : undefined;
      paint();
    });
    canvas.addEventListener("keydown", e => {
      if (e.key === " ") { e.preventDefault(); play.click(); }
      if (e.key === "[") { index = (index - 1 + frames.length) % frames.length; paint(); }
      if (e.key === "]") { index = (index + 1) % frames.length; paint(); }
    });
    window.addEventListener("evoshell:theme", () => paint());
    paint();
  } catch {
    status.textContent = "UNAVAILABLE";
  }
}

async function bootConditions() {
  const root = document.querySelector("[data-weather-page]");
  if (!(root instanceof HTMLElement)) return;
  const { lat, lon } = root.dataset;
  if (!lat || !lon) return;
  try {
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,relative_humidity_2m,precipitation&hourly=temperature_2m,precipitation,precipitation_probability&timezone=Europe%2FLondon`);
    const data = await res.json();
    if (!res.ok || !isRecord(data?.current)) throw new Error();
    const cur = data.current;
    setText(root.querySelector("[data-wx-temp]"), formatTemp(cur.temperature_2m));
    setText(root.querySelector("[data-wx-desc]"), weatherLabel(cur.weather_code));
    if (typeof cur.apparent_temperature === "number") setText(root.querySelector("[data-wx-feels]"), `feels ${formatTemp(cur.apparent_temperature)}`);
    if (typeof cur.wind_speed_10m === "number") setText(root.querySelector("[data-wx-wind]"), `${Math.round(cur.wind_speed_10m)} km/h ${compass(cur.wind_direction_10m)}`);
    if (typeof cur.relative_humidity_2m === "number") setText(root.querySelector("[data-wx-humidity]"), `${Math.round(cur.relative_humidity_2m)}%`);
    if (typeof cur.precipitation === "number") setText(root.querySelector("[data-wx-precip]"), `${cur.precipitation.toFixed(1)} mm`);
    const list = root.querySelector("[data-wx-hours]");
    if (list && isRecord(data.hourly) && Array.isArray(data.hourly.time)) {
      list.replaceChildren();
      const now = Date.now();
      let shown = 0;
      for (let i = 0; i < data.hourly.time.length && shown < 12; i++) {
        const stamp = Date.parse(data.hourly.time[i]);
        if (Number.isNaN(stamp) || stamp < now - 30 * 60 * 1000) continue;
        const li = document.createElement("li");
        li.className = "hour-item";
        const h = document.createElement("p");
        h.className = "font-pixel muted-xs";
        h.textContent = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", hour12: false }).format(new Date(stamp));
        const t = document.createElement("p");
        t.textContent = formatTemp(data.hourly.temperature_2m[i]);
        const r = document.createElement("p");
        r.className = "muted-xs";
        r.textContent = data.hourly.precipitation[i] > 0 ? `${data.hourly.precipitation[i].toFixed(1)}` : `${data.hourly.precipitation_probability[i]}%`;
        li.append(h, t, r);
        list.append(li);
        shown++;
      }
    }
  } catch {
    setText(root.querySelector("[data-wx-temp]"), "—");
    setText(root.querySelector("[data-wx-desc]"), "Unavailable");
  }
}

void bootRadar();
void bootConditions();
