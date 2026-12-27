// Usage : SITE_URL=https://mon-site.fr npm run build:win
import { readFile, writeFile } from 'node:fs/promises';
import { build, Platform } from 'electron-builder';

const targets = { windows: Platform.WINDOWS, linux: Platform.LINUX, macos: Platform.MAC };
const target = targets[process.argv[2]];
if (!target) throw new Error('Choisis windows, linux ou macos.');

const file = new URL('../config.json', import.meta.url);
const config = JSON.parse(await readFile(file, 'utf8'));
if (process.env.SITE_URL) config.siteUrl = process.env.SITE_URL;
if (process.env.AZURIOM_URL) config.azuriomUrl = process.env.AZURIOM_URL;
for (const key of ['siteUrl', 'azuriomUrl']) config[key] = config[key].trim().replace(/\/+$/, '');

// Les mots de passe transitent par ces adresses : HTTPS obligatoire dans la version distribuée.
if (!config.siteUrl.startsWith('https://') || (config.azuriomUrl && !config.azuriomUrl.startsWith('https://'))) {
  console.error("Indique l'adresse https:// du site dans config.json ou dans la variable SITE_URL.");
  process.exit(1);
}
await writeFile(file, `${JSON.stringify(config, null, 2)}\n`);
await build({ targets: target.createTarget(), publish: 'never' });
