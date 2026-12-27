# Warfull Launcher

## Tester sur ton PC

```
cd launcher
npm install
npm start
```

Le site doit tourner à l'adresse `siteUrl` de `config.json`. Les versions de Minecraft et NeoForge se règlent dans ce même fichier.

## Compiler à la demande avec GitHub

1. Envoie tout le projet dans un dépôt GitHub **public** (les joueurs téléchargent depuis ses releases), branche `main`.
2. Dépôt > Settings > Secrets and variables > Actions > Variables : ajoute `SITE_URL`, par exemple `https://mon-site.fr`.
3. Onglet Actions > Compiler le launcher > Run workflow : choisis `windows`, `linux`, `macos` ou `all`.

Chaque modification du dossier `launcher/` sur `main` recompile aussi les trois versions.

Pour utiliser les boutons de la page Administration, définis sur le site :

- `GITHUB_REPO` : `utilisateur/depot`
- `GITHUB_TOKEN` : jeton GitHub limité à ce dépôt, avec le droit « Actions : lecture et écriture »
- `GITHUB_BRANCH` : seulement si la branche n'est pas `main`

`GITHUB_REPO` suffit pour afficher les téléchargements sur l'accueil.

## Compiler sur ta machine

Mets l'adresse `https://` du site dans `config.json`, puis lance `npm run build:win`, `build:linux` ou `build:mac`. Le résultat est dans `dist/`. La version Windows se compile sous Windows (ou avec Wine), la version macOS uniquement sur un Mac.

## Tu as déjà un site Azuriom ?

Active l'API d'authentification dans Azuriom, puis mets son adresse dans `azuriomUrl` (ou la variable GitHub `AZURIOM_URL`). Les joueurs utiliseront leurs comptes Azuriom, double authentification comprise. Les mods viennent toujours de `siteUrl`.

## Fichiers des mods

Le site les garde dans `storage/`, ou dans le dossier indiqué par `STORAGE_DIR`. Ce dossier doit être conservé entre deux déploiements et sauvegardé avec la base de données.

## Sécurité du serveur de jeu

Le compte du site protège le launcher, mais la session Minecraft reste hors ligne. Sur un serveur en `online-mode=false`, quelqu'un peut prendre le pseudo d'un autre avec un autre launcher. Ajoute un mod d'authentification ou une liste blanche côté serveur, ou passe aux comptes Microsoft.
