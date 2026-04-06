// Match ![](path), ![alt](path), <img src="path">
const IMG_REGEX = /!\[[^\]]*\]\(([^)]+)\)|<img[^>]+src=["']([^"']+)["']/;

export function getFirstImage(body: string): string | undefined {
  const match = body.match(IMG_REGEX);
  return match ? (match[1] || match[2]).trim() : undefined;
}
