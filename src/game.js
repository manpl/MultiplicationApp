export const outcomes = ['correct', 'incorrect', 'skipped', 'timed-out'];

export function orderedPairs(max, selected = []) {
  const pairs = [];
  for (let a = 2; a <= max; a++) {
    for (let b = 2; b <= max; b++) {
      if (!selected.length || selected.includes(a) || selected.includes(b)) pairs.push({ a, b });
    }
  }
  return pairs;
}

export function shuffled(items, random = Math.random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function nextQuestion(game, random = Math.random) {
  if (game.attempts.length >= game.config.total) return null;
  const retries = game.retries;
  const useRetry = retries.length && (game.newSinceRetry >= 1 || game.pool.length === 0);
  if (useRetry) {
    const [question, ...remaining] = retries;
    return { question: { ...question, retryOf: question.retryOf ?? question.sourceAttempt }, retries: remaining, pool: game.pool, newSinceRetry: 0 };
  }
  let pool = game.pool;
  if (!pool.length) pool = shuffled(orderedPairs(game.config.max, game.config.selected), random);
  const [question, ...remaining] = pool;
  return { question: { ...question, retryOf: null }, retries, pool: remaining, newSinceRetry: game.newSinceRetry + 1 };
}

export function createGame(config, random = Math.random) {
  const base = { config, attempts: [], retries: [], pool: shuffled(orderedPairs(config.max, config.selected), random), newSinceRetry: 0 };
  return { ...base, ...nextQuestion(base, random), phase: 'asking', paused: false, activeMs: 0, questionMs: 0, feedbackMs: 0 };
}

export function recordAttempt(game, outcome, answer, id = crypto.randomUUID()) {
  const attempt = {
    id, sequence: game.attempts.length + 1, a: game.question.a, b: game.question.b,
    answer, outcome, elapsedMs: Math.round(game.questionMs), retryOf: game.question.retryOf,
  };
  const retries = outcome === 'correct' ? game.retries : [...game.retries, {
    a: attempt.a, b: attempt.b, retryOf: attempt.retryOf ?? attempt.id, sourceAttempt: attempt.id,
  }];
  return { ...game, attempts: [...game.attempts, attempt], retries, phase: 'feedback', feedbackMs: 0 };
}

export function advance(game, random = Math.random) {
  const next = nextQuestion(game, random);
  return next ? { ...game, ...next, phase: 'asking', questionMs: 0, feedbackMs: 0 } : { ...game, phase: 'summary' };
}

export function counts(attempts) {
  const result = Object.fromEntries(outcomes.map(outcome => [outcome, 0]));
  for (const attempt of attempts) result[attempt.outcome]++;
  return result;
}

export function accuracy(attempts) {
  const correct = counts(attempts).correct;
  return `${correct} out of ${attempts.length} correct — ${attempts.length ? Math.round(correct / attempts.length * 100) : 0}%`;
}

export function factStats(attempts) {
  const facts = new Map();
  for (const attempt of attempts) {
    const key = [attempt.a, attempt.b].sort((a, b) => a - b).join(' × ');
    const item = facts.get(key) ?? { key, correct: 0, total: 0 };
    item.total++;
    if (attempt.outcome === 'correct') item.correct++;
    facts.set(key, item);
  }
  return [...facts.values()].sort((a, b) => a.key.localeCompare(b.key, undefined, { numeric: true }));
}

export function choices(a, b, max, random = Math.random) {
  const answer = a * b;
  const options = new Set([answer]);
  const candidates = shuffled(Array.from({ length: Math.max(max * max + 3, 6) }, (_, i) => i + 1).filter(n => n !== answer), random);
  for (const n of candidates) {
    options.add(n);
    if (options.size === 4) break;
  }
  return shuffled([...options], random);
}

export function wrongShape(a, b, value, max) {
  if (!Number.isInteger(value) || value < 1) return { cells: [], border: false };
  const capacity = max * max;
  if (value > capacity) return { cells: Array.from({ length: capacity }, (_, i) => i), border: true };
  const rectangle = (rows, cols) => ({ cells: Array.from({ length: rows * cols }, (_, i) => Math.floor(i / cols) * max + i % cols), border: true, rows, cols });
  for (const factor of [a, b]) {
    if (value % factor === 0 && value / factor <= max && value / factor >= 1) return rectangle(factor, value / factor);
  }
  for (let factor = 2; factor <= max; factor++) {
    if (value % factor === 0 && value / factor >= 2 && value / factor <= max) return rectangle(factor, value / factor);
  }
  return { cells: Array.from({ length: value }, (_, i) => i), border: false };
}

export function formatTime(ms) {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
