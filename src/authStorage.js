const TOKEN_KEY = 'slack-token';
const LEGACY_TOKEN_KEY = 'team-chat-token';

export function getToken() {
  const currentToken = localStorage.getItem(TOKEN_KEY);
  if (currentToken) return currentToken;

  const legacyToken = localStorage.getItem(LEGACY_TOKEN_KEY);
  if (legacyToken) {
    localStorage.setItem(TOKEN_KEY, legacyToken);
    localStorage.removeItem(LEGACY_TOKEN_KEY);
  }
  return legacyToken;
}

export function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(LEGACY_TOKEN_KEY);
}
