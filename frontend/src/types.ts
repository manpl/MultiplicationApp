export type Result = 'correct' | 'incorrect' | 'skipped' | 'timed-out';
export interface Question { a: number; b: number; isRetry: boolean }
export interface Attempt extends Question { id: string; sequence: number; submittedAnswer: number | null; result: Result; correctAnswer: number; createdAt: string }
export interface Game {
  id: string; playerName: string; maxNumber: number; tables: number[]; attemptsTotal: number; answerMode: 'choice' | 'text';
  status: 'active' | 'finished'; startedAt: string; finishedAt: string | null; elapsedSeconds: number; attempts: Attempt[]; currentQuestion: Question | null;
}
export interface Summary { gameId: string; playerName: string; counts: { correct: number; incorrect: number; skipped: number; timedOut: number }; accuracy: string; totalAttempts: number; elapsedSeconds: number; attempts: Attempt[]; questionStatistics: { factors: [number, number]; correct: number; total: number; accuracy: string }[] }
