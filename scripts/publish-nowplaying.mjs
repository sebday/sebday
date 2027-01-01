#!/usr/bin/env node
import { createConnection } from "node:net";
import { readFile, stat } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";

const socketPath =
  process.env.EVOPLAYER_SOCKET ||
  `${process.env.XDG_RUNTIME_DIR || `/run/user/${process.getuid?.() || 1000}`}/evoplayer.sock`;
const endpoint = (process.env.NOW_PUBLISH_URL || "").replace(/\/+$/, "");
const token = process.env.NOW_PUBLISH_TOKEN || "";
const once = process.argv.includes("--once");
const heartbeatMs = 45_000;
const fetchTimeoutMs = 10_000;
const maxArtBytes = 2 * 1024 * 1024;

function log(message) {
  process.stdout.write(`${message}\n`);
}

function isRecord(value) {
  return typeof value === "object" && value !== null;
}

function asString(value) {
  return typeof value === "string" ? value : "";
}

function asNumber(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function publicNow(status) {
  const state = asString(status.state);
  return {
    state: state === "playing" || state === "paused" || state === "stopped" ? state : "stopped",
    title: asString(status.title),
    artist: asString(status.artist),
    album: asString(status.album),
    genre: asString(status.genre),
    duration: asNumber(status.duration),
    updated_at: new Date().toISOString(),
    has_art: false,
  };
}

function fingerprint(status) {
  return [
    asString(status.state),
    asString(status.path),
    asString(status.title),
    asString(status.artist),
    asString(status.art),
  ].join("\0");
}

async function putJson(url, body) {
  const res = await fetch(url, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(fetchTimeoutMs),
  });
  if (!res.ok) {
    throw new Error(`PUT ${url} failed (${res.status})`);
  }
}

async function putArt(url, bytes, type) {
  const res = await fetch(url, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": type,
    },
    body: bytes,
    signal: AbortSignal.timeout(fetchTimeoutMs),
  });
  if (!res.ok) {
    throw new Error(`PUT ${url} failed (${res.status})`);
  }
}

function sniffArtType(bytes) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 8 &&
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
  return "";
}

function isSafeEndpoint(raw) {
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return false;
  }
  if (parsed.protocol === "https:") return true;
  return (
    parsed.protocol === "http:" &&
    (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
  );
}

let lastArtPath = "";

async function publish(status) {
  const payload = publicNow(status);
  const artPath = asString(status.art);
  if (artPath && artPath === lastArtPath) {
    payload.has_art = true;
  } else if (artPath) {
    try {
      const info = await stat(artPath);
      if (!info.isFile() || info.size === 0 || info.size > maxArtBytes) {
        payload.has_art = false;
        lastArtPath = "";
      } else {
        const bytes = await readFile(artPath);
        const type = sniffArtType(bytes);
        if (type && bytes.length > 0 && bytes.length <= maxArtBytes) {
          await putArt(`${endpoint}/art`, bytes, type);
          payload.has_art = true;
          lastArtPath = artPath;
        } else {
          payload.has_art = false;
          lastArtPath = "";
        }
      }
    } catch {
      payload.has_art = false;
      lastArtPath = "";
    }
  } else {
    lastArtPath = "";
  }
  await putJson(`${endpoint}/now`, payload);
  log(`published ${payload.state} ${payload.artist} — ${payload.title}`.trim());
}

function connectSocket() {
  return new Promise((resolve, reject) => {
    const sock = createConnection(socketPath);
    sock.once("connect", () => resolve(sock));
    sock.once("error", reject);
  });
}

function ipcClient(sock) {
  let nextId = 1;
  let buffer = "";
  const pending = new Map();
  const listeners = new Set();

  sock.setEncoding("utf8");
  sock.on("data", chunk => {
    buffer += chunk;
    let newline;
    while ((newline = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (!line) continue;
      let msg;
      try {
        msg = JSON.parse(line);
      } catch {
        continue;
      }
      if (!isRecord(msg)) continue;
      if (typeof msg.id === "number" && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.ok === false) {
          reject(new Error(asString(msg.error) || "ipc error"));
        } else {
          resolve(msg.data);
        }
        continue;
      }
      if (typeof msg.event === "string") {
        for (const listener of listeners) listener(msg);
      }
    }
  });

  sock.on("close", () => {
    for (const { reject } of pending.values()) {
      reject(new Error("socket closed"));
    }
    pending.clear();
  });

  function call(method, params) {
    const id = nextId++;
    const payload = { id, method };
    if (params !== undefined) payload.params = params;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      sock.write(`${JSON.stringify(payload)}\n`);
    });
  }

  function onEvent(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  return { call, onEvent };
}

async function runOnce() {
  const sock = await connectSocket();
  const ipc = ipcClient(sock);
  const status = await ipc.call("state.get");
  sock.end();
  if (!isRecord(status)) throw new Error("empty status");
  await publish(status);
}

async function runWatch() {
  let last = "";
  let lastPublish = 0;

  while (true) {
    let sock;
    try {
      sock = await connectSocket();
      const ipc = ipcClient(sock);
      await ipc.call("state.subscribe");
      const initial = await ipc.call("state.get");
      if (isRecord(initial)) {
        last = fingerprint(initial);
        await publish(initial);
        lastPublish = Date.now();
      }

      let latest = isRecord(initial) ? initial : undefined;
      await new Promise((resolve, reject) => {
        const heartbeatTimer = setInterval(() => {
          if (!isRecord(latest)) return;
          const liveState = asString(latest.state);
          if (liveState !== "playing" && liveState !== "paused") return;
          if (Date.now() - lastPublish < heartbeatMs) return;
          lastPublish = Date.now();
          void publish(latest).catch(error => {
            log(error instanceof Error ? error.message : String(error));
          });
        }, 15_000);
        const stop = () => clearInterval(heartbeatTimer);
        ipc.onEvent(msg => {
          if (msg.event !== "state" || !isRecord(msg.data)) return;
          latest = msg.data;
          const next = fingerprint(msg.data);
          if (next === last) return;
          last = next;
          lastPublish = Date.now();
          void publish(msg.data).catch(error => {
            log(error instanceof Error ? error.message : String(error));
          });
        });
        sock.on("close", () => {
          stop();
          resolve();
        });
        sock.on("error", error => {
          stop();
          reject(error);
        });
      });
    } catch (error) {
      log(error instanceof Error ? error.message : String(error));
    } finally {
      sock?.destroy();
    }
    if (once) return;
    await sleep(2000);
  }
}

if (!endpoint || !token) {
  process.stderr.write("NOW_PUBLISH_URL and NOW_PUBLISH_TOKEN are required\n");
  process.exit(1);
}
if (!isSafeEndpoint(endpoint)) {
  process.stderr.write("NOW_PUBLISH_URL must use https:// (or http://localhost)\n");
  process.exit(1);
}

try {
  if (once) {
    await runOnce();
  } else {
    await runWatch();
  }
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
}
