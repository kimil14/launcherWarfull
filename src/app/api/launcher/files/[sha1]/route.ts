import { fail } from "@/lib/auth";
import { openBlob } from "@/lib/storage";

export async function GET(_request: Request, { params }: { params: Promise<{ sha1: string }> }) {
  const { sha1 } = await params;
  const blob = /^[a-f0-9]{40}$/.test(sha1) ? await openBlob(sha1) : null;
  if (!blob) return fail("Fichier introuvable.", 404);
  return new Response(blob.stream, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": "attachment",
      "X-Content-Type-Options": "nosniff",
      "Content-Length": String(blob.size),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
