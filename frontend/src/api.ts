import type { Threat, ThreatListResponse, UserPublic } from "./types";

const TOKEN_KEY = "threatpulse_token";

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function apiFetch<T>(
  path: string,
  options: RequestInit & { form?: boolean } = {},
): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  const token = getToken();
  if (token && !options.form) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(path, { ...options, headers });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const j = await res.json();
      if (j?.detail) detail = typeof j.detail === "string" ? j.detail : JSON.stringify(j.detail);
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export async function login(username: string, password: string): Promise<{ access_token: string }> {
  const body = new URLSearchParams();
  body.set("username", username);
  body.set("password", password);
  return apiFetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    form: true,
  });
}

export async function register(payload: {
  email: string;
  password: string;
  name: string;
}): Promise<UserPublic> {
  return apiFetch("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function me(): Promise<UserPublic> {
  return apiFetch("/api/auth/me");
}

export async function fetchThreats(params: {
  q?: string;
  severity?: string;
  threat_type?: string;
  skip?: number;
  limit?: number;
}): Promise<ThreatListResponse> {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.severity) sp.set("severity", params.severity);
  if (params.threat_type) sp.set("threat_type", params.threat_type);
  if (params.skip != null) sp.set("skip", String(params.skip));
  if (params.limit != null) sp.set("limit", String(params.limit));
  const q = sp.toString();
  return apiFetch(`/api/threats${q ? `?${q}` : ""}`);
}

export async function createThreat(body: {
  title: string;
  description: string;
  source: string;
  severity: string;
  threat_type: string;
  tags: string[];
  reference_url?: string | null;
}): Promise<Threat> {
  return apiFetch("/api/threats", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function triggerIngest(): Promise<{ task_id: string; status: string }> {
  return apiFetch("/api/ingest/trigger", { method: "POST" });
}

export async function ingestStatus(
  taskId: string,
): Promise<{ task_id: string; state: string; result: unknown }> {
  return apiFetch(`/api/ingest/status/${encodeURIComponent(taskId)}`);
}
