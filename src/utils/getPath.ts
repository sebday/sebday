type PostLike = { id: string };

/** /YYYY/MM/YYYY-MM-DD-slug → /YYYY/MM/DD-slug */
export function toShortSlug(id: string): string {
  return id.replace(/^(\d{4}\/\d{2}\/)\d{4}-\d{2}-/, "$1");
}

/**
 * Get URL path for a blog post.
 * URLs are /YYYY/MM/DD-slug (e.g. /2025/07/18-desktop-appreciation).
 */
export function getPath(post: PostLike, includeBase = true): string {
  const path = post.id.replace(/^\//, "");
  const short = toShortSlug(path);
  return includeBase && short ? `/${short}` : short;
}
