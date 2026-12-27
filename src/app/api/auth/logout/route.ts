import { endWebSession, fail, sameOrigin } from "@/lib/auth";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail("Requête refusée.", 403);
  await endWebSession();
  return Response.json({ ok: true });
}
