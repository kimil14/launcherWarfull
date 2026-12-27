import { endLauncherSession } from "@/lib/auth";

export async function POST(request: Request) {
  await endLauncherSession(request);
  return Response.json({ ok: true });
}
