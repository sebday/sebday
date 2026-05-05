/**
 * Pacman sync DB, Arch package pages, and AUR RPC helpers for software posts.
 */
import { execFileSync } from "node:child_process";

/**
 * Single pacman -Si parse (avoid multiple execs).
 */
export function pacmanSiParse(pkg) {
  try {
    const out = execFileSync("pacman", ["-Si", pkg], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    const pick = label => {
      const m = out.match(new RegExp(`^${label}\\s*:\\s*(.+)$`, "m"));
      return m?.[1]?.trim() ?? "";
    };
    const repository = pick("Repository");
    const architecture = pick("Architecture") || "x86_64";
    const packageUrl =
      repository &&
      `https://archlinux.org/packages/${repository.toLowerCase()}/${architecture.toLowerCase()}/${encodeURIComponent(pkg)}/`;
    return {
      repository,
      description: pick("Description"),
      url: pick("URL"),
      licenses: pick("Licenses"),
      packager: pick("Packager"),
      architecture,
      packageUrl,
    };
  } catch {
    return null;
  }
}

/**
 * @returns {string | null} e.g. https://archlinux.org/packages/extra/x86_64/btop/
 */
export function pacmanPackagesOrgUrl(pkg) {
  return pacmanSiParse(pkg)?.packageUrl ?? null;
}

export function pacmanDescription(pkg) {
  return pacmanSiParse(pkg)?.description ?? "";
}

/**
 * Maintainer names as on archlinux.org (comma-separated).
 */
export async function fetchArchMaintainersLine(packagePageUrl) {
  try {
    const res = await fetch(packagePageUrl);
    const html = await res.text();
    const m = html.match(/<th>Maintainers:<\/th>\s*<td>\s*([\s\S]*?)<\/td>/i);
    if (!m) return "";
    return m[1]
      .replace(/<br\s*\/?>/gi, ", ")
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .replace(/,\s*,/g, ",")
      .replace(/,\s*$/u, "")
      .trim();
  } catch {
    return "";
  }
}

/**
 * @returns {Promise<{ url: string; description: string }>}
 */
export async function aurPackageLink(pkg) {
  const d = await aurPackageDetails(pkg);
  return { url: d.url, description: d.description };
}

/**
 * @returns {Promise<{
 *   url: string;
 *   description: string;
 *   maintainer: string;
 *   licenses: string;
 *   upstreamUrl: string;
 * }>}
 */
export async function aurPackageDetails(pkg) {
  const url = `https://aur.archlinux.org/packages/${encodeURIComponent(pkg)}`;
  try {
    const res = await fetch(
      `https://aur.archlinux.org/rpc/v5/info?arg[]=${encodeURIComponent(pkg)}`
    );
    if (!res.ok) {
      return {
        url,
        description: "",
        maintainer: "",
        licenses: "",
        upstreamUrl: "",
      };
    }
    const data = await res.json();
    const r = data?.results?.[0];
    if (!r) {
      return {
        url,
        description: "",
        maintainer: "",
        licenses: "",
        upstreamUrl: "",
      };
    }
    const licenses = Array.isArray(r.License)
      ? r.License.join(", ")
      : String(r.License ?? "");
    return {
      url,
      description: typeof r.Description === "string" ? r.Description.trim() : "",
      maintainer: typeof r.Maintainer === "string" ? r.Maintainer.trim() : "",
      licenses,
      upstreamUrl: typeof r.URL === "string" ? r.URL.trim() : "",
    };
  } catch {
    return {
      url,
      description: "",
      maintainer: "",
      licenses: "",
      upstreamUrl: "",
    };
  }
}
