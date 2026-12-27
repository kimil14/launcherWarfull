"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const register = mode === "register";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      router.push(data.role === "admin" ? "/admin" : "/");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error && !(e instanceof TypeError) ? e.message : "Le site ne répond pas. Réessaie.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-8 grid gap-5">
      {register ? (
        <>
          <label className="grid gap-2 font-medium">
            Pseudo
            <input className="champ" name="username" autoComplete="username" required minLength={3} maxLength={16} pattern="[A-Za-z0-9_]+" aria-describedby="aide-pseudo" />
            <span id="aide-pseudo" className="text-sm font-normal text-brume">Ce sera aussi ton pseudo en jeu. Lettres, chiffres et _ seulement.</span>
          </label>
          <label className="grid gap-2 font-medium">
            Adresse e-mail
            <input className="champ" name="email" type="email" autoComplete="email" required />
          </label>
        </>
      ) : (
        <label className="grid gap-2 font-medium">
          Pseudo ou adresse e-mail
          <input className="champ" name="identifier" autoComplete="username" required />
        </label>
      )}
      <label className="grid gap-2 font-medium">
        Mot de passe
        <input className="champ" name="password" type="password" autoComplete={register ? "new-password" : "current-password"} required minLength={register ? 8 : undefined} />
        {register && <span className="text-sm font-normal text-brume">8 caractères au minimum.</span>}
      </label>
      {error && <p role="alert" className="border border-braise px-3 py-2">{error}</p>}
      <button className="bouton" disabled={busy}>{busy ? "Un instant…" : register ? "Créer mon compte" : "Se connecter"}</button>
      <p className="text-brume">
        {register ? "Déjà inscrit ? " : "Pas encore de compte ? "}
        <Link className="text-craie underline underline-offset-4 hover:text-braise" href={register ? "/connexion" : "/inscription"}>
          {register ? "Se connecter" : "Créer un compte"}
        </Link>
      </p>
    </form>
  );
}
