import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { glob } from "astro/loaders";
import { SITE } from "@/config";

/** Synced from canonical vault (e.g. publish copies ~/OneDrive/Notes/blog → content/blog) */
export const BLOG_PATH = "content/blog";

const blog = defineCollection({
  loader: glob({
    pattern: "**/[^_]*.md",
    base: BLOG_PATH,
    generateId: ({ entry }) => entry.replace(/\.md$/, ""),
  }),
  schema: ({ image }) =>
    z
      .object({
        author: z.string().default(SITE.author),
        pubDatetime: z.union([z.string(), z.date()]).optional(),
        date: z.union([z.string(), z.date()]).optional(),
        modDatetime: z.union([z.string(), z.date()]).optional().nullable(),
        title: z.string(),
        slug: z.string().optional(),
        featured: z.boolean().optional(),
        draft: z.boolean().optional(),
        tags: z.union([z.string(), z.array(z.string())]).optional(),
        ogImage: image().or(z.string()).optional(),
        description: z.string().optional(),
        canonicalURL: z.string().optional(),
        hideEditPost: z.boolean().optional(),
        timezone: z.string().optional(),
        /** Software section: grouping label (e.g. Hyprland, Base). Not a tag. */
        softwareCategory: z.string().optional(),
      })
      .transform((data) => {
        const pubDatetime = data.pubDatetime
          ? data.pubDatetime instanceof Date
            ? data.pubDatetime
            : new Date(data.pubDatetime as string)
          : data.date
            ? new Date(data.date as string)
            : undefined;
        if (!pubDatetime || isNaN(pubDatetime.getTime()))
          throw new Error(`pubDatetime or date required in ${String(data.title ?? "post")}`);
        const modDatetime = data.modDatetime
          ? data.modDatetime instanceof Date
            ? data.modDatetime
            : new Date(data.modDatetime as string)
          : null;
        const tags = Array.isArray(data.tags) ? data.tags : data.tags ? [data.tags] : [];
        return {
          ...data,
          pubDatetime,
          modDatetime: modDatetime && !isNaN(modDatetime.getTime()) ? modDatetime : null,
          description: data.description ?? "",
          tags: tags.length > 0 ? tags : ["others"],
        };
      }),
});

export const collections = { blog };
