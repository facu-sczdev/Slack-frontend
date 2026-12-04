const TOKEN_KEY = 'slack-token';
const LEGACY_TOKEN_KEY = 'team-chat-token';
const WORKSPACE_KEY = 'slack-workspace-id';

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

export function getWorkspaceId() {
  return localStorage.getItem(WORKSPACE_KEY);
}

export function setWorkspaceId(workspaceId) {
  if (workspaceId) {
    localStorage.setItem(WORKSPACE_KEY, workspaceId);
  } else {
    localStorage.removeItem(WORKSPACE_KEY);
  }
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(LEGACY_TOKEN_KEY);
  localStorage.removeItem(WORKSPACE_KEY);
}
