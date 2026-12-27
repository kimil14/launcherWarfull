import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";
import { Header } from "@/components/header";

export const metadata: Metadata = { title: "Se connecter" };

export default function Page() {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-md px-5 py-12">
        <h1 className="text-4xl font-bold">Se connecter</h1>
        <p className="mt-3 text-brume">Les mêmes identifiants servent sur le site et dans le launcher.</p>
        <AuthForm mode="login" />
      </main>
    </>
  );
}
