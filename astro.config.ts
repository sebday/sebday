import { readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, envField, fontProviders } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import sitemap from "@astrojs/sitemap";
import remarkToc from "remark-toc";
import remarkCollapse from "remark-collapse";
import remarkWikiLink from "remark-wiki-link";
import rehypeCallouts from "rehype-callouts";
import {
  transformerNotationDiff,
  transformerNotationHighlight,
  transformerNotationWordHighlight,
} from "@shikijs/transformers";
import { transformerFileName } from "./src/utils/transformers/fileName";
import { SITE } from "./src/config";

/** Build permalink map: full/short slug -> /YYYY/MM/DD-slug */
function getBlogPermalinkMap(): Map<string, string> {
  const configDir =
    typeof import.meta.dirname !== "undefined"
      ? import.meta.dirname
      : dirname(fileURLToPath(import.meta.url));
  const blogPath = join(configDir, "content", "blog");
  const entries: { id: string; shortPath: string }[] = [];

  function walk(dir: string) {
    const fullPath = dir ? join(blogPath, dir) : blogPath;
    for (const e of readdirSync(fullPath, { withFileTypes: true })) {
      const relPath = dir ? `${dir}/${e.name}` : e.name;
      if (e.isDirectory()) walk(relPath);
      else if (e.name.endsWith(".md") && !e.name.startsWith("_")) {
        const id = relPath.replace(/\.md$/, "");
        const shortPath = id.replace(
          /^(\d{4}\/\d{2}\/)\d{4}-\d{2}-/,
          "$1"
        );
        entries.push({ id, shortPath: `/${shortPath}` });
      }
    }
  }
  walk("");
  entries.sort((a, b) => b.id.localeCompare(a.id));

  const map = new Map<string, string>();
  for (const { id, shortPath } of entries) {
    map.set(id, shortPath);
    const slug = id.split("/").pop() ?? id;
    map.set(slug, shortPath);
    const short = slug.replace(/^\d{4}-\d{2}-\d{2}-/, "");
    if (short !== slug) map.set(short, shortPath);
  }
  return map;
}

const blogPermalinks = getBlogPermalinkMap();

// https://astro.build/config
export default defineConfig({
  site: SITE.website,
  server: { port: 4322 },
  integrations: [
    sitemap({
      filter: page => SITE.showArchives || !page.endsWith("/archives"),
    }),
  ],
  markdown: {
    remarkPlugins: [
      [
        remarkWikiLink,
        {
          aliasDivider: "|",
          hrefTemplate: (permalink: string) => {
            if (permalink.startsWith("http")) return permalink;
            const resolved = blogPermalinks.get(permalink);
            if (resolved) return resolved;
            if (/^\d{4}-\d{2}-\d{2}-/.test(permalink))
              return `/${permalink.slice(0, 4)}/${permalink.slice(5, 7)}/${permalink.slice(8)}`;
            return `/${permalink}`;
          },
        },
      ],
      remarkToc,
      [remarkCollapse, { test: "Table of contents" }],
    ],
    rehypePlugins: [rehypeCallouts],
    shikiConfig: {
      // For more themes, visit https://shiki.style/themes
      themes: { light: "min-light", dark: "night-owl" },
      defaultColor: false,
      wrap: false,
      transformers: [
        transformerFileName({ style: "v2", hideDot: false }),
        transformerNotationHighlight(),
        transformerNotationWordHighlight(),
        transformerNotationDiff({ matchAlgorithm: "v3" }),
      ],
    },
  },
  vite: {
    // eslint-disable-next-line
    // @ts-ignore
    // This will be fixed in Astro 6 with Vite 7 support
    // See: https://github.com/withastro/astro/issues/14030
    plugins: [tailwindcss()],
    optimizeDeps: {
      exclude: ["@resvg/resvg-js"],
    },
  },
  image: {
    responsiveStyles: true,
    layout: "constrained",
  },
  env: {
    schema: {
      PUBLIC_GOOGLE_SITE_VERIFICATION: envField.string({
        access: "public",
        context: "client",
        optional: true,
      }),
      PUBLIC_NOW_URL: envField.string({
        access: "public",
        context: "client",
        optional: true,
      }),
    },
  },
  experimental: {
    preserveScriptOrder: true,
    fonts: [
      {
        name: "Google Sans Code",
        cssVariable: "--font-google-sans-code",
        provider: fontProviders.google(),
        fallbacks: ["monospace"],
        weights: [300, 400, 500, 600, 700],
        styles: ["normal", "italic"],
      },
      {
        name: "Pixelify Sans",
        cssVariable: "--font-pixelify-sans",
        provider: fontProviders.google(),
        fallbacks: ["monospace"],
        weights: [400, 500, 600, 700],
        styles: ["normal"],
      },
    ],
  },
});
