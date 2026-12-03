import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { GameRepository } from './database.js';
import { GameService } from './gameService.js';

describe('game service and SQLite persistence', () => {
  let directory = '';
  let repository: GameRepository | undefined;
  afterEach(() => {
    repository?.close(); repository = undefined;
    if (directory) rmSync(directory, { recursive: true, force: true });
    directory = '';
  });

  it('starts a game, saves attempts and returns its summary', () => {
    directory = mkdtempSync(join(tmpdir(), 'multiplication-app-'));
    repository = new GameRepository(join(directory, 'test.sqlite'));
    const service = new GameService(repository);
    const start = service.start({ playerName: 'Mila', maxNumber: 4, tables: [], attemptsTotal: 5, answerMode: 'text' });
    expect(start.currentQuestion?.a).toBeGreaterThanOrEqual(2);
    expect(start.currentQuestion?.b).toBeGreaterThanOrEqual(2);
    for (let i = 0; i < 5; i += 1) service.recordAttempt(start.id, 'skipped', null);
    const summary = service.summary(start.id);
    expect(summary.totalAttempts).toBe(5);
    expect(summary.counts.skipped).toBe(5);
    expect(summary.accuracy).toBe('0 out of 5 correct - 0%');
    expect(repository.get(start.id)?.status).toBe('finished');
  });

  it('rejects invalid game settings', () => {
    directory = mkdtempSync(join(tmpdir(), 'multiplication-app-'));
    repository = new GameRepository(join(directory, 'test.sqlite'));
    const service = new GameService(repository);
    expect(() => service.start({ playerName: '', maxNumber: 21, attemptsTotal: 2, answerMode: 'unknown' })).toThrow();
  });

  it('persists active elapsed time when a game is finished', () => {
    directory = mkdtempSync(join(tmpdir(), 'multiplication-app-'));
    repository = new GameRepository(join(directory, 'test.sqlite'));
    const service = new GameService(repository);
    const game = service.start({ playerName: 'Ewa', maxNumber: 5, tables: [], attemptsTotal: 5, answerMode: 'choice' });
    service.finish(game.id, 123);
    expect(service.summary(game.id).elapsedSeconds).toBe(123);
  });
});
