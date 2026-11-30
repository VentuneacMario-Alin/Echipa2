import type { PaginatedResult } from "./types";

// API-ul ruleaza pe portul 8080, pe acelasi host ca frontend-ul (cookie-ul de sesiune ramane valid).
export const API_BASE = `${window.location.protocol}//${window.location.hostname}:8080`;

let onUnauthorized: () => void = () => {};

export function setUnauthorizedHandler(handler: () => void): void {
  onUnauthorized = handler;
}

interface ValidationIssue {
  loc?: Array<string | number>;
  msg?: string;
}

function errorMessage(detail: unknown): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0] as ValidationIssue;
    const field = Array.isArray(first.loc) ? String(first.loc[first.loc.length - 1]) : "";
    if (first.msg) return field ? `${field}: ${first.msg}` : first.msg;
  }
  return "Cererea nu a putut fi finalizată.";
}

async function rawRequest(path: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      credentials: "include",
    });
  } catch {
    throw new Error("Serverul nu răspunde. Verifică dacă backend-ul este pornit.");
  }

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { detail?: unknown } | null;
    if (response.status === 401 && !path.startsWith("/auth/login")) {
      onUnauthorized();
    }
    throw new Error(errorMessage(payload?.detail));
  }

  return response;
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await rawRequest(path, options);
  if (response.status === 204) return null as T;
  return (await response.json().catch(() => null)) as T;
}

export async function apiPaginated<T>(path: string, options: RequestInit = {}): Promise<PaginatedResult<T>> {
  const response = await rawRequest(path, options);
  const items = ((await response.json().catch(() => [])) as T[]) || [];
  const totalHeader = response.headers.get("X-Total-Count");
  const total = totalHeader !== null ? Number(totalHeader) : items.length;
  return { items, total: Number.isFinite(total) ? total : items.length };
}
