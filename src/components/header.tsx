import Link from "next/link";
import { getWebUser } from "@/lib/auth";
import { LogoutButton } from "./logout-button";

export async function Header() {
  const user = await getWebUser();
  return (
    <header className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-4">
      <Link href="/" className="py-2 text-xl font-bold">Warfull</Link>
      <nav className="flex flex-wrap items-center gap-x-5 gap-y-1">
        {user ? (
          <>
            <span className="max-w-40 truncate text-brume">{user.username}</span>
            {user.role === "admin" && <Link href="/admin" className="py-2 font-medium hover:text-braise">Administration</Link>}
            <LogoutButton />
          </>
        ) : (
          <>
            <Link href="/connexion" className="py-2 font-medium hover:text-braise">Se connecter</Link>
            <Link href="/inscription" className="bouton-discret bg-nuit/60">Créer un compte</Link>
          </>
        )}
      </nav>
    </header>
  );
}
