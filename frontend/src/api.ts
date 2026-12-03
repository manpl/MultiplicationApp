import type { Game, Result, Summary } from './types';

const API_URL = import.meta.env.VITE_API_URL ?? '';
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}/api${path}`, { ...init, headers: { 'Content-Type': 'application/json', ...init?.headers } });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? 'Something went wrong.');
  return body as T;
}

export const api = {
  start: (settings: { playerName: string; maxNumber: number; tables: number[]; attemptsTotal: number; answerMode: 'choice' | 'text' }) =>
    request<Game>('/games', { method: 'POST', body: JSON.stringify(settings) }),
  answer: (id: string, result: Result, submittedAnswer: number | null) =>
    request<{ attempt: Game['attempts'][number]; game: Game }>(`/games/${id}/attempts`, { method: 'POST', body: JSON.stringify({ result, submittedAnswer }) }),
  finish: (id: string, elapsedSeconds: number) => request<Game>(`/games/${id}/finish`, { method: 'POST', body: JSON.stringify({ elapsedSeconds }) }),
  summary: (id: string) => request<Summary>(`/games/${id}/summary`)
};
