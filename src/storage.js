import Dexie from 'dexie';

export const db = new Dexie('multiplication-garden-v2');
db.version(1).stores({ players: 'id, &name', games: 'id, playerId, startedAt', attempts: 'id, gameId, [gameId+sequence]' });

export async function beginGame(game) {
  const name = game.config.name.trim();
  let player = await db.players.where('name').equals(name).first();
  if (!player) {
    player = { id: crypto.randomUUID(), name, createdAt: new Date().toISOString() };
    await db.players.add(player);
  }
  await db.games.put({ id: game.id, playerId: player.id, config: game.config, startedAt: game.startedAt, endedAt: null, activeMs: 0, counts: null });
}

export async function saveAttempt(gameId, attempt) {
  await db.attempts.put({ ...attempt, gameId });
}

export async function endGame(game, summaryCounts) {
  await db.games.update(game.id, { endedAt: new Date().toISOString(), activeMs: Math.round(game.activeMs), counts: summaryCounts });
}

export async function exportData() {
  const [players, games, attempts] = await Promise.all([db.players.toArray(), db.games.toArray(), db.attempts.toArray()]);
  return { format: 'multiplication-garden', version: 1, exportedAt: new Date().toISOString(), players, games, attempts };
}

export async function importData(data) {
  if (data?.format !== 'multiplication-garden' || data?.version !== 1 || !Array.isArray(data.players) || !Array.isArray(data.games) || !Array.isArray(data.attempts)) {
    throw new Error('This is not a valid Multiplication Garden backup.');
  }
  const valid = (row) => row && typeof row.id === 'string';
  if (![...data.players, ...data.games, ...data.attempts].every(valid)) throw new Error('The backup contains invalid records.');
  await db.transaction('rw', db.players, db.games, db.attempts, async () => {
    await db.players.bulkPut(data.players);
    await db.games.bulkPut(data.games);
    await db.attempts.bulkPut(data.attempts);
  });
}

export async function recentGames() {
  const games = await db.games.orderBy('startedAt').reverse().limit(10).toArray();
  const players = new Map((await db.players.toArray()).map(player => [player.id, player.name]));
  return games.map(game => ({ ...game, playerName: players.get(game.playerId) ?? 'Unknown' }));
}

export async function gameAttempts(gameId) {
  return db.attempts.where('gameId').equals(gameId).sortBy('sequence');
}
