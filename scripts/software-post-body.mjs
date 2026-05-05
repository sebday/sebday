/**
 * Markdown body for software posts (official repos + AUR).
 */
import {
  aurPackageDetails,
  fetchArchMaintainersLine,
  pacmanPackagesOrgUrl,
  pacmanSiParse,
} from "./software-package-meta.mjs";

function escapeCell(s) {
  return String(s).replace(/\|/g, "\\|").replace(/\r?\n/g, " ").trim();
}

function repoTitleCase(repo) {
  const r = repo.trim().toLowerCase();
  if (!r) return "—";
  return r.charAt(0).toUpperCase() + r.slice(1);
}

function stripPackagerEmail(line) {
  return line.replace(/\s*<[^>]+>/g, "").trim();
}

function upstreamMarkdown(url) {
  if (!url) return "—";
  try {
    const u = new URL(url);
    const label = u.hostname.replace(/^www\./, "");
    return `[${label}](${url})`;
  } catch {
    return escapeCell(url);
  }
}

function formatRepoBody(pkg, meta, browseUrl, maintainersLine) {
  const repo = meta?.repository ? repoTitleCase(meta.repository) : "—";
  const desc = meta?.description ? escapeCell(meta.description) : "—";
  const upstream = upstreamMarkdown(meta?.url);
  const lic = meta?.licenses ? escapeCell(meta.licenses) : "—";
  const maintRaw =
    maintainersLine?.trim() ||
    (meta?.packager ? stripPackagerEmail(meta.packager) : "");
  const maint = maintRaw ? escapeCell(maintRaw) : "—";

  const intro = `[**${escapeCell(pkg)}**](${browseUrl}) on Arch Linux **official repositories**.`;

  return `# ${pkg}

${intro}

---

## Package details

- **Repository:** ${escapeCell(repo)}
- **Description:** ${desc}
- **Upstream URL:** ${upstream}
- **License(s):** ${lic}
- **Maintainers:** ${maint}

`;
}

function formatAurBody(pkg, aur) {
  const browse = `[**${escapeCell(pkg)}**](${aur.url}) on the **AUR** (Arch User Repository).`;
  const desc = aur.description ? escapeCell(aur.description) : "—";
  const upstream = upstreamMarkdown(aur.upstreamUrl);
  const lic = aur.licenses ? escapeCell(aur.licenses) : "—";
  const maint = aur.maintainer ? escapeCell(aur.maintainer) : "—";

  return `# ${pkg}

${browse}

---

## Package details

- **Repository:** AUR
- **Description:** ${desc}
- **Upstream URL:** ${upstream}
- **License(s):** ${lic}
- **Maintainer:** ${maint}

`;
}

/**
 * @param {'repo' | 'aur'} source
 */
export async function composeSoftwarePostMarkdown(pkg, source) {
  if (source === "aur") {
    const aur = await aurPackageDetails(pkg);
    return formatAurBody(pkg, aur);
  }

  const meta = pacmanSiParse(pkg);
  const browseUrl =
    meta?.packageUrl ??
    pacmanPackagesOrgUrl(pkg) ??
    `https://archlinux.org/packages/?q=${encodeURIComponent(pkg)}`;

  let maintainersLine = "";
  if (meta?.packageUrl) {
    maintainersLine = await fetchArchMaintainersLine(meta.packageUrl);
  }

  return formatRepoBody(pkg, meta, browseUrl, maintainersLine);
}

/**
 * When source is unknown (e.g. rewrite script): prefer sync DB, else AUR.
 */
export async function composeSoftwarePostMarkdownInferred(pkg) {
  const meta = pacmanSiParse(pkg);
  if (meta?.repository) {
    return composeSoftwarePostMarkdown(pkg, "repo");
  }
  const aur = await aurPackageDetails(pkg);
  if (aur.description || aur.maintainer || aur.licenses) {
    return composeSoftwarePostMarkdown(pkg, "aur");
  }
  return composeSoftwarePostMarkdown(pkg, "repo");
}
