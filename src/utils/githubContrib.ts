import { isRecord } from "./weather";

export type ContribDay = {
  date: string;
  count: number;
};

const DAYS = 30;

export function contributionLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count >= 30) return 4;
  if (count >= 18) return 3;
  if (count >= 10) return 2;
  if (count >= 1) return 1;
  return 0;
}

function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function shiftIso(iso: string, days: number): string | undefined {
  const [year, month, day] = iso.split("-");
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) {
    return undefined;
  }
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = String(dt.getUTCFullYear());
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function londonIso(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(
    now,
  );
}

export function lastDays(today: string, count = DAYS): ContribDay[] {
  const days: ContribDay[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const date = shiftIso(today, -i);
    if (date) days.push({ date, count: 0 });
  }
  return days;
}

export function parseContributions(value: unknown): Map<string, number> {
  const counts = new Map<string, number>();
  if (!isRecord(value) || !Array.isArray(value.contributions)) return counts;
  for (const item of value.contributions) {
    if (!isRecord(item)) continue;
    const date = item.date;
    const count = item.count;
    if (typeof date !== "string" || !isIsoDate(date)) continue;
    if (typeof count !== "number" || !Number.isFinite(count) || count < 0) {
      continue;
    }
    counts.set(date, Math.round(count));
  }
  return counts;
}

export function last30FromCounts(
  counts: Map<string, number>,
  today = londonIso(),
): ContribDay[] {
  const days = lastDays(today);
  for (const day of days) {
    day.count = counts.get(day.date) ?? 0;
  }
  return days;
}

export function cellTooltip(date: string, count: number): string {
  const [year, month, day] = date.split("-");
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) {
    return `${count} contributions`;
  }
  const label = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const noun = count === 1 ? "contribution" : "contributions";
  return `${label} · ${count} ${noun}`;
}

export function contributionsUrl(user: string): string {
  return `https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(user)}?y=last`;
}
