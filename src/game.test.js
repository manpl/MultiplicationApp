import { describe, expect, it } from 'vitest';
import { accuracy, advance, choices, createGame, factStats, orderedPairs, recordAttempt, wrongShape } from './game.js';

describe('multiplication rules', () => {
  it('uses ordered factors of at least two and filters selected numbers', () => {
    expect(orderedPairs(4).map(q => `${q.a}×${q.b}`)).toContain('3×4');
    expect(orderedPairs(4).map(q => `${q.a}×${q.b}`)).toContain('4×3');
    expect(orderedPairs(4, [2])).toHaveLength(5);
    expect(orderedPairs(4).every(q => q.a >= 2 && q.b >= 2)).toBe(true);
  });

  it('counts retries toward the total and keeps factor order', () => {
    let game = createGame({ max: 2, total: 5, selected: [], seconds: 15 }, () => 0.5);
    game = recordAttempt(game, 'incorrect', 3, 'attempt-1');
    expect(game.attempts).toHaveLength(1);
    game = advance(game, () => 0.5);
    expect(game.question).toMatchObject({ a: 2, b: 2, retryOf: 'attempt-1' });
    for (let i = 0; i < 4; i++) game = advance(recordAttempt(game, 'correct', 4), () => 0.5);
    expect(game.phase).toBe('summary');
    expect(game.attempts).toHaveLength(5);
  });

  it('creates exactly four distinct choices including the answer', () => {
    const options = choices(2, 2, 2, () => 0.5);
    expect(options).toHaveLength(4);
    expect(new Set(options).size).toBe(4);
    expect(options).toContain(4);
  });

  it('uses the requested wrong-answer visual order', () => {
    expect(wrongShape(4, 4, 12, 20)).toMatchObject({ rows: 4, cols: 3, border: true });
    expect(wrongShape(3, 3, 10, 20)).toMatchObject({ rows: 2, cols: 5, border: true });
    expect(wrongShape(3, 3, 17, 20)).toMatchObject({ border: false });
    expect(wrongShape(3, 3, 500, 20).cells).toHaveLength(400);
  });

  it('shares reversed-factor statistics and formats accuracy', () => {
    const attempts = [{ a: 3, b: 4, outcome: 'correct' }, { a: 4, b: 3, outcome: 'incorrect' }];
    expect(factStats(attempts)).toEqual([{ key: '3 × 4', correct: 1, total: 2 }]);
    expect(accuracy(attempts)).toBe('1 out of 2 correct — 50%');
  });
});
