const NOW_KEY = "now";
const ART_KEY = "art";
const ART_TYPE_KEY = "art_type";
const MAX_NOW_BYTES = 16 * 1024;
const MAX_ART_BYTES = 2 * 1024 * 1024;
const CACHE_MS = 60_000;
const MIN_CACHE_MS = 10_000;
// The homepage shows "Playing" only while updated_at is under 90s old, so a
// playing record is re-read before it would look stale.
const LIVE_MS = 80_000;
const PROD_ORIGINS = new Set([
  "https://sebday.dev",
  "https://www.sebday.dev",
]);
const DEV_ORIGINS = new Set([
  "http://localhost:4322",
  "http://127.0.0.1:4322",
]);

const STATES = new Set(["playing", "paused", "stopped"]);

type NowRecord = {
  state: string;
  title: string;
  artist: string;
  album: string;
  genre: string;
  duration: number;
  updated_at: string;
  has_art: boolean;
};

type Art = { bytes: ArrayBuffer | null; type: string | null; track: string };

// Per isolate: each one reads KV at most about once a minute, however many visitors it serves.
let nowCache: { record: NowRecord | undefined; until: number } | undefined;
let artCache: { art: Art; until: number } | undefined;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isAllowedOrigin(request: Request, origin: string): boolean {
  if (PROD_ORIGINS.has(origin)) return true;
  const host = new URL(request.url).hostname;
  return (host === "localhost" || host === "127.0.0.1") && DEV_ORIGINS.has(origin);
}

function baseHeaders(request: Request): Headers {
  const headers = new Headers();
  const origin = request.headers.get("Origin");
  if (origin && isAllowedOrigin(request, origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
  }
  headers.set("Vary", "Origin");
  headers.set("Access-Control-Allow-Methods", "GET, OPTIONS");
  headers.set("Access-Control-Max-Age", "86400");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Content-Security-Policy", "default-src 'none'");
  return headers;
}

function json(
  request: Request,
  data: unknown,
  status = 200,
  cache = "no-store",
): Response {
  const headers = baseHeaders(request);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", cache);
  return new Response(JSON.stringify(data), { status, headers });
}

function empty(request: Request, status: number): Response {
  return new Response(null, { status, headers: baseHeaders(request) });
}

function text(request: Request, body: string, status: number): Response {
  const headers = baseHeaders(request);
  headers.set("Content-Type", "text/plain; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  return new Response(body, { status, headers });
}

async function tokenMatches(
  provided: string,
  expected: string,
): Promise<boolean> {
  const encoder = new TextEncoder();
  const left = new Uint8Array(
    await crypto.subtle.digest("SHA-256", encoder.encode(provided)),
  );
  const right = new Uint8Array(
    await crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  );
  if (left.byteLength !== right.byteLength) return false;
  let diff = 0;
  for (let i = 0; i < left.byteLength; i++) {
    diff |= left[i] ^ right[i];
  }
  return diff === 0;
}

async function authorize(request: Request, env: Env): Promise<boolean> {
  const expected = env.PUBLISH_TOKEN;
  if (!expected) return false;
  const header = request.headers.get("Authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return false;
  return tokenMatches(token, expected);
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value.slice(0, 400) : fallback;
}

function asDuration(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : 0;
}

function sniffArtType(bytes: Uint8Array): "image/jpeg" | "image/png" | undefined {
  if (
    bytes.byteLength >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "image/jpeg";
  }
  if (
    bytes.byteLength >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  return undefined;
}

function contentLengthExceeds(request: Request, limit: number): boolean {
  const raw = request.headers.get("Content-Length");
  if (!raw) return false;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > limit;
}

function parseNow(value: unknown): NowRecord | undefined {
  if (!isRecord(value)) return undefined;
  const state = asString(value.state);
  if (!STATES.has(state)) return undefined;
  const updated = asString(value.updated_at);
  if (!updated || !Number.isFinite(Date.parse(updated))) return undefined;
  return {
    state,
    title: asString(value.title),
    artist: asString(value.artist),
    album: asString(value.album),
    genre: asString(value.genre),
    duration: asDuration(value.duration),
    updated_at: updated,
    has_art: value.has_art === true,
  };
}

async function putNow(request: Request, env: Env): Promise<Response> {
  if (!(await authorize(request, env))) {
    return text(request, "Unauthorized", 401);
  }
  if (contentLengthExceeds(request, MAX_NOW_BYTES)) {
    return text(request, "Payload too large", 413);
  }

  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).byteLength > MAX_NOW_BYTES) {
    return text(request, "Payload too large", 413);
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return text(request, "Invalid JSON", 400);
  }

  const record = parseNow(body);
  if (!record) return text(request, "Invalid now-playing payload", 400);

  await env.NOW.put(NOW_KEY, JSON.stringify(record));
  if (!record.has_art) {
    await Promise.all([env.NOW.delete(ART_KEY), env.NOW.delete(ART_TYPE_KEY)]);
  }
  const at = Date.now();
  nowCache = { record, until: nowExpiry(record, at) };
  if (!record.has_art) {
    artCache = { art: { bytes: null, type: null, track: trackKey(record) }, until: at + CACHE_MS };
  }
  return json(request, { ok: true });
}

async function putArt(request: Request, env: Env): Promise<Response> {
  if (!(await authorize(request, env))) {
    return text(request, "Unauthorized", 401);
  }

  const mediaType =
    (request.headers.get("Content-Type") ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
  if (mediaType !== "image/jpeg" && mediaType !== "image/png") {
    return text(request, "Unsupported art type", 415);
  }
  if (contentLengthExceeds(request, MAX_ART_BYTES)) {
    return text(request, "Art must be between 1 byte and 2MiB", 413);
  }

  const bytes = await request.arrayBuffer();
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_ART_BYTES) {
    return text(request, "Art must be between 1 byte and 2MiB", 413);
  }

  const detected = sniffArtType(new Uint8Array(bytes));
  if (!detected || detected !== mediaType) {
    return text(request, "Unsupported art type", 415);
  }

  await Promise.all([
    env.NOW.put(ART_KEY, bytes),
    env.NOW.put(ART_TYPE_KEY, detected),
  ]);
  artCache = undefined;
  return json(request, { ok: true });
}

function trackKey(record: NowRecord | undefined): string {
  return record ? `${record.title}\0${record.artist}` : "";
}

function nowExpiry(record: NowRecord | undefined, at: number): number {
  let ttl = CACHE_MS;
  if (record?.state === "playing") {
    const age = at - Date.parse(record.updated_at);
    if (Number.isFinite(age) && age < LIVE_MS) {
      ttl = Math.min(ttl, Math.max(MIN_CACHE_MS, LIVE_MS - age));
    }
  }
  return at + ttl;
}

function browserCache(until: number): string {
  const seconds = Math.max(0, Math.ceil((until - Date.now()) / 1000));
  return `public, max-age=${seconds}`;
}

async function currentNow(env: Env): Promise<{ record: NowRecord | undefined; until: number }> {
  if (nowCache && Date.now() < nowCache.until) return nowCache;
  const record = parseNow(await env.NOW.get(NOW_KEY, { type: "json" }));
  nowCache = { record, until: nowExpiry(record, Date.now()) };
  return nowCache;
}

async function getNow(request: Request, env: Env): Promise<Response> {
  const { record, until } = await currentNow(env);
  return json(request, record ?? { state: "stopped" }, 200, browserCache(until));
}

async function getArt(request: Request, env: Env): Promise<Response> {
  const track = nowCache ? trackKey(nowCache.record) : undefined;
  const fresh =
    artCache &&
    Date.now() < artCache.until &&
    (track === undefined || artCache.art.track === track);
  if (!fresh) {
    const [bytes, type] = await Promise.all([
      env.NOW.get(ART_KEY, { type: "arrayBuffer" }),
      env.NOW.get(ART_TYPE_KEY),
    ]);
    artCache = {
      art: { bytes, type, track: track ?? "" },
      until: Date.now() + CACHE_MS,
    };
  }
  const { art, until } = artCache!;
  if (!art.bytes) return empty(request, 204);

  const headers = baseHeaders(request);
  const safeType =
    art.type === "image/png" || art.type === "image/jpeg"
      ? art.type
      : "image/jpeg";
  headers.set("Content-Type", safeType);
  headers.set("Cross-Origin-Resource-Policy", "cross-origin");
  headers.set("Cache-Control", browserCache(until));
  return new Response(art.bytes.slice(0), { status: 200, headers });
}

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    try {
      if (request.method === "OPTIONS") {
        return empty(request, 204);
      }
      if (path === "/now" && request.method === "GET") {
        return getNow(request, env);
      }
      if (path === "/now" && request.method === "PUT") {
        return putNow(request, env);
      }
      if (path === "/art" && request.method === "GET") {
        return getArt(request, env);
      }
      if (path === "/art" && request.method === "PUT") {
        return putArt(request, env);
      }
      return text(request, "Not found", 404);
    } catch (error) {
      console.error(
        JSON.stringify({
          message: "now-playing request failed",
          path,
          error: error instanceof Error ? error.message : String(error),
        }),
      );
      return text(request, "Internal error", 500);
    }
  },
} satisfies ExportedHandler<Env>;
