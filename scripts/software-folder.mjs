/**
 * Section headings from packages.txt → vault folder names (e.g. `Media` → `media`).
 */
export function categoryTitleToDir(title) {
  return title
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "");
}
