import { asc } from "drizzle-orm";
import { db } from "@/db";
import { gameFiles } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  const files = await db
    .select({ path: gameFiles.path, sha1: gameFiles.sha1, size: gameFiles.size, policy: gameFiles.policy })
    .from(gameFiles)
    .orderBy(asc(gameFiles.path));
  return Response.json({ files });
}
