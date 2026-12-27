import type { Metadata } from "next";
import { asc } from "drizzle-orm";
import { redirect } from "next/navigation";
import { BuildPanel } from "@/components/build-panel";
import { FileManager } from "@/components/file-manager";
import { Header } from "@/components/header";
import { db } from "@/db";
import { gameFiles } from "@/db/schema";
import { getWebUser } from "@/lib/auth";
import { getBuilds, githubRepo } from "@/lib/builds";

export const metadata: Metadata = { title: "Administration" };

export default async function AdminPage() {
  const user = await getWebUser();
  if (!user) redirect("/connexion");
  if (user.role !== "admin") redirect("/");
  const [files, builds] = await Promise.all([
    db.select().from(gameFiles).orderBy(asc(gameFiles.path)),
    getBuilds(),
  ]);
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-6xl px-5 py-10">
        <h1 className="text-4xl font-bold">Administration</h1>
        <FileManager files={files} />
        <BuildPanel builds={builds} configured={Boolean(githubRepo() && process.env.GITHUB_TOKEN)} />
      </main>
    </>
  );
}
