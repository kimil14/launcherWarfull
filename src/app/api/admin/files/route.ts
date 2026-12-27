import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { gameFiles } from "@/db/schema";
import { fail, requireAdmin } from "@/lib/auth";
import { cleanGamePath, removeBlob, storeBlob } from "@/lib/storage";

async function dropIfUnused(sha1: string) {
  const [used] = await db.select({ id: gameFiles.id }).from(gameFiles).where(eq(gameFiles.sha1, sha1)).limit(1);
  if (!used) await removeBlob(sha1);
}

export async function PUT(request: Request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  const params = new URL(request.url).searchParams;
  const path = cleanGamePath(params.get("path"));
  if (!path) return fail("Ce nom de fichier ou de dossier n'est pas valide.");
  if (!request.body) return fail("Le fichier est vide.");
  const policy = params.get("policy") === "once" ? "once" : "always";

  // Windows et macOS ignorent la casse : deux chemins proches s'écraseraient chez le joueur.
  const [previous] = await db
    .select()
    .from(gameFiles)
    .where(eq(sql`lower(${gameFiles.path})`, path.toLowerCase()));
  if (previous && previous.path !== path) return fail(`Un fichier existe déjà sous le nom ${previous.path}.`, 409);

  let blob;
  try {
    blob = await storeBlob(request.body);
  } catch (error) {
    if (error instanceof Error && error.message === "TOO_LARGE") return fail("Le fichier dépasse 1 Go.", 413);
    console.error("Envoi interrompu", error);
    return fail("L'envoi a échoué. Réessaie.", 500);
  }
  const values = { ...blob, policy, updatedAt: new Date() } as const;
  const [file] = await db
    .insert(gameFiles)
    .values({ path, ...values })
    .onConflictDoUpdate({ target: gameFiles.path, set: values })
    .returning();
  if (previous && previous.sha1 !== blob.sha1) await dropIfUnused(previous.sha1);
  return Response.json({ file });
}

export async function PATCH(request: Request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  const body = await request.json().catch(() => null);
  if (!Number.isInteger(body?.id) || !["always", "once"].includes(body?.policy)) return fail("Demande invalide.");
  const [file] = await db.update(gameFiles).set({ policy: body.policy }).where(eq(gameFiles.id, body.id)).returning();
  return file ? Response.json({ file }) : fail("Fichier introuvable.", 404);
}

export async function DELETE(request: Request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id)) return fail("Demande invalide.");
  const [file] = await db.delete(gameFiles).where(eq(gameFiles.id, id)).returning();
  if (!file) return fail("Fichier introuvable.", 404);
  await dropIfUnused(file.sha1);
  return Response.json({ ok: true });
}
