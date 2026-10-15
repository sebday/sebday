#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const outPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "src",
  "data",
  "fastfetch.json"
);

function run(cmd, args) {
  try {
    return execFileSync(cmd, args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
}

function isRecord(value) {
  return typeof value === "object" && value !== null;
}

function stripMarks(name) {
  return name.replaceAll("(R)", "").replaceAll("(TM)", "").replaceAll(/\s+/g, " ").trim();
}

function firstString(value) {
  return typeof value === "string" && value.length > 0 ? value : "";
}

function readFastfetch() {
  const raw = run("fastfetch", [
    "-c",
    "none",
    "-l",
    "none",
    "--format",
    "json",
    "-s",
    "host:cpu:gpu:display:kernel:wm:packages",
  ]);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function moduleResult(modules, type) {
  const match = modules.find(
    item => isRecord(item) && item.type === type && "result" in item
  );
  return isRecord(match) ? match.result : undefined;
}

function hostLine(result) {
  if (!isRecord(result)) return "";
  const vendor = firstString(result.vendor)
    .replace(/\s*Inc\.?$/i, "")
    .trim();
  const name = firstString(result.name);
  return [vendor, name].filter(Boolean).join(" ");
}

function cpuLine(result) {
  if (!isRecord(result)) return "";
  const name = stripMarks(firstString(result.cpu));
  const cores = isRecord(result.cores) ? result.cores : undefined;
  const physical = cores && typeof cores.physical === "number" ? cores.physical : 0;
  const logical = cores && typeof cores.logical === "number" ? cores.logical : 0;
  if (!name) return "";
  if (physical > 0 && logical > 0) return `${name} (${physical}c/${logical}t)`;
  return name;
}

function gpuLine(result) {
  if (!Array.isArray(result)) return "";
  const names = [];
  for (const gpu of result) {
    if (!isRecord(gpu)) continue;
    const name = firstString(gpu.name);
    if (name) names.push(name);
  }
  return names.join(", ");
}

function displayLine(result) {
  if (!Array.isArray(result)) return "";
  const counts = new Map();
  for (const display of result) {
    if (!isRecord(display) || !isRecord(display.output)) continue;
    const width = display.output.width;
    const height = display.output.height;
    if (typeof width !== "number" || typeof height !== "number") continue;
    const key = `${width}×${height}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([res, count]) => (count > 1 ? `${res} ×${count}` : res))
    .join(", ");
}

function kernelLine(result) {
  if (!isRecord(result)) return "";
  const name = firstString(result.name);
  const release = firstString(result.release);
  return [name, release].filter(Boolean).join(" ");
}

function wmLine(result) {
  if (!isRecord(result)) return "";
  const name = firstString(result.prettyName) || firstString(result.processName);
  const version = firstString(result.version);
  return [name, version].filter(Boolean).join(" ");
}

function packagesFromFastfetch(result) {
  if (!isRecord(result)) return "";
  const pacman = typeof result.pacman === "number" ? result.pacman : 0;
  if (pacman > 0) return `${pacman} pacman`;
  const all = typeof result.all === "number" ? result.all : 0;
  return all > 0 ? `${all} packages` : "";
}

function osLine() {
  const version = run("omarchy-version", []);
  const channel = run("omarchy-version-channel", []);
  if (version) {
    const short = version.match(/^\d+\.\d+\.\d+/)?.[0] ?? version;
    return channel ? `Omarchy ${short} (${channel})` : `Omarchy ${short}`;
  }
  return run("fastfetch-hyprdots", ["os"]);
}

function themeLine() {
  return (
    run("omarchy-theme-current", []) || run("fastfetch-hyprdots", ["theme"])
  );
}

function packagesLine(fallback) {
  const hypr = run("fastfetch-hyprdots", ["packages"]);
  return hypr || fallback;
}

const modules = readFastfetch();
const snapshot = {
  capturedAt: new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/London",
  }).format(new Date()),
  host: hostLine(moduleResult(modules, "Host")),
  cpu: cpuLine(moduleResult(modules, "CPU")),
  gpu: gpuLine(moduleResult(modules, "GPU")),
  displays: displayLine(moduleResult(modules, "Display")),
  os: osLine(),
  kernel: kernelLine(moduleResult(modules, "Kernel")),
  wm: wmLine(moduleResult(modules, "WM")),
  packages: packagesLine(packagesFromFastfetch(moduleResult(modules, "Packages"))),
  theme: themeLine(),
};

if (!snapshot.host && !snapshot.cpu) {
  process.stderr.write("fastfetch produced no host/cpu data\n");
  process.exit(1);
}

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, `${JSON.stringify(snapshot, null, 2)}\n`);
process.stdout.write(`wrote ${outPath}\n`);
