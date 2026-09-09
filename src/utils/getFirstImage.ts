// Match ![](path), ![alt](path), <img src="path">, <video src="path">
const MEDIA_REGEX =
  /!\[[^\]]*\]\(([^)]+)\)|<img[^>]+src=["']([^"']+)["']|<video[^>]+src=["']([^"']+)["']/;
const VIDEO_EXT = /\.(mp4|webm|mov|m4v)(?:\?|#|$)/i;

export type FirstMedia = { src: string; kind: "image" | "video" };

export function getFirstMedia(body: string): FirstMedia | undefined {
  const match = body.match(MEDIA_REGEX);
  if (!match) return undefined;
  const src = (match[1] || match[2] || match[3])?.trim();
  if (!src) return undefined;
  const kind: FirstMedia["kind"] =
    Boolean(match[3]) || VIDEO_EXT.test(src) ? "video" : "image";
  return { src, kind };
}

export function getFirstImage(body: string): string | undefined {
  const media = getFirstMedia(body);
  if (media?.kind === "image") return media.src;
  return undefined;
}

export function resolveMediaUrl(src: string): string {
  if (src.startsWith("http") || src.startsWith("/")) return src;
  return `/${src}`;
}
