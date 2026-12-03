import { randomUUID } from 'node:crypto';

export type AnswerMode = 'choice' | 'text';
export type AttemptResult = 'correct' | 'incorrect' | 'skipped' | 'timed-out';
export type GameStatus = 'active' | 'finished';

export interface GameSettings {
  playerName: string;
  maxNumber: number;
  tables: number[];
  attemptsTotal: number;
  answerMode: AnswerMode;
}

export interface Question { a: number; b: number; isRetry: boolean }
export interface Attempt extends Question {
  id: string;
  sequence: number;
  submittedAnswer: number | null;
  result: AttemptResult;
  correctAnswer: number;
  createdAt: string;
}

export interface Game {
  id: string;
  playerName: string;
  maxNumber: number;
  tables: number[];
  attemptsTotal: number;
  answerMode: AnswerMode;
  status: GameStatus;
  startedAt: string;
  finishedAt: string | null;
  elapsedSeconds: number;
  attempts: Attempt[];
  retryQueue: Question[];
  questionPool: Question[];
  currentQuestion: Question | null;
}

export function validateSettings(input: unknown): GameSettings {
  if (!input || typeof input !== 'object') throw new Error('Game settings are required.');
  const value = input as Record<string, unknown>;
  const playerName = typeof value.playerName === 'string' ? value.playerName.trim() : '';
  if (!playerName || playerName.length > 40) throw new Error('Enter a player name up to 40 characters.');
  const maxNumber = Number(value.maxNumber);
  if (!Number.isInteger(maxNumber) || maxNumber < 2 || maxNumber > 20) throw new Error('Maximum number must be between 2 and 20.');
  const attemptsTotal = Number(value.attemptsTotal);
  if (!Number.isInteger(attemptsTotal) || attemptsTotal < 5 || attemptsTotal > 100) throw new Error('Attempts must be between 5 and 100.');
  const answerMode = value.answerMode;
  if (answerMode !== 'choice' && answerMode !== 'text') throw new Error('Choose an answer mode.');
  const rawTables = value.tables;
  const tables = rawTables == null ? [] : Array.isArray(rawTables) ? [...new Set(rawTables.map(Number))] : null;
  if (!tables || tables.some((table) => !Number.isInteger(table) || table < 2 || table > maxNumber)) {
    throw new Error('Selected tables must be between 2 and the maximum number.');
  }
  return { playerName, maxNumber, tables, attemptsTotal, answerMode };
}

function shuffle<T>(values: T[]): T[] {
  for (let index = values.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1));
    [values[index], values[target]] = [values[target], values[index]];
  }
  return values;
}

export function createGame(settings: GameSettings): Game {
  const tableFilter = new Set(settings.tables);
  const questionPool = shuffle(Array.from({ length: settings.maxNumber - 1 }, (_, index) => index + 2)
    .flatMap((a) => Array.from({ length: settings.maxNumber - 1 }, (_, index) => index + 2)
      .filter((b) => tableFilter.size === 0 || tableFilter.has(a) || tableFilter.has(b))
      .map((b) => ({ a, b, isRetry: false }))));
  const now = new Date().toISOString();
  const game: Game = {
    id: randomUUID(), playerName: settings.playerName, maxNumber: settings.maxNumber,
    tables: settings.tables, attemptsTotal: settings.attemptsTotal, answerMode: settings.answerMode,
    status: 'active', startedAt: now, finishedAt: null, elapsedSeconds: 0,
    attempts: [], retryQueue: [], questionPool, currentQuestion: null
  };
  game.currentQuestion = nextQuestion(game);
  return game;
}

export function nextQuestion(game: Game): Question | null {
  if (game.attempts.length >= game.attemptsTotal || game.status === 'finished') return null;
  if (game.retryQueue.length) return game.retryQueue.shift()!;
  if (!game.questionPool.length) {
    const tableFilter = new Set(game.tables);
    game.questionPool = shuffle(Array.from({ length: game.maxNumber - 1 }, (_, index) => index + 2)
      .flatMap((a) => Array.from({ length: game.maxNumber - 1 }, (_, index) => index + 2)
        .filter((b) => tableFilter.size === 0 || tableFilter.has(a) || tableFilter.has(b))
        .map((b) => ({ a, b, isRetry: false }))));
  }
  return game.questionPool.pop() ?? null;
}

export function submitAttempt(game: Game, result: AttemptResult, submittedAnswer: number | null): Attempt {
  if (game.status !== 'active' || !game.currentQuestion) throw new Error('This game has no active question.');
  if (game.attempts.length >= game.attemptsTotal) throw new Error('The attempt limit has been reached.');
  if (submittedAnswer !== null && (!Number.isInteger(submittedAnswer) || submittedAnswer < 0)) throw new Error('Answer must be a non-negative whole number.');
  if (result === 'incorrect' && submittedAnswer === null) throw new Error('An incorrect answer is required.');
  const isCorrect = submittedAnswer === game.currentQuestion.a * game.currentQuestion.b;
  if ((result === 'correct') !== isCorrect) throw new Error('Answer result does not match the question.');
  if ((result === 'skipped' || result === 'timed-out') && submittedAnswer !== null) throw new Error('Skipped and timed-out answers must be empty.');
  const q = game.currentQuestion;
  const attempt: Attempt = {
    id: randomUUID(), sequence: game.attempts.length + 1, a: q.a, b: q.b,
    isRetry: q.isRetry, submittedAnswer, result, correctAnswer: q.a * q.b,
    createdAt: new Date().toISOString()
  };
  game.attempts.push(attempt);
  if (result !== 'correct') game.retryQueue.push({ a: q.a, b: q.b, isRetry: true });
  game.currentQuestion = nextQuestion(game);
  if (!game.currentQuestion) finishGame(game);
  return attempt;
}

export function finishGame(game: Game): void {
  if (game.status === 'finished') return;
  game.status = 'finished';
  game.finishedAt = new Date().toISOString();
  game.currentQuestion = null;
}

export function getCounts(attempts: Attempt[]) {
  return {
    correct: attempts.filter((a) => a.result === 'correct').length,
    incorrect: attempts.filter((a) => a.result === 'incorrect').length,
    skipped: attempts.filter((a) => a.result === 'skipped').length,
    timedOut: attempts.filter((a) => a.result === 'timed-out').length
  };
}

export function getAccuracy(attempts: Attempt[]) {
  const correct = getCounts(attempts).correct;
  const percent = attempts.length === 0 ? 0 : Math.round((correct / attempts.length) * 100);
  return `${correct} out of ${attempts.length} correct - ${percent}%`;
}

export function getQuestionStatistics(attempts: Attempt[]) {
  const groups = new Map<string, { factors: [number, number]; correct: number; total: number }>();
  for (const attempt of attempts) {
    const factors: [number, number] = [Math.min(attempt.a, attempt.b), Math.max(attempt.a, attempt.b)];
    const key = `${factors[0]}x${factors[1]}`;
    const stats = groups.get(key) ?? { factors, correct: 0, total: 0 };
    stats.total += 1;
    if (attempt.result === 'correct') stats.correct += 1;
    groups.set(key, stats);
  }
  return [...groups.values()].map(({ factors, correct, total }) => ({ factors, correct, total, accuracy: `${correct} out of ${total} correct - ${Math.round(correct / total * 100)}%` }));
}
