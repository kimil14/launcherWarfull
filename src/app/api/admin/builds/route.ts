import { fail, requireAdmin } from "@/lib/auth";
import { githubHeaders, githubRepo, PLATFORMS } from "@/lib/builds";

export async function POST(request: Request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  const body = await request.json().catch(() => null);
  const target = body?.target;
  if (typeof target !== "string" || (target !== "all" && !Object.hasOwn(PLATFORMS, target))) return fail("Système inconnu.");

  const repo = githubRepo();
  if (!repo || !process.env.GITHUB_TOKEN) return fail("Ajoute GITHUB_REPO et GITHUB_TOKEN aux variables du site.", 503);
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/launcher.yml/dispatches`, {
      method: "POST",
      headers: { ...githubHeaders(), "Content-Type": "application/json" },
      body: JSON.stringify({ ref: process.env.GITHUB_BRANCH || "main", inputs: { target } }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      console.error("GitHub", res.status, await res.text());
      return fail(`GitHub a refusé la demande (code ${res.status}). Vérifie le dépôt, la branche et les droits du jeton.`, 502);
    }
  } catch {
    return fail("GitHub ne répond pas. Réessaie dans un instant.", 502);
  }
  return Response.json({ ok: true });
}
