// lib/ram.js — Réglage de la RAM allouée à Minecraft (module ESM, à importer dans main.js)
//
// - Détecte la RAM totale du PC du joueur
// - Propose un maximum sûr : 75 % de la RAM totale (borné entre 2 et 32 Go)
// - Sauvegarde le choix du joueur dans un JSON (lecture/écriture synchrone, fichier minuscule)
// - Fournit l'objet `memory` au format d'eml-lib : { min, max } en Mo

import { totalmem } from "node:os";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";

export const MIN_RAM_MB = 2048; // 2 Go minimum pour un Minecraft moddé (NeoForge…)
const STEP_MB = 512; // pas du curseur : 0,5 Go
const CAP_MB = 32 * 1024; // plafond absolu, même sur les grosses machines

/** RAM totale du PC en Go (ex. 15.8 pour une machine vendue "16 Go"). */
export function totalRamGB() {
  return Math.round((totalmem() / 1024 ** 3) * 10) / 10;
}

/** Maximum autorisé sur ce PC : 75 % de sa RAM, arrondi au pas de 0,5 Go. */
export function maxRamMB() {
  const safe = Math.floor((totalmem() * 0.75) / (1024 ** 2) / STEP_MB) * STEP_MB;
  return Math.max(MIN_RAM_MB, Math.min(CAP_MB, safe));
}

/** Défaut au premier lancement : 4 Go si le PC le permet. */
function defaultRamMB() {
  return Math.min(4096, maxRamMB());
}

/** Borne n'importe quelle valeur entre le minimum et le maximum sûr de ce PC. */
export function clampRamMB(value) {
  const nearest = Math.round(Number(value) / STEP_MB) * STEP_MB;
  if (!Number.isFinite(nearest)) return defaultRamMB();
  return Math.max(MIN_RAM_MB, Math.min(maxRamMB(), nearest));
}

export class RamSettings {
  /**
   * @param {string} file chemin du JSON de réglages,
   *   ex. path.join(app.getPath("userData"), "settings.json")
   */
  constructor(file) {
    this.file = file;
    this.ramMB = defaultRamMB();
    this.load();
  }

  load() {
    try {
      const data = JSON.parse(readFileSync(this.file, "utf8"));
      if (data && data.ramMB !== undefined) {
        this.ramMB = clampRamMB(data.ramMB);
      }
    } catch {
      // Premier lancement (fichier absent) : on garde la valeur par défaut.
    }
  }

  save() {
    mkdirSync(path.dirname(this.file), { recursive: true });
    writeFileSync(this.file, JSON.stringify({ ramMB: this.ramMB }, null, 2), "utf8");
  }

  /** Enregistre + sauvegarde, retourne la valeur réellement appliquée (bornée). */
  setRamMB(value) {
    this.ramMB = clampRamMB(value);
    this.save();
    return this.ramMB;
  }

  /** Infos envoyées à l'interface pour régler le curseur. */
  getConfig() {
    return {
      ramMB: this.ramMB,
      ramGB: this.ramMB / 1024,
      totalGB: totalRamGB(),
      minMB: MIN_RAM_MB,
      maxMB: maxRamMB(),
      stepMB: STEP_MB,
    };
  }

  /**
   * Objet `memory` pour eml-lib : { min, max } en Mo.
   * Piège de la lib : si max <= min, elle ignore le max et retombe à 1023 Mo.
   * On garantit donc toujours max > min (min = la moitié du max, plafonné à 2 Go).
   */
  get launcherMemory() {
    const min = Math.max(512, Math.min(2048, Math.floor(this.ramMB / 2)));
    return { min, max: this.ramMB };
  }
}
