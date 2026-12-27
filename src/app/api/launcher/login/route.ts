import { checkCredentials, createSession, fail } from "@/lib/auth";

export async function POST(request: Request) {
  const result = await checkCredentials(await request.json().catch(() => null));
  if ("error" in result) return fail(result.error, result.status);
  const token = await createSession(result.user.id, "launcher");
  return Response.json({ token, user: { username: result.user.username } });
}
