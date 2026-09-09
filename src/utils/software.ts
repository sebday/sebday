import type { CollectionEntry } from "astro:content";

/** Markdown lives under `content/blog/software/<section>/<pkg>.md` → id `software/<section>/<pkg>`. */
export const SOFTWARE_ID_PREFIX = "software/" as const;

const META_TAGS_LOWER = new Set([
  "software",
  "arch-repo",
  "aur",
  "others",
  "linux",
]);

/** Display labels for section folder slugs (matches packages.txt headings). */
const FOLDER_SLUG_LABEL_OVERRIDES: Record<string, string> = {
  hyprland: "Hyprland",
  aur: "AUR",
  desktop: "Desktop",
};

type BlogData = CollectionEntry<"blog">["data"] & {
  softwareCategory?: string;
};

/** Display order for `/software` groups (extra categories sort after these). */
export const SOFTWARE_CATEGORY_ORDER: string[] = [
  "Base",
  "Hyprland",
  "Desktop",
  "Theming",
  "Fonts",
  "Tools",
  "File Management",
  "Media",
  "Dev",
  "AUR",
];

export function isSoftwareId(id: string): boolean {
  return id.startsWith(SOFTWARE_ID_PREFIX);
}

export function isSoftwarePost(post: { id: string }): boolean {
  return isSoftwareId(post.id);
}

/** Hub index at `blog/software.md` — collection id `software`, URL `/software`. */
export const SOFTWARE_HUB_ID = "software" as const;

export function isSoftwareHubPost(post: { id: string }): boolean {
  return post.id === SOFTWARE_HUB_ID;
}

export function isAboutPost(post: { id: string }): boolean {
  return post.id === "about";
}

/** Blog posts only — excludes package posts under `software/…`, the hub note `software`, and /about. */
export function blogPostsOnly<T extends { id: string }>(posts: T[]): T[] {
  return posts.filter(
    p => !isSoftwareId(p.id) && !isSoftwareHubPost(p) && !isAboutPost(p)
  );
}

/** Turn `media`, `file-management`, etc. into section titles for grouping. */
export function folderSlugToCategoryLabel(folderSlug: string): string {
  const key = folderSlug.toLowerCase();
  const override = FOLDER_SLUG_LABEL_OVERRIDES[key];
  if (override) return override;
  return folderSlug
    .split("-")
    .filter(Boolean)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

/**
 * Section for `/software` grouping: nested path `software/<folder>/pkg`, optional
 * legacy `softwareCategory` frontmatter, or flat `software/pkg` + tags.
 */
export function softwareCategoryLabel(
  post: CollectionEntry<"blog">
): string {
  const fm = (post.data as BlogData).softwareCategory?.trim();
  if (fm) return fm;

  const parts = post.id.split("/").filter(Boolean);
  if (parts[0] === "software" && parts.length >= 3) {
    return folderSlugToCategoryLabel(parts[1]);
  }

  for (const tag of post.data.tags) {
    const lower = tag.toLowerCase();
    if (!META_TAGS_LOWER.has(lower)) return tag;
  }
  return "Other";
}

export function compareSoftwareCategories(a: string, b: string): number {
  const ia = SOFTWARE_CATEGORY_ORDER.indexOf(a);
  const ib = SOFTWARE_CATEGORY_ORDER.indexOf(b);
  const ha = ia === -1 ? Infinity : ia;
  const hb = ib === -1 ? Infinity : ib;
  if (ha !== hb) return ha - hb;
  return a.localeCompare(b);
}

/** Curated edges for the diagram (both package names must exist on the site). */
export const SOFTWARE_GRAPH_EDGES: readonly (readonly [string, string])[] = [
  ["hyprland", "hyprland-protocols"],
  ["hyprland", "xorg-xwayland"],
  ["hyprland", "waybar"],
  ["hyprland", "hyprpaper"],
  ["pipewire", "alsa-utils"],
  ["pipewire", "wiremix"],
  ["thunar", "gvfs"],
  ["git", "lazygit"],
  ["python", "mise"],
  ["sassc", "librsvg"],
];
