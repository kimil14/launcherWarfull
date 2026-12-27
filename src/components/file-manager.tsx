"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { GameFile } from "@/db/schema";
import { formatSize } from "@/lib/builds";

type Policy = GameFile["policy"];

export function FileManager({ files }: { files: GameFile[] }) {
  const router = useRouter();
  const [folder, setFolder] = useState("mods");
  const [policy, setPolicy] = useState<Policy>("always");
  const [progress, setProgress] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [confirming, setConfirming] = useState<number | null>(null);
  const filesInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  const busy = progress !== "";

  async function call(url: string, init: RequestInit) {
    const res = await fetch(url, init).catch(() => null);
    if (!res) throw new Error("Le site ne répond pas.");
    if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? `Erreur ${res.status}`);
  }

  async function upload(list: FileList | null) {
    const selected = Array.from(list ?? []);
    if (!selected.length) return;
    const prefix = folder.trim().replace(/^[\\/]+|[\\/]+$/g, "");
    const failed: string[] = [];
    setErrors([]);
    for (const [i, file] of selected.entries()) {
      setProgress(`Envoi ${i + 1} sur ${selected.length} : ${file.name}`);
      // Un dossier choisi garde son nom et ses sous-dossiers.
      const path = file.webkitRelativePath || [prefix, file.name].filter(Boolean).join("/");
      try {
        await call(`/api/admin/files?${new URLSearchParams({ path, policy })}`, {
          method: "PUT",
          headers: { "Content-Type": "application/octet-stream" },
          body: file,
        });
      } catch (e) {
        failed.push(`${path} : ${(e as Error).message}`);
      }
    }
    setErrors(failed);
    setProgress("");
    if (filesInput.current) filesInput.current.value = "";
    if (folderInput.current) folderInput.current.value = "";
    router.refresh();
  }

  async function change(url: string, init: RequestInit) {
    setErrors([]);
    try {
      await call(url, init);
      setConfirming(null);
      router.refresh();
    } catch (e) {
      setErrors([(e as Error).message]);
    }
  }

  return (
    <section className="mt-10">
      <h2 className="text-2xl font-bold">Fichiers du jeu</h2>
      <p className="mt-2 max-w-2xl text-brume">
        Le launcher les compare avec ceux du joueur avant chaque partie et ne télécharge que ce qui manque ou a changé.
      </p>

      <div className="mt-6 grid gap-5 bg-tranchee p-5 md:grid-cols-2">
        <label className="grid content-start gap-2 font-medium">
          Dossier de destination
          <input className="champ" list="dossiers" value={folder} onChange={(e) => setFolder(e.target.value)} />
          <datalist id="dossiers">
            {["mods", "config", "resourcepacks", "shaderpacks"].map((d) => <option key={d} value={d} />)}
          </datalist>
          <span className="text-sm font-normal text-brume">Pour les fichiers seuls. Un dossier complet garde son propre nom.</span>
        </label>
        <label className="grid content-start gap-2 font-medium">
          Mise à jour chez le joueur
          <select className="champ" value={policy} onChange={(e) => setPolicy(e.target.value as Policy)}>
            <option value="always">Toujours identique au site</option>
            <option value="once">Installer une fois, puis laisser au joueur</option>
          </select>
          <span className="text-sm font-normal text-brume">La seconde option convient aux réglages que le joueur peut modifier.</span>
        </label>
        <div className="flex flex-wrap gap-3 md:col-span-2">
          <button className="bouton" disabled={busy} onClick={() => filesInput.current?.click()}>Envoyer des fichiers</button>
          <button className="bouton-discret" disabled={busy} onClick={() => folderInput.current?.click()}>Envoyer un dossier</button>
          <input ref={filesInput} type="file" multiple hidden onChange={(e) => upload(e.target.files)} />
          <input ref={folderInput} type="file" hidden onChange={(e) => upload(e.target.files)} {...{ webkitdirectory: "" }} />
        </div>
        <p role="status" className="break-all empty:hidden md:col-span-2">{progress}</p>
        {errors.length > 0 && (
          <ul role="alert" className="border border-braise px-3 py-2 break-all md:col-span-2">
            {errors.map((e) => <li key={e}>{e}</li>)}
          </ul>
        )}
      </div>

      {files.length === 0 ? (
        <p className="mt-6 text-brume">Aucun fichier pour le moment. Envoie tes mods (.jar) pour commencer.</p>
      ) : (
        <>
          <p className="mt-6 font-medium">
            {files.length} fichier{files.length > 1 ? "s" : ""}, {formatSize(files.reduce((n, f) => n + f.size, 0))}
          </p>
          <ul className="mt-2 divide-y divide-mousse border-y border-mousse">
            {files.map((file) => (
              <li key={file.id} className="grid items-center gap-x-5 gap-y-2 py-3 md:grid-cols-[1fr_auto_15rem_auto]">
                <span className="min-w-0 break-all">{file.path}</span>
                <span className="text-brume tabular-nums">{formatSize(file.size)}</span>
                <select
                  aria-label={`Mise à jour de ${file.path}`}
                  className="champ"
                  value={file.policy}
                  onChange={(e) =>
                    change("/api/admin/files", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ id: file.id, policy: e.target.value }),
                    })
                  }
                >
                  <option value="always">Toujours identique</option>
                  <option value="once">Installer une fois</option>
                </select>
                <button
                  className="bouton-discret"
                  aria-label={`${confirming === file.id ? "Confirmer la suppression de" : "Supprimer"} ${file.path}`}
                  onBlur={() => setConfirming(null)}
                  onClick={() =>
                    confirming === file.id
                      ? change(`/api/admin/files?id=${file.id}`, { method: "DELETE" })
                      : setConfirming(file.id)
                  }
                >
                  {confirming === file.id ? "Confirmer" : "Supprimer"}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
