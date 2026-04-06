declare module "remark-wiki-link" {
  import type { Root } from "mdast";

  interface WikiLinkOptions {
    aliasDivider?: string;
    hrefTemplate?: (permalink: string) => string;
    pageResolver?: (pageName: string) => string[];
    permalinks?: string[];
    wikiLinkClassName?: string;
    newClassName?: string;
  }

  /** Compatible with Astro's RemarkPlugin (Plugin<Params, Root>) */
  const remarkWikiLink: (options?: WikiLinkOptions) => (tree: Root) => void;
  export default remarkWikiLink;
}
