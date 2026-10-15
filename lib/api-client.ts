'use client';

export async function api<T = unknown>(url: string, init?: RequestInit): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string; errors?: Record<string, string> }> {
  try {
    const res = await fetch(url, { ...init, headers: init?.body instanceof FormData ? init?.headers : { 'content-type': 'application/json', ...init?.headers } });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, status: res.status, error: body.error ?? '요청을 처리하지 못했어요', errors: body.errors };
    return { ok: true, data: body as T };
  } catch {
    return { ok: false, status: 0, error: '네트워크에 연결되지 않았어요' };
  }
}
