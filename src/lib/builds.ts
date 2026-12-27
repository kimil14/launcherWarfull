export const PLATFORMS = {
  windows: { label: "Windows", asset: "Warfull-Launcher-windows.exe", ext: ".exe" },
  linux: { label: "Linux", asset: "Warfull-Launcher-linux.AppImage", ext: ".AppImage" },
  macos: { label: "macOS", asset: "Warfull-Launcher-macos.dmg", ext: ".dmg" },
} as const;

export type Platform = keyof typeof PLATFORMS;
export type Build = { url: string; size: number; updatedAt: string };

export const githubRepo = () => {
  const repo = process.env.GITHUB_REPO;
  return repo && /^[\w.-]+\/[\w.-]+$/.test(repo) ? repo : null;
};

export function githubHeaders(): Record<string, string> {
  const token = process.env.GITHUB_TOKEN;
  return {
    Accept: "application/vnd.github+json",
    "User-Agent": "warfull-site",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

/** Installateurs présents dans la release GitHub « launcher », alimentée par le workflow. */
export async function getBuilds(): Promise<Partial<Record<Platform, Build>>> {
  const repo = githubRepo();
  if (!repo) return {};
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases/tags/launcher`, {
      headers: githubHeaders(),
      next: { revalidate: 120 },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return {};
    const release = (await res.json()) as {
      assets: { name: string; size: number; updated_at: string; browser_download_url: string }[];
    };
    const builds: Partial<Record<Platform, Build>> = {};
    for (const key of Object.keys(PLATFORMS) as Platform[]) {
      const asset = release.assets.find((a) => a.name === PLATFORMS[key].asset);
      if (asset) builds[key] = { url: asset.browser_download_url, size: asset.size, updatedAt: asset.updated_at };
    }
    return builds;
  } catch {
    return {};
  }
}

export const formatSize = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} Ko`
    : `${(bytes / 1024 / 1024).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`;
