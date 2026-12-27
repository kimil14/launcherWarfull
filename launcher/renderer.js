const $ = (id) => document.getElementById(id);
const form = $('login');

function show(view) {
  for (const id of ['loading', 'login', 'play']) $(id).hidden = id !== view;
}
function showError(message) {
  $('error').hidden = !message;
  $('error').textContent = message ?? '';
}
function showPlayer(username) {
  $('username').textContent = username;
  show('play');
  $('start').focus();
}
function resetProgress() {
  $('bar').hidden = true;
  $('file').textContent = '';
}

launcher.onStatus((text) => {
  $('status').textContent = text;
  resetProgress();
});
launcher.onProgress(({ percent, file }) => {
  $('bar').hidden = false;
  $('bar').value = percent;
  $('file').textContent = `${percent} %, ${file}`;
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = form.querySelector('.primary');
  button.disabled = true;
  showError();
  const result = await launcher.login(Object.fromEntries(new FormData(form)));
  button.disabled = false;
  if (!result.success) return showError(result.error);
  if (result.needsCode) {
    $('code').hidden = false;
    return form.elements.code.focus();
  }
  form.reset();
  $('code').hidden = true;
  showPlayer(result.username);
});

$('signup').addEventListener('click', () => launcher.openSignup());

$('logout').addEventListener('click', async () => {
  showError();
  await launcher.logout();
  show('login');
});

$('start').addEventListener('click', async () => {
  showError();
  resetProgress();
  $('start').disabled = $('logout').disabled = true;
  $('activity').hidden = false;
  const result = await launcher.play();
  $('start').disabled = $('logout').disabled = false;
  $('activity').hidden = true;
  if (!result.success) {
    showError(result.error);
    if (result.expired) show('login');
  }
});

launcher.restore().then((result) => {
  if (result.username) return showPlayer(result.username);
  show('login');
  if (!result.success) showError(result.error);
});

const ramRange = document.getElementById('ramRange');
const ramValue = document.getElementById('ramValue');
const ramInfo = document.getElementById('ramInfo');
const formatGB = (mb) => `${(mb / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Go`;

// Au démarrage : limites selon le PC du joueur + valeur sauvegardée
const cfg = await window.api.getRamSettings(); // ? adaptez au nom exposé par votre preload
if (cfg.success) {
  ramRange.min = cfg.minMB;
  ramRange.max = cfg.maxMB;
  ramRange.step = cfg.stepMB;
  ramRange.value = cfg.ramMB; // automatiquement borné côté main
  ramValue.textContent = formatGB(cfg.ramMB);
  ramInfo.textContent = `Votre PC : ${cfg.totalGB} Go — au-delà de ${formatGB(cfg.maxMB)}, le système manque de mémoire.`;
}

// Pendant le déplacement : libellé uniquement
ramRange.addEventListener('input', () => {
  ramValue.textContent = formatGB(Number(ramRange.value));
});

// Au relâchement : sauvegarde (le main re-borne et renvoie la valeur appliquée)
ramRange.addEventListener('change', async () => {
  const res = await window.api.setRam(Number(ramRange.value));
  if (res.success) {
    ramRange.value = res.ramMB;
    ramValue.textContent = formatGB(res.ramMB);
  }
});
