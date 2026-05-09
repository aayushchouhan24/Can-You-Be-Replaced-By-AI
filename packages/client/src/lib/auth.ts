const TOKEN_KEY = "access_token";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  isAdmin: boolean;
  profilePic?: string;
  hasPassword?: boolean;
}

export interface AuthSessionResponse {
  success: boolean;
  token?: string;
  user?: AuthUser;
  latestResult?: unknown;
  needsPassword?: boolean;
  error?: string;
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function clearToken(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
}

export function getAuthHeader(): Record<string, string> {
  const token = getToken();
  if (!token) return {};
  return { Authorization: `Bearer ${token}` };
}

let refreshPromise: Promise<AuthSessionResponse | null> | null = null;

export async function refreshAccessToken(): Promise<AuthSessionResponse | null> {
  if (typeof window === "undefined") return null;
  if (!refreshPromise) {
    refreshPromise = fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "include",
    })
      .then(async (response) => {
        if (!response.ok) return null;
        const data = (await response.json()) as AuthSessionResponse;
        if (data.token) setToken(data.token);
        return data;
      })
      .catch(() => null)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function bootstrapAuthSession(): Promise<AuthSessionResponse | null> {
  const data = await refreshAccessToken();
  return data;
}

export async function clearAuthSession(): Promise<void> {
  try {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
      headers: getAuthHeader(),
    });
  } catch {
    // ignore
  } finally {
    clearToken();
  }
}
