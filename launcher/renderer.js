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
