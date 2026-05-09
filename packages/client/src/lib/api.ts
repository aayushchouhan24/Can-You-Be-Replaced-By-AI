import { getAuthHeader, refreshAccessToken } from "./auth";

export async function apiFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers || {});
  const authHeaders = getAuthHeader();
  for (const [key, value] of Object.entries(authHeaders)) {
    headers.set(key, value);
  }

  const requestInit: RequestInit = {
    ...init,
    headers,
    credentials: "include",
  };

  let response = await fetch(input, requestInit);
  if (response.status !== 401) {
    return response;
  }

  const refreshed = await refreshAccessToken();
  if (!refreshed?.token) {
    return response;
  }

  const retryHeaders = new Headers(init.headers || {});
  const retryAuth = getAuthHeader();
  for (const [key, value] of Object.entries(retryAuth)) {
    retryHeaders.set(key, value);
  }

  response = await fetch(input, {
    ...init,
    headers: retryHeaders,
    credentials: "include",
  });

  return response;
}
