import type { EventDto, LoginResponse } from '@ticketbox/shared';

/** Абсолютный URL относительно текущего origin (в браузере — Vite-прокси, в jsdom — location). */
export function apiUrl(path: string): string {
  return new URL(path, window.location.origin).toString();
}

export async function fetchEvents(): Promise<EventDto[]> {
  const response = await fetch(apiUrl('/api/events'));
  if (!response.ok) throw new Error(`GET /api/events → ${response.status}`);
  return (await response.json()) as EventDto[];
}

export async function login(email: string, password: string): Promise<LoginResponse> {
  const response = await fetch(apiUrl('/api/login'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) throw new Error(response.status === 401 ? 'Неверный email или пароль' : `POST /api/login → ${response.status}`);
  return (await response.json()) as LoginResponse;
}
