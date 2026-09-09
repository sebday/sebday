const NOW_KEY = "now";
const ART_KEY = "art";
const ART_TYPE_KEY = "art_type";
const MAX_ART_BYTES = 2 * 1024 * 1024;
const ALLOWED_ORIGINS = new Set([
  "https://sebday.dev",
  "https://www.sebday.dev",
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function corsHeaders(request: Request): Headers {
  const headers = new Headers();
  const origin = request.headers.get("Origin");
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Vary", "Origin");
  }
  headers.set("Access-Control-Allow-Methods", "GET, PUT, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
  headers.set("Access-Control-Max-Age", "86400");
  return headers;
}

function json(
  request: Request,
  data: unknown,
  status = 200,
  cache = "no-store",
): Response {
  const headers = corsHeaders(request);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", cache);
  return new Response(JSON.stringify(data), { status, headers });
}

function empty(request: Request, status: number): Response {
  return new Response(null, { status, headers: corsHeaders(request) });
}

function text(request: Request, body: string, status: number): Response {
  const headers = corsHeaders(request);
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

function asNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function parseNow(value: unknown): NowRecord | undefined {
  if (!isRecord(value)) return undefined;
  const state = asString(value.state);
  if (!STATES.has(state)) return undefined;
  const updated = asString(value.updated_at);
  if (!updated) return undefined;
  return {
    state,
    title: asString(value.title),
    artist: asString(value.artist),
    album: asString(value.album),
    genre: asString(value.genre),
    duration: asNumber(value.duration),
    updated_at: updated,
    has_art: value.has_art === true,
  };
}

async function putNow(request: Request, env: Env): Promise<Response> {
  if (!(await authorize(request, env))) {
    return text(request, "Unauthorized", 401);
  }
  if (!env.PUBLISH_TOKEN) {
    return text(request, "Publish token is not configured", 503);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return text(request, "Invalid JSON", 400);
  }

  const record = parseNow(body);
  if (!record) return text(request, "Invalid now-playing payload", 400);

  await env.NOW.put(NOW_KEY, JSON.stringify(record));
  if (!record.has_art) {
    await Promise.all([env.NOW.delete(ART_KEY), env.NOW.delete(ART_TYPE_KEY)]);
  }
  return json(request, { ok: true });
}

async function putArt(request: Request, env: Env): Promise<Response> {
  if (!(await authorize(request, env))) {
    return text(request, "Unauthorized", 401);
  }

  const type = request.headers.get("Content-Type") ?? "";
  if (!type.startsWith("image/jpeg") && !type.startsWith("image/png")) {
    return text(request, "Unsupported art type", 415);
  }

  const bytes = await request.arrayBuffer();
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_ART_BYTES) {
    return text(request, "Art must be between 1 byte and 2MiB", 413);
  }

  await Promise.all([
    env.NOW.put(ART_KEY, bytes),
    env.NOW.put(ART_TYPE_KEY, type.split(";")[0] ?? "image/jpeg"),
  ]);
  return json(request, { ok: true });
}

async function getNow(request: Request, env: Env): Promise<Response> {
  const value = await env.NOW.get(NOW_KEY, { type: "json" });
  const record = parseNow(value);
  if (!record) return json(request, { state: "stopped" }, 200, "public, max-age=10");
  return json(request, record, 200, "public, max-age=10");
}

async function getArt(request: Request, env: Env): Promise<Response> {
  const [bytes, type] = await Promise.all([
    env.NOW.get(ART_KEY, { type: "arrayBuffer" }),
    env.NOW.get(ART_TYPE_KEY),
  ]);
  if (!bytes) return empty(request, 204);

  const headers = corsHeaders(request);
  headers.set("Content-Type", type || "image/jpeg");
  headers.set("Cache-Control", "public, max-age=30");
  return new Response(bytes, { status: 200, headers });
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
