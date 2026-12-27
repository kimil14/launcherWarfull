import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const STATE_FILE = '.warfull-fichiers.json';
const CONCURRENCY = 4;
const ATTEMPTS = 3;

/** Refuse tout chemin qui sortirait du dossier du jeu. */
export function resolveInside(root, relative) {
  const full = path.resolve(root, relative);
  const back = path.relative(path.resolve(root), full);
  if (typeof relative !== 'string' || !back || back.startsWith('..') || path.isAbsolute(back) || /[\\:]/.test(relative)) {
    throw new Error(`Chemin refusé : ${relative}`);
  }
  return full;
}

async function sha1(file) {
  const hash = createHash('sha1');
  await pipeline(createReadStream(file), hash);
  return hash.digest('hex');
}

async function isCurrent(file, dest) {
  const info = await stat(dest).catch(() => null);
  if (!info?.isFile()) return false;
  if (file.policy === 'once') return true;
  return info.size === file.size && (await sha1(dest)) === file.sha1;
}

async function download(siteUrl, file, dest, onBytes) {
  const temp = `${dest}.part`;
  await mkdir(path.dirname(dest), { recursive: true });
  for (let attempt = 1; ; attempt++) {
    let received = 0;
    try {
      const res = await fetch(`${siteUrl}/api/launcher/files/${file.sha1}`);
      if (!res.ok || !res.body) throw new Error(`erreur ${res.status}`);
      const hash = createHash('sha1');
      await pipeline(
        Readable.fromWeb(res.body),
        new Transform({
          transform(chunk, _encoding, done) {
            hash.update(chunk);
            received += chunk.length;
            onBytes(chunk.length);
            done(null, chunk);
          },
        }),
        createWriteStream(temp),
      );
      if (hash.digest('hex') !== file.sha1) throw new Error('fichier corrompu');
      await rename(temp, dest);
      return;
    } catch (error) {
      onBytes(-received);
      await rm(temp, { force: true });
      if (attempt === ATTEMPTS) throw new Error(`Impossible de télécharger ${file.path} (${error.message}).`);
      await new Promise((r) => setTimeout(r, attempt * 1000));
    }
  }
}

/**
 * Aligne le dossier du jeu sur la liste du site.
 * Ne supprime que des fichiers installés auparavant par le launcher :
 * les mods ajoutés par le joueur et ses sauvegardes ne sont jamais touchés.
 */
export async function syncFiles({ siteUrl, root, onProgress = () => {} }) {
  let files;
  try {
    const res = await fetch(`${siteUrl}/api/launcher/manifest`, { signal: AbortSignal.timeout(20_000) });
    if (!res.ok) throw new Error();
    ({ files } = await res.json());
    if (!Array.isArray(files)) throw new Error();
  } catch {
    throw new Error('Impossible de récupérer la liste des mods. Réessaie dans un instant.');
  }
  const entries = files.map((file) => ({ file, dest: resolveInside(root, file.path) }));

  await mkdir(root, { recursive: true });
  const statePath = path.join(root, STATE_FILE);
  const previous = await readFile(statePath, 'utf8').then(JSON.parse).catch(() => []);
  const wanted = new Set(files.map((f) => f.path));
  const obsolete = (Array.isArray(previous) ? previous : []).filter((p) => !wanted.has(p));

  const missing = [];
  for (const entry of entries) if (!(await isCurrent(entry.file, entry.dest))) missing.push(entry);

  // Enregistré avant de télécharger : un arrêt en cours de route n'oublie aucun fichier.
  const managed = files.filter((f) => f.policy === 'always').map((f) => f.path);
  await writeFile(statePath, JSON.stringify([...new Set([...managed, ...obsolete])]));

  const total = missing.reduce((n, { file }) => n + file.size, 0);
  let done = 0;
  const queue = [...missing];
  const worker = async () => {
    for (let entry = queue.shift(); entry; entry = queue.shift()) {
      const { file, dest } = entry;
      await download(siteUrl, file, dest, (bytes) => {
        done += bytes;
        onProgress({ percent: total ? Math.min(100, Math.round((done / total) * 100)) : 100, file: file.path });
      });
    }
  };
  const results = await Promise.allSettled(Array.from({ length: CONCURRENCY }, worker));
  const failed = results.find((r) => r.status === 'rejected');
  if (failed) throw failed.reason;

  for (const old of obsolete) await rm(resolveInside(root, old), { force: true });
  await writeFile(statePath, JSON.stringify(managed));
  return { downloaded: missing.length, removed: obsolete.length };
}
