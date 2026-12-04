import { getToken, getWorkspaceId } from './authStorage.js';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

export async function api(path, options = {}) {
  const { workspaceId: requestWorkspaceId, ...requestOptions } = options;
  const token = getToken();
  const workspaceId = requestWorkspaceId || getWorkspaceId();
  const response = await fetch(`${API_URL}${path}`, {
    ...requestOptions,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(workspaceId ? { 'X-Workspace-Id': workspaceId } : {}),
      ...options.headers
    }
  });

  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'No se pudo completar la solicitud');
  return data;
}
