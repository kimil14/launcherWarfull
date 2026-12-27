import { count } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { fail, hashPassword, sameOrigin, startWebSession } from "@/lib/auth";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail("Requête refusée.", 403);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const username = typeof body?.username === "string" ? body.username.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  // Le pseudo du site devient le pseudo en jeu : mêmes règles que Minecraft.
  if (!/^[A-Za-z0-9_]{3,16}$/.test(username)) {
    return fail("Le pseudo doit faire 3 à 16 caractères : lettres, chiffres ou _.");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return fail("Cette adresse e-mail n'est pas valide.");
  if (password.length < 8 || password.length > 200) return fail("Le mot de passe doit faire au moins 8 caractères.");

  const [{ total }] = await db.select({ total: count() }).from(users);
  const [user] = await db
    .insert(users)
    .values({ username, email, passwordHash: await hashPassword(password), role: total === 0 ? "admin" : "player" })
    .onConflictDoNothing()
    .returning();
  if (!user) return fail("Ce pseudo ou cet e-mail est déjà utilisé.", 409);

  await startWebSession(request, user.id);
  return Response.json({ role: user.role }, { status: 201 });
}
