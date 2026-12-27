import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { and, eq, gt, lt, or, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";

const scryptAsync = promisify(scrypt) as (p: string, s: Buffer, n: number) => Promise<Buffer>;
const COOKIE = "warfull_session";
const DAY = 86_400_000;
const LIFETIME = { web: 7 * DAY, launcher: 30 * DAY };

export type SessionUser = { id: number; username: string; role: "player" | "admin" };

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await scryptAsync(password, salt, 64)).toString("hex")}`;
}

async function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  const actual = await scryptAsync(password, Buffer.from(salt, "hex"), 64);
  return timingSafeEqual(actual, Buffer.from(hash, "hex"));
}

const DUMMY_HASH = `${"0".repeat(32)}:${"0".repeat(128)}`;
const failures = new Map<string, { count: number; until: number }>();

export type LoginResult = { user: SessionUser } | { error: string; status: number };

export async function checkCredentials(body: unknown): Promise<LoginResult> {
  const { identifier, password } = (body ?? {}) as Record<string, unknown>;
  if (typeof identifier !== "string" || typeof password !== "string" || !identifier.trim() || !password || password.length > 200) {
    return { error: "Saisis ton pseudo ou ton e-mail, et ton mot de passe.", status: 400 };
  }
  const key = identifier.trim().toLowerCase();
  const now = Date.now();
  for (const [k, v] of failures) if (v.until < now) failures.delete(k);
  const previous = failures.get(key);
  if (previous && previous.count >= 10) {
    return { error: "Trop d'essais. Réessaie dans 10 minutes.", status: 429 };
  }

  const [user] = await db
    .select()
    .from(users)
    .where(or(eq(sql`lower(${users.username})`, key), eq(sql`lower(${users.email})`, key)))
    .limit(1);
  const valid = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid) {
    failures.set(key, { count: (failures.get(key)?.count ?? 0) + 1, until: now + 600_000 });
    return { error: "Identifiant ou mot de passe incorrect.", status: 401 };
  }
  failures.delete(key);
  return { user: { id: user.id, username: user.username, role: user.role } };
}

export async function createSession(userId: number, kind: "web" | "launcher") {
  const token = randomBytes(32).toString("base64url");
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  await db.insert(sessions).values({
    tokenHash: hashToken(token),
    userId,
    kind,
    expiresAt: new Date(Date.now() + LIFETIME[kind]),
  });
  return token;
}

async function userFromToken(token: string | undefined, kind: "web" | "launcher"): Promise<SessionUser | null> {
  if (!token) return null;
  const [row] = await db
    .select({ id: users.id, username: users.username, role: users.role })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), eq(sessions.kind, kind), gt(sessions.expiresAt, new Date())))
    .limit(1);
  return row ?? null;
}

const revoke = (token: string) => db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));

export async function startWebSession(request: Request, userId: number) {
  const token = await createSession(userId, "web");
  const https = request.headers.get("x-forwarded-proto")?.split(",")[0] === "https" || request.url.startsWith("https:");
  // SameSite=None permet l'aperçu en iframe ; sameOrigin() protège des requêtes intersites.
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: https,
    sameSite: https ? "none" : "lax",
    path: "/",
    maxAge: LIFETIME.web / 1000,
  });
}

export async function endWebSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await revoke(token);
  jar.delete(COOKIE);
}

export const getWebUser = async () => userFromToken((await cookies()).get(COOKIE)?.value, "web");

const bearer = (request: Request) => request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
export const getLauncherUser = (request: Request) => userFromToken(bearer(request), "launcher");
export async function endLauncherSession(request: Request) {
  const token = bearer(request);
  if (token) await revoke(token);
}

export const fail = (error: string, status = 400) => Response.json({ error }, { status });

/** Refuse les requêtes lancées par un autre site (en-tête posé par le navigateur). */
export const sameOrigin = (request: Request) => {
  const site = request.headers.get("sec-fetch-site");
  return !site || site === "same-origin";
};

export async function requireAdmin(request: Request): Promise<Response | null> {
  if (!sameOrigin(request)) return fail("Requête refusée.", 403);
  const user = await getWebUser();
  if (!user) return fail("Ta session a expiré. Reconnecte-toi.", 401);
  return user.role === "admin" ? null : fail("Réservé aux administrateurs.", 403);
}
