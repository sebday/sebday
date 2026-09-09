export type PlayBook = {
  id: string;
  title: string;
  author: string;
  kind: string;
  href: string;
  cover: string;
};

export type PlayBooksSnapshot = {
  capturedAt: string;
  books: PlayBook[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function stringField(
  value: Record<string, unknown>,
  key: string,
): string | undefined {
  const field = value[key];
  return typeof field === "string" ? field : undefined;
}

export function parsePlayBooksSnapshot(
  value: unknown,
): PlayBooksSnapshot | undefined {
  if (!isRecord(value)) return undefined;
  const capturedAt = stringField(value, "capturedAt");
  if (!capturedAt || !Array.isArray(value.books)) return undefined;

  const books: PlayBook[] = [];
  for (const item of value.books) {
    if (!isRecord(item)) continue;
    const id = stringField(item, "id");
    const title = stringField(item, "title");
    const author = stringField(item, "author");
    const kind = stringField(item, "kind");
    const href = stringField(item, "href");
    const cover = stringField(item, "cover");
    if (!id || !title || !href || !cover) continue;
    books.push({
      id,
      title,
      author: author ?? "",
      kind: kind ?? "ebook",
      href,
      cover,
    });
  }
  if (books.length === 0) return undefined;
  return { capturedAt, books };
}

export function topAuthors(books: PlayBook[], limit = 3): string[] {
  const counts = new Map<string, number>();
  for (const book of books) {
    if (!book.author) continue;
    counts.set(book.author, (counts.get(book.author) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([name]) => name);
}
