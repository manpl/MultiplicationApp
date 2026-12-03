import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { Game } from './domain.js';

const schema = `
CREATE TABLE IF NOT EXISTS games (
  id TEXT PRIMARY KEY,
  player_name TEXT NOT NULL,
  max_number INTEGER NOT NULL,
  tables_json TEXT NOT NULL,
  attempts_total INTEGER NOT NULL,
  answer_mode TEXT NOT NULL,
  status TEXT NOT NULL,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  elapsed_seconds INTEGER NOT NULL DEFAULT 0,
  state_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS attempts (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  sequence INTEGER NOT NULL,
  factor_a INTEGER NOT NULL,
  factor_b INTEGER NOT NULL,
  is_retry INTEGER NOT NULL,
  submitted_answer INTEGER,
  correct_answer INTEGER NOT NULL,
  result TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(game_id, sequence)
);
CREATE INDEX IF NOT EXISTS idx_attempts_game ON attempts(game_id, sequence);
CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL);
`;

export class GameRepository {
  readonly db: Database.Database;
  constructor(filePath = process.env.DB_PATH ?? resolve('data/multiplication.sqlite')) {
    mkdirSync(dirname(filePath), { recursive: true });
    this.db = new Database(filePath);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
    this.migrate();
  }

  migrate() {
    this.db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)');
    const applied = this.db.prepare('SELECT version FROM schema_migrations WHERE version = 1').get();
    if (!applied) this.db.transaction(() => {
      this.db.exec(schema);
      this.db.prepare('INSERT INTO schema_migrations(version, applied_at) VALUES(1, ?)').run(new Date().toISOString());
    })();
  }

  save(game: Game) {
    const transaction = this.db.transaction(() => {
      this.db.prepare(`INSERT INTO games(id, player_name, max_number, tables_json, attempts_total, answer_mode, status, started_at, finished_at, elapsed_seconds, state_json)
        VALUES(@id, @playerName, @maxNumber, @tables, @attemptsTotal, @answerMode, @status, @startedAt, @finishedAt, @elapsedSeconds, @state)
        ON CONFLICT(id) DO UPDATE SET status=excluded.status, finished_at=excluded.finished_at, elapsed_seconds=excluded.elapsed_seconds, state_json=excluded.state_json`).run({
        id: game.id, playerName: game.playerName, maxNumber: game.maxNumber, tables: JSON.stringify(game.tables),
        attemptsTotal: game.attemptsTotal, answerMode: game.answerMode, status: game.status,
        startedAt: game.startedAt, finishedAt: game.finishedAt, elapsedSeconds: game.elapsedSeconds,
        state: JSON.stringify(game)
      });
      const addAttempt = this.db.prepare(`INSERT OR IGNORE INTO attempts(id, game_id, sequence, factor_a, factor_b, is_retry, submitted_answer, correct_answer, result, created_at)
        VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
      for (const attempt of game.attempts) addAttempt.run(attempt.id, game.id, attempt.sequence, attempt.a, attempt.b,
        attempt.isRetry ? 1 : 0, attempt.submittedAnswer, attempt.correctAnswer, attempt.result, attempt.createdAt);
    });
    transaction();
  }

  get(id: string): Game | undefined {
    const row = this.db.prepare('SELECT state_json FROM games WHERE id = ?').get(id) as { state_json: string } | undefined;
    return row ? JSON.parse(row.state_json) as Game : undefined;
  }

  close() { this.db.close(); }
}
