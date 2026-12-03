import { createGame, finishGame, getAccuracy, getCounts, getQuestionStatistics, submitAttempt, validateSettings } from './domain.js';
import type { AttemptResult, Game } from './domain.js';
import { GameRepository } from './database.js';

export class GameService {
  constructor(private readonly repository: GameRepository) {}

  start(input: unknown) {
    const game = createGame(validateSettings(input));
    this.repository.save(game);
    return publicState(game);
  }

  get(id: string) {
    const game = this.repository.get(id);
    return game ? publicState(game) : undefined;
  }

  recordAttempt(id: string, result: AttemptResult, answer: number | null) {
    const game = this.requireGame(id);
    const attempt = submitAttempt(game, result, answer);
    this.repository.save(game);
    return { attempt, game: publicState(game) };
  }

  finish(id: string, elapsedSeconds?: number) {
    const game = this.requireGame(id);
    if (elapsedSeconds !== undefined) game.elapsedSeconds = elapsedSeconds;
    finishGame(game);
    this.repository.save(game);
    return publicState(game);
  }

  summary(id: string) {
    const game = this.requireGame(id);
    return {
      gameId: game.id,
      playerName: game.playerName,
      counts: getCounts(game.attempts),
      accuracy: getAccuracy(game.attempts),
      questionStatistics: getQuestionStatistics(game.attempts),
      totalAttempts: game.attempts.length,
      elapsedSeconds: game.elapsedSeconds,
      attempts: game.attempts
    };
  }

  private requireGame(id: string): Game {
    const game = this.repository.get(id);
    if (!game) throw new Error('Game not found.');
    return game;
  }
}

function publicState(game: Game) {
  const { retryQueue: _retryQueue, questionPool: _questionPool, ...state } = game;
  return state;
}
