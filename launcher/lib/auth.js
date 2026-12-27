import { AzAuth, CrackAuth } from 'eml-lib';

export class SessionExpired extends Error {
  constructor() {
    super('Ta session a expiré. Reconnecte-toi.');
  }
}

async function request(url, options = {}) {
  let res;
  try {
    res = await fetch(url, { ...options, signal: AbortSignal.timeout(20_000) });
  } catch {
    throw new Error('Le site ne répond pas. Vérifie ta connexion internet.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    const error = new Error(data?.error ?? `Le site a répondu avec une erreur (${res.status}).`);
    error.status = res.status;
    throw error;
  }
  return data;
}

/** Comptes de ce site. Une session vaut { type: 'site', token }. */
function siteProvider(siteUrl) {
  const bearer = (session) => ({ Authorization: `Bearer ${session.token}` });
  return {
    type: 'site',
    signupUrl: `${siteUrl}/inscription`,
    async login({ identifier, password }) {
      const data = await request(`${siteUrl}/api/launcher/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });
      return { session: { type: 'site', token: data.token }, username: data.user.username };
    },
    async verify(session) {
      try {
        const { user } = await request(`${siteUrl}/api/launcher/me`, { headers: bearer(session) });
        // Le pseudo vient toujours du site, jamais de la fenêtre du launcher.
        return { session, username: user.username, account: new CrackAuth().auth(user.username) };
      } catch (error) {
        throw error.status === 401 ? new SessionExpired() : error;
      }
    },
    logout: (session) => request(`${siteUrl}/api/launcher/logout`, { method: 'POST', headers: bearer(session) }),
  };
}

/** Comptes d'un site Azuriom existant. Une session vaut { type: 'azuriom', account }. */
function azuriomProvider(url) {
  const auth = new AzAuth(url);
  const wrap = (account) => ({ session: { type: 'azuriom', account }, username: account.name, account });
  return {
    type: 'azuriom',
    signupUrl: `${url}/user/register`,
    async login({ identifier, password, code }) {
      try {
        return wrap(await auth.auth(identifier, password, code || undefined));
      } catch (error) {
        if (error.code === 'TWOFA_CODE_REQUIRED') return { needsCode: true };
        throw new Error(
          /HTTP 4|invalid/i.test(error.message)
            ? 'Identifiant, mot de passe ou code incorrect.'
            : 'Le site ne répond pas. Vérifie ta connexion internet.',
        );
      }
    },
    async verify(session) {
      try {
        return wrap(await auth.verify(session.account));
      } catch (error) {
        if (/HTTP 4/.test(error.message)) throw new SessionExpired();
        throw new Error('Le site ne répond pas. Vérifie ta connexion internet.');
      }
    },
    logout: (session) => auth.logout(session.account),
  };
}

export const createAuth = ({ siteUrl, azuriomUrl }) =>
  azuriomUrl ? azuriomProvider(azuriomUrl) : siteProvider(siteUrl);
