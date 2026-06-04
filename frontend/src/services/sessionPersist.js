/**
 * Persist JWT + user profile only (never private crypto keys).
 */

const SESSION_KEY = 'sc_auth_session';

export function persistAuthSession({ token, refreshToken, user, unknownDevice = false }) {
  if (!token || !user) return;
  sessionStorage.setItem(
    SESSION_KEY,
    JSON.stringify({
      token,
      refreshToken: refreshToken || null,
      user,
      unknownDevice: Boolean(unknownDevice),
    })
  );
}

export function loadAuthSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data?.token || !data?.user) return null;
    return data;
  } catch {
    return null;
  }
}

export function clearAuthSession() {
  sessionStorage.removeItem(SESSION_KEY);
}
