import type { ApiResponse } from '@shared/types';

const API_BASE = import.meta.env.VITE_API_URL ?? '/api';

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (!(init?.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  const rawText = await response.text();
  let json: ApiResponse<T> | null = null;
  try {
    json = JSON.parse(rawText) as ApiResponse<T>;
  } catch {
    throw new Error(
      `API returned non-JSON response (HTTP ${response.status}). Check Cloudflare API_ORIGIN and Render CLIENT_ORIGIN.`
    );
  }

  if (!response.ok || !json.success) {
    throw new Error(json.message ?? `Request failed (${response.status})`);
  }

  return json.data as T;
}
