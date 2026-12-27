import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";
import { Header } from "@/components/header";

export const metadata: Metadata = { title: "Créer un compte" };

export default function Page() {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-md px-5 py-12">
        <h1 className="text-4xl font-bold">Créer un compte</h1>
        <p className="mt-3 text-brume">Un seul compte pour le site et le launcher.</p>
        <AuthForm mode="register" />
      </main>
    </>
  );
}
