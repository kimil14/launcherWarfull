import { checkCredentials, fail, sameOrigin, startWebSession } from "@/lib/auth";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail("Requête refusée.", 403);
  const result = await checkCredentials(await request.json().catch(() => null));
  if ("error" in result) return fail(result.error, result.status);
  await startWebSession(request, result.user.id);
  return Response.json({ role: result.user.role });
}
