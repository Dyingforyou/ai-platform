export function csrf() {
  return document.cookie.split("; ").find((v) => v.startsWith("eai_csrf="))?.split("=")[1] ?? "";
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const hasBody = init.body !== undefined && init.body !== null;
  const headers: HeadersInit = {
    ...(hasBody ? { "content-type": "application/json" } : {}),
    ...(method !== "GET" && method !== "HEAD"
      ? { "x-csrf-token": decodeURIComponent(csrf()) }
      : {}),
    ...init.headers,
  };
  const response = await fetch(`/api/v1${path}`, {
    ...init,
    credentials: "include",
    headers,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message ?? "Request failed");
  return data as T;
}
