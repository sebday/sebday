export type HistoryMark = "origin" | "beat" | "now";

export type HistoryEntry = {
  age: number;
  text: string;
  mark: HistoryMark;
  href?: string;
};

export const HISTORY = [
  {
    age: 8,
    mark: "origin",
    text: "Gifted an Amiga A600 after my father's death. Became obsessed.",
  },
  { age: 10, mark: "beat", text: "Gifted a Psion 3a." },
  {
    age: 12,
    mark: "beat",
    text: "Bought an HTML book on holiday in Wales.",
  },
  { age: 13, mark: "beat", text: "Bought my first PC." },
  { age: 16, mark: "beat", text: "Installed Slackware." },
  {
    age: 17,
    mark: "beat",
    text: "Inherited £10k and built a dual-processor Athlon MP beast.",
  },
  {
    age: 18,
    mark: "beat",
    text: "Learnt PHP and did some work for local businesses.",
  },
  {
    age: 19,
    mark: "beat",
    text: "Spent a year partying at Brunel before dropping out.",
  },
  {
    age: 20,
    mark: "beat",
    text: "Built Status Fluid Power.",
    href: "https://day.marketing/assets/img/portfolio/sgs-2003-640w.webp",
  },
  {
    age: 23,
    mark: "beat",
    text: "Started at SGS and managed the site, among many roles.",
    href: "https://day.marketing/assets/img/portfolio/sgs-2009-640w.webp",
  },
  {
    age: 24,
    mark: "beat",
    text: "Got properly into AdWords as a revenue source.",
  },
  {
    age: 26,
    mark: "beat",
    text: "Built a Magento 1 site that did over £100m turnover.",
  },
  { age: 29, mark: "beat", text: "Met my wife." },
  {
    age: 30,
    mark: "beat",
    text: "Ran a team of 5 managing IT and marketing.",
  },
  { age: 31, mark: "beat", text: "Implemented ERP." },
  {
    age: 33,
    mark: "beat",
    text: "Networked a 77,000 sqft new-build office and warehouse.",
  },
  {
    age: 38,
    mark: "beat",
    text: "Assisted in the acquisition of SGS by Storskogen.",
  },
  {
    age: 39,
    mark: "beat",
    text: "Left SGS to start my own business.",
  },
  { age: 40, mark: "beat", text: "Ran a toy business for my wife." },
  {
    age: 42,
    mark: "now",
    text: "Full ricer. Hyprland, Arch, quad-monitor battle station. What I wanted at 8.",
  },
] as const satisfies readonly HistoryEntry[];

export function historyHref(
  entry: (typeof HISTORY)[number],
): string | undefined {
  return "href" in entry ? entry.href : undefined;
}

export const HEROES = [
  "Casey Muratori",
  "DHH",
  "The Primeagen",
  "Katharine Birbalsingh",
  "gingerBill",
  "Eric S. Raymond",
  "Palmer Luckey",
  "Elon Musk",
] as const;

export const SETUP = [
  "Arch Linux",
  "Hyprland",
  "Ghostty",
  "Bash",
  "Walker",
  "Obsidian",
] as const;

export function historySpan(entries: readonly HistoryEntry[]): {
  from: number;
  to: number;
  years: number;
} {
  const from = entries[0]?.age ?? 0;
  const to = entries[entries.length - 1]?.age ?? from;
  return { from, to, years: Math.max(0, to - from) };
}

