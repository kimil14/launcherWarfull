import { app, BrowserWindow, ipcMain, safeStorage, shell } from 'electron';
import { readFileSync } from 'node:fs';
import { readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Launcher } from 'eml-lib';
import { createAuth, SessionExpired } from './lib/auth.js';
import { syncFiles } from './lib/sync.js';
import { RamSettings } from './lib/ram.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(readFileSync(path.join(__dirname, 'config.json'), 'utf8'));
const auth = createAuth(config);
const sessionFile = () => path.join(app.getPath('userData'), 'session');

let window = null;
let session = null;
let playing = false;

// --- Réglage de la RAM (choisi par le joueur, borné selon son PC, sauvegardé) ---

let ramSettings = null;
function getRamSettings() {
  // Créé à la première utilisation (après le démarrage d'Electron) :
  // la valeur sauvegardée est relue dans settings.json, à côté de la session.
  ramSettings ??= new RamSettings(path.join(app.getPath('userData'), 'settings.json'));
  return ramSettings;
}

// --- Session : chiffrée par le système, jamais transmise à la fenêtre ---

async function saveSession(value) {
  session = value;
  if (!value) return rm(sessionFile(), { force: true });
  if (safeStorage.isEncryptionAvailable()) {
    await writeFile(sessionFile(), safeStorage.encryptString(JSON.stringify(value)), { mode: 0o600 });
  }
}

async function loadSession() {
  try {
    const value = JSON.parse(safeStorage.decryptString(await readFile(sessionFile())));
    return value.type === auth.type ? value : null;
  } catch {
    return null;
  }
}

async function verifySession() {
  try {
    const result = await auth.verify(session);
    await saveSession(result.session);
    return result;
  } catch (error) {
    if (error instanceof SessionExpired) await saveSession(null);
    throw error;
  }
}

// --- Fenêtre ---

function send(channel, value) {
  if (window && !window.isDestroyed()) window.webContents.send(channel, value);
}
const status = (text) => send('launch-status', text);

function createWindow() {
  window = new BrowserWindow({
    width: 480,
    height: 620,
    useContentSize: true,
    resizable: false,
    autoHideMenuBar: true,
    backgroundColor: '#12170f',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => event.preventDefault());
  window.loadFile(path.join(__dirname, 'index.html'));
}

// --- Actions demandées par la fenêtre ---

function handle(channel, action) {
  ipcMain.handle(channel, async (_event, payload) => {
    try {
      return { success: true, ...(await action(payload)) };
    } catch (error) {
      console.error(`[${channel}]`, error);
      return { success: false, error: error.message, expired: error instanceof SessionExpired };
    }
  });
}

handle('restore-session', async () => {
  session = await loadSession();
  return session ? { username: (await verifySession()).username } : {};
});

handle('login', async ({ identifier, password, code }) => {
  const result = await auth.login({ identifier, password, code });
  if (result.needsCode) return { needsCode: true };
  await saveSession(result.session);
  return { username: result.username };
});

handle('logout', async () => {
  const old = session;
  await saveSession(null);
  if (old) await auth.logout(old).catch(() => {});
});

handle('open-signup', () => shell.openExternal(auth.signupUrl).then(() => ({})));

// --- RAM : la fenêtre demande les limites du PC et envoie le choix du joueur ---

handle('get-ram-settings', async () => getRamSettings().getConfig());

handle('set-ram', async (ramMB) => {
  const applied = getRamSettings().setRamMB(ramMB);
  return { ramMB: applied, ramGB: applied / 1024 };
});

handle('launch-game', async () => {
  if (playing) throw new Error('Le jeu est déjà lancé.');
  if (!session) throw new SessionExpired();
  playing = true;
  try {
    status('Vérification du compte…');
    const { account } = await verifySession();

    const launcher = new Launcher({
      root: config.root,
      account,
      minecraft: config.minecraft,
      // RAM choisie par le joueur (en Mo, bornée selon son PC — voir lib/ram.js).
      memory: getRamSettings().launcherMemory,
      // eml-lib supprimerait les mods qu'elle ne connaît pas : lib/sync.js s'en charge.
      cleaning: { enabled: false },
    });

    status('Vérification des mods…');
    await syncFiles({
      siteUrl: config.siteUrl,
      root: launcher.config.root,
      onProgress: (progress) => send('download-progress', progress),
    });

    const steps = {
      launch_compute_download: 'Vérification de Minecraft…',
      launch_download: 'Téléchargement de Minecraft…',
      launch_install_loader: 'Installation de NeoForge…',
      launch_patch_loader: 'Préparation de NeoForge…',
      launch_check_java: 'Vérification de Java…',
      launch_launch: 'Minecraft est lancé. Bon jeu !',
    };
    for (const [event, text] of Object.entries(steps)) launcher.on(event, () => status(text));
    launcher.on('download_progress', ({ total, downloaded }) => {
      const percent = total.size ? Math.min(100, Math.round((downloaded.size / total.size) * 100)) : 0;
      send('download-progress', { percent, file: `${downloaded.amount} fichiers sur ${total.amount}` });
    });
    let exitCode = 0;
    launcher.on('launch_close', (code) => {
      exitCode = code;
    });
    launcher.on('launch_debug', (line) => console.log(line));

    // launch() se termine quand le joueur ferme le jeu.
    await launcher.launch();
    if (exitCode !== 0) {
      throw new Error(`Minecraft s’est arrêté (code ${exitCode}). Détails : ${path.join(launcher.config.root, 'logs', 'latest.log')}`);
    }
  } finally {
    playing = false;
  }
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (window?.isMinimized()) window.restore();
    window?.focus();
  });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(createWindow);
}
