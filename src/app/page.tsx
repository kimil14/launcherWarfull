import Image from "next/image";
import { Header } from "@/components/header";
import { formatSize, getBuilds, PLATFORMS, type Platform } from "@/lib/builds";

export const dynamic = "force-dynamic";

const NOTES: Record<Platform, string> = {
  windows: "Si Windows affiche un avertissement, choisis «\u00a0Informations complémentaires\u00a0», puis «\u00a0Exécuter quand même\u00a0».",
  linux: "Rends le fichier exécutable dans ses propriétés, puis ouvre-le.",
  macos: "Glisse l'application dans Applications. Si macOS la bloque, autorise-la dans Réglages, Confidentialité et sécurité.",
};

export default async function HomePage() {
  const builds = await getBuilds();
  const platforms = Object.keys(PLATFORMS) as Platform[];
  return (
    <>
      <section className="relative isolate flex min-h-[86svh] flex-col">
        <Image src="/images/champ-de-bataille.jpg" alt="" fill priority sizes="100vw" className="-z-20 object-cover object-[72%_center]" />
        <div className="absolute inset-0 -z-10 bg-linear-to-t from-nuit via-nuit/60 to-nuit/60" />
        <Header />
        <main className="mx-auto mt-auto w-full max-w-6xl px-5 pt-24 pb-10">
          <h1 className="text-[clamp(4rem,15vw,10rem)] leading-[0.85] font-bold">Warfull</h1>
          <p className="mt-6 max-w-xl text-lg">
            Installe le launcher, connecte-toi avec ton compte du site et joue. Les mods se téléchargent et se mettent à jour tout seuls.
          </p>
          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            {platforms.map((key) => {
              const build = builds[key];
              const { label, ext } = PLATFORMS[key];
              return build ? (
                <a key={key} href={build.url} className="flex items-baseline justify-between gap-3 bg-braise px-5 py-4 text-nuit transition-colors hover:bg-[#ff8a47]">
                  <span className="text-xl font-bold">Télécharger pour {label}</span>
                  <span className="shrink-0 text-sm font-medium">{formatSize(build.size)}</span>
                </a>
              ) : (
                <div key={key} className="border border-mousse bg-nuit/80 px-5 py-4">
                  <p className="text-xl font-bold">{label} <span className="text-base font-normal text-brume">{ext}</span></p>
                  <p className="text-brume">Pas encore publié</p>
                </div>
              );
            })}
          </div>
        </main>
      </section>
      <section className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="text-3xl font-bold">Au premier lancement</h2>
        <dl className="mt-6 grid gap-8 sm:grid-cols-3">
          {platforms.map((key) => (
            <div key={key}>
              <dt className="text-lg font-semibold">{PLATFORMS[key].label}</dt>
              <dd className="mt-2 text-brume">{NOTES[key]}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
