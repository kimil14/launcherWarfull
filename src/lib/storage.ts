import { createHash, randomUUID } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as NodeWebStream } from "node:stream/web";

const root = () => process.env.STORAGE_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), "storage");
const blobPath = (sha1: string) => path.join(/* turbopackIgnore: true */ root(), sha1);

export const MAX_FILE_SIZE = 1024 ** 3;

/** Chemin relatif au dossier du jeu, valable sous Windows, Linux et macOS. */
export function cleanGamePath(input: string | null): string | null {
  if (!input) return null;
  const value = input.replaceAll("\\", "/").normalize("NFC");
  const parts = value.split("/");
  const invalid = parts.some(
    (p) =>
      !p ||
      /^\.+$/.test(p) ||
      /[<>:"|?*\u0000-\u001f]/.test(p) ||
      /[. ]$/.test(p) ||
      /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(p),
  );
  return invalid || value.length > 240 ? null : value;
}

/** Écrit le flux sur disque sans le charger en mémoire ; le nom final est son empreinte. */
export async function storeBlob(body: ReadableStream<Uint8Array>) {
  await mkdir(root(), { recursive: true });
  const temp = path.join(/* turbopackIgnore: true */ root(), `.tmp-${randomUUID()}`);
  const hash = createHash("sha1");
  let size = 0;
  try {
    await pipeline(
      Readable.fromWeb(body as unknown as NodeWebStream),
      new Transform({
        transform(chunk: Buffer, _encoding, done) {
          size += chunk.length;
          hash.update(chunk);
          done(size > MAX_FILE_SIZE ? new Error("TOO_LARGE") : null, chunk);
        },
      }),
      createWriteStream(temp),
    );
    const sha1 = hash.digest("hex");
    await rename(temp, blobPath(sha1));
    return { sha1, size };
  } catch (error) {
    await rm(temp, { force: true });
    throw error;
  }
}

export async function openBlob(sha1: string) {
  try {
    const { size } = await stat(blobPath(sha1));
    return { size, stream: Readable.toWeb(createReadStream(blobPath(sha1))) as unknown as ReadableStream };
  } catch {
    return null;
  }
}

export const removeBlob = (sha1: string) => rm(blobPath(sha1), { force: true });
