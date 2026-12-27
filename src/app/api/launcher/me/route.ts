import { fail, getLauncherUser } from "@/lib/auth";

export async function GET(request: Request) {
  const user = await getLauncherUser(request);
  return user ? Response.json({ user: { username: user.username } }) : fail("Session expirée.", 401);
}
