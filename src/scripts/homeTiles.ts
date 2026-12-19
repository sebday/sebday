import {
  formatTemp,
  isRecord,
  readJson,
  weatherLabel,
} from "@/utils/weather";
import {
  cellTooltip,
  contributionLevel,
  contributionsUrl,
  last30FromCounts,
  parseContributions,
} from "@/utils/githubContrib";

function textTarget(root: Element, selector: string): HTMLElement | undefined {
  const el = root.querySelector(selector);
  if (el instanceof HTMLElement) return el;
  return undefined;
}

function setText(root: Element, selector: string, value: string) {
  const el = textTarget(root, selector);
  if (el) el.textContent = value;
}

async function loadWeather() {
  const root = document.querySelector("[data-home-weather]");
  if (!(root instanceof HTMLElement)) return;

  const lat = root.dataset.lat;
  const lon = root.dataset.lon;
  if (!lat || !lon) {
    setText(root, "[data-weather-temp]", "—");
    setText(root, "[data-weather-desc]", "Unavailable");
    return;
  }

  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${encodeURIComponent(lat)}` +
    `&longitude=${encodeURIComponent(lon)}` +
    `&current=temperature_2m,weather_code`;

  try {
    const res = await fetch(url);
    const data = await readJson(res);
    if (!res.ok || !isRecord(data) || !isRecord(data.current)) {
      throw new Error("bad weather payload");
    }
    const temp = data.current.temperature_2m;
    const code = data.current.weather_code;
    if (typeof temp !== "number" || typeof code !== "number") {
      throw new Error("bad weather fields");
    }
    setText(root, "[data-weather-temp]", formatTemp(temp));
    setText(root, "[data-weather-desc]", weatherLabel(code));
  } catch {
    setText(root, "[data-weather-temp]", "—");
    setText(root, "[data-weather-desc]", "Unavailable");
  }
}

function nowStatusLabel(state: string, updatedAt: string): string {
  const then = Date.parse(updatedAt);
  const stale = Number.isNaN(then) || Date.now() - then > 90_000;
  if (state === "paused") return stale ? "Last played" : "Paused";
  if (state !== "playing" || stale) return "Last played";
  return "Playing";
}

async function loadNowPlaying() {
  const root = document.querySelector("[data-home-now]");
  if (!(root instanceof HTMLElement)) return;

  const endpoint = root.dataset.nowUrl;
  if (!endpoint) return;

  try {
    const res = await fetch(`${endpoint}/now`);
    const data = await readJson(res);
    if (!res.ok || !isRecord(data)) {
      throw new Error("bad now-playing payload");
    }
    const title = typeof data.title === "string" ? data.title : "";
    const artist = typeof data.artist === "string" ? data.artist : "";
    const state = typeof data.state === "string" ? data.state : "stopped";
    const updatedAt = typeof data.updated_at === "string" ? data.updated_at : "";
    if (!title) {
      setText(root, "[data-now-status]", "Nothing playing");
      return;
    }
    setText(root, "[data-now-status]", nowStatusLabel(state, updatedAt));
    setText(root, "[data-now-track]", title);
    setText(root, "[data-now-artist]", artist);

    const art = textTarget(root, "[data-now-art]");
    if (art instanceof HTMLImageElement && data.has_art === true) {
      const bust = encodeURIComponent(updatedAt || String(Date.now()));
      art.src = `${endpoint}/art?t=${bust}`;
      art.classList.remove("hidden");
    }
  } catch {
    setText(root, "[data-now-status]", "Unavailable");
  }
}

type GithubEvent = {
  type: string;
  created_at: string;
  repo: { name: string };
};

function isGithubEvent(value: unknown): value is GithubEvent {
  if (!isRecord(value)) return false;
  if (typeof value.type !== "string") return false;
  if (typeof value.created_at !== "string") return false;
  if (!isRecord(value.repo) || typeof value.repo.name !== "string")
    return false;
  return true;
}

function describeGithubEvent(type: string, repo: string): string {
  switch (type) {
    case "PushEvent":
      return `Pushed to ${repo}`;
    case "CreateEvent":
      return `Created ${repo}`;
    case "WatchEvent":
      return `Starred ${repo}`;
    case "ForkEvent":
      return `Forked ${repo}`;
    case "IssuesEvent":
      return `Issue on ${repo}`;
    case "IssueCommentEvent":
      return `Commented on ${repo}`;
    case "PullRequestEvent":
      return `PR on ${repo}`;
    case "PullRequestReviewEvent":
      return `Reviewed ${repo}`;
    case "ReleaseEvent":
      return `Released ${repo}`;
    case "PublicEvent":
      return `Open sourced ${repo}`;
    default:
      return `${type.replace(/Event$/, "")} on ${repo}`;
  }
}

function relativeTime(iso: string): string {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "";
  const deltaSec = Math.round((then - Date.now()) / 1000);
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  const abs = Math.abs(deltaSec);
  if (abs < 60) return rtf.format(deltaSec, "second");
  if (abs < 3600) return rtf.format(Math.round(deltaSec / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(deltaSec / 3600), "hour");
  if (abs < 86400 * 30) return rtf.format(Math.round(deltaSec / 86400), "day");
  return rtf.format(Math.round(deltaSec / (86400 * 30)), "month");
}

async function loadGithubDots() {
  const root = document.querySelector("[data-home-github]");
  if (!(root instanceof HTMLElement)) return;
  const user = root.dataset.user;
  const track = textTarget(root, "[data-github-dots]");
  if (!user || !track) return;

  try {
    const res = await fetch(contributionsUrl(user));
    const data = await readJson(res);
    if (!res.ok) throw new Error("bad contrib payload");
    const days = last30FromCounts(parseContributions(data));
    track.replaceChildren();
    for (const day of days) {
      const cell = document.createElement("span");
      cell.dataset.ghLevel = String(contributionLevel(day.count));
      cell.title = cellTooltip(day.date, day.count);
      track.append(cell);
    }
  } catch {
    track.replaceChildren();
  }
}

async function loadGithub() {
  const root = document.querySelector("[data-home-github]");
  if (!(root instanceof HTMLElement)) return;

  const user = root.dataset.user;
  const list = textTarget(root, "[data-github-list]");
  if (!user || !list) return;

  const url = `https://api.github.com/users/${encodeURIComponent(user)}/events/public?per_page=5`;

  try {
    const res = await fetch(url, {
      headers: { Accept: "application/vnd.github+json" },
    });
    const data = await readJson(res);
    if (!res.ok || !Array.isArray(data)) {
      throw new Error("bad github payload");
    }
    const events = data.filter(isGithubEvent).slice(0, 5);
    if (events.length === 0) {
      list.replaceChildren();
      const empty = document.createElement("li");
      empty.className = "text-foreground/60";
      empty.textContent = "No public events";
      list.append(empty);
      return;
    }
    list.replaceChildren();
    for (const event of events) {
      const li = document.createElement("li");
      const label = document.createElement("span");
      label.textContent = describeGithubEvent(event.type, event.repo.name);
      const time = document.createElement("span");
      time.className = "ms-2 text-foreground/60";
      time.textContent = relativeTime(event.created_at);
      li.append(label, time);
      list.append(li);
    }
  } catch {
    list.replaceChildren();
    const err = document.createElement("li");
    err.className = "text-foreground/60";
    err.textContent = "Unavailable";
    list.append(err);
  }
}

let clockTimer: ReturnType<typeof setInterval> | undefined;

function tickClock(root: HTMLElement) {
  const tz = root.dataset.tz;
  if (!tz) return;

  const now = new Date();
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(now);
  const date = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(now);

  setText(root, "[data-clock-time]", time);
  setText(root, "[data-clock-date]", date);
}

function startClock() {
  if (clockTimer !== undefined) {
    clearInterval(clockTimer);
    clockTimer = undefined;
  }

  const root = document.querySelector("[data-home-clock]");
  if (!(root instanceof HTMLElement)) return;

  tickClock(root);
  clockTimer = setInterval(() => tickClock(root), 1000);
}

function bootHomeTiles() {
  startClock();
  void loadWeather();
  void loadNowPlaying();
  void loadGithub();
  void loadGithubDots();
}

document.addEventListener("astro:page-load", bootHomeTiles);
