import cors from 'cors';
import express from 'express';
import { z } from 'zod';
import { GameRepository } from './database.js';
import { GameService } from './gameService.js';
import { resolve } from 'node:path';

export function createApp(repository = new GameRepository()) {
  const app = express();
  const games = new GameService(repository);
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.post('/api/games', (req, res) => {
    try {
      res.status(201).json(games.start(req.body));
    } catch (error) { res.status(400).json({ error: message(error) }); }
  });

  app.get('/api/games/:id', (req, res) => {
    const game = games.get(req.params.id);
    if (!game) return res.status(404).json({ error: 'Game not found.' });
    return res.json(game);
  });

  app.post('/api/games/:id/attempts', (req, res) => {
    const parsed = z.object({ result: z.enum(['correct', 'incorrect', 'skipped', 'timed-out']), submittedAnswer: z.number().int().nullable().optional() }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid attempt.' });
    try {
      const { result } = parsed.data;
      const answer = parsed.data.submittedAnswer ?? null;
      return res.json(games.recordAttempt(req.params.id, result, answer));
    } catch (error) { return res.status(400).json({ error: message(error) }); }
  });

  app.post('/api/games/:id/finish', (req, res) => {
    const elapsed = z.object({ elapsedSeconds: z.number().int().min(0).optional() }).safeParse(req.body ?? {});
    if (!elapsed.success) return res.status(400).json({ error: 'Invalid elapsed time.' });
    try { return res.json(games.finish(req.params.id, elapsed.data.elapsedSeconds)); }
    catch (error) { return res.status(404).json({ error: message(error) }); }
  });

  app.get('/api/games/:id/summary', (req, res) => {
    try { return res.json(games.summary(req.params.id)); }
    catch (error) { return res.status(404).json({ error: message(error) }); }
  });
  app.use(express.static(resolve('frontend/dist')));
  app.get('/{*path}', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    return res.sendFile(resolve('frontend/dist/index.html'));
  });
  return app;
}

function message(error: unknown) { return error instanceof Error ? error.message : 'Unexpected error.'; }

if (process.env.NODE_ENV !== 'test') {
  const port = Number(process.env.PORT ?? 3001);
  createApp().listen(port, () => console.log(`MultiplicationApp API listening on ${port}`));
}
