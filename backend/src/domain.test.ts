import { describe, expect, it } from 'vitest';
import { createGame, getAccuracy, getCounts, getQuestionStatistics, submitAttempt, validateSettings } from './domain.js';

const settings = (overrides = {}) => validateSettings({ playerName: 'Mila', maxNumber: 5, tables: [], attemptsTotal: 5, answerMode: 'choice', ...overrides });

describe('game rules', () => {
  it('validates the name, range, attempt count and answer mode', () => {
    expect(() => settings({ playerName: ' ' })).toThrow();
    expect(() => settings({ maxNumber: 21 })).toThrow();
    expect(() => settings({ attemptsTotal: 4 })).toThrow();
    expect(() => settings({ answerMode: 'other' })).toThrow();
  });

  it('generates factors from 2 through the configured maximum and applies selected tables', () => {
    const game = createGame(settings({ maxNumber: 8, tables: [3] }));
    const questions = [...game.questionPool, ...(game.currentQuestion ? [game.currentQuestion] : [])];
    expect(questions.length).toBeGreaterThan(0);
    expect(questions.every(({ a, b }) => a >= 2 && b >= 2 && a <= 8 && b <= 8 && (a === 3 || b === 3))).toBe(true);
  });

  it('retries an incorrect question with its original factor order and counts retry in the total', () => {
    const game = createGame(settings());
    const question = game.currentQuestion!;
    submitAttempt(game, 'incorrect', 999);
    expect(game.currentQuestion).toEqual({ ...question, isRetry: true });
    submitAttempt(game, 'correct', question.a * question.b);
    expect(game.attempts).toHaveLength(2);
    expect(game.attempts[1].isRetry).toBe(true);
    expect(game.attempts[1].a).toBe(question.a);
    expect(game.attempts[1].b).toBe(question.b);
  });

  it('counts outcomes separately and formats accuracy', () => {
    const game = createGame(settings());
    const outcomes = ['correct', 'incorrect', 'skipped', 'timed-out'] as const;
    for (const outcome of outcomes) {
      if (game.status !== 'active') break;
      const q = game.currentQuestion!;
      submitAttempt(game, outcome, outcome === 'correct' ? q.a * q.b : outcome === 'incorrect' ? 0 : null);
    }
    expect(getCounts(game.attempts)).toEqual({ correct: 1, incorrect: 1, skipped: 1, timedOut: 1 });
    expect(getAccuracy(game.attempts)).toBe('1 out of 4 correct - 25%');
  });

  it('fills the configured attempt count even when the selected table has few questions', () => {
    const game = createGame(settings({ maxNumber: 2, tables: [2], attemptsTotal: 7 }));
    while (game.status === 'active') submitAttempt(game, 'skipped', null);
    expect(game.attempts).toHaveLength(7);
    expect(game.status).toBe('finished');
  });

  it('combines reversed factor order in the shared table statistic', () => {
    const game = createGame(settings({ maxNumber: 4, attemptsTotal: 5 }));
    for (const [a, b] of [[2, 3], [3, 2]] as const) {
      game.currentQuestion = { a, b, isRetry: false };
      submitAttempt(game, 'correct', a * b);
    }
    expect(getQuestionStatistics(game.attempts)).toEqual([{ factors: [2, 3], correct: 2, total: 2, accuracy: '2 out of 2 correct - 100%' }]);
  });
});
