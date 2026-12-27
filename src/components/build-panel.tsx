"use client";

import { useState } from "react";
import { PLATFORMS, type Build, type Platform } from "@/lib/builds";

export function BuildPanel({ builds, configured }: { builds: Partial<Record<Platform, Build>>; configured: boolean }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function build(target: Platform | "all") {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/builds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target }),
      });
      const data = await res.json();
      setMessage(res.ok ? "Compilation demandée. Le téléchargement apparaîtra sur l'accueil dès qu'elle sera finie." : data.error);
    } catch {
      setMessage("Le site ne répond pas. Réessaie.");
    }
    setBusy(false);
  }

  return (
    <section className="mt-16">
      <h2 className="text-2xl font-bold">Compiler le launcher</h2>
      <p className="mt-2 max-w-2xl text-brume">
        Changer les mods ne demande aucune compilation. Recompile seulement si tu modifies le launcher lui-même.
      </p>
      {!configured && (
        <p className="mt-4 max-w-2xl border border-mousse bg-tranchee px-4 py-3">
          Ces boutons s&apos;activent quand les variables GITHUB_REPO et GITHUB_TOKEN sont définies sur le site. Les étapes sont dans launcher/README.md.
        </p>
      )}
      <ul className="mt-5 divide-y divide-mousse border-y border-mousse">
        {(Object.keys(PLATFORMS) as Platform[]).map((key) => (
          <li key={key} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div>
              <p className="font-semibold">{PLATFORMS[key].label} <span className="font-normal text-brume">{PLATFORMS[key].ext}</span></p>
              <p className="text-sm text-brume" suppressHydrationWarning>
                {builds[key] ? `Publié le ${new Date(builds[key].updatedAt).toLocaleDateString("fr-FR")}` : "Pas encore publié"}
              </p>
            </div>
            <button className="bouton-discret" disabled={!configured || busy} onClick={() => build(key)}>
              Compiler pour {PLATFORMS[key].label}
            </button>
          </li>
        ))}
      </ul>
      <button className="bouton mt-5" disabled={!configured || busy} onClick={() => build("all")}>Compiler les trois</button>
      <p role="status" className="mt-3">{message}</p>
    </section>
  );
}
