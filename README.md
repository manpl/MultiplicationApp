# Multiplication Garden

A local browser app for practising multiplication. React and TypeScript provide the interface; an Express and TypeScript API owns the game rules and stores games and attempts in SQLite.

## Run at home with Docker

```sh
docker compose up --build
```

Open [http://localhost:3001](http://localhost:3001). Docker stores the SQLite database in the persistent `multiplication-data` volume. To stop the app, run `docker compose down`; the data volume remains in place.

## Run locally for development

Install Node.js 22 or newer and npm, then run:

```sh
npm install
npm run dev
```

The Vite frontend is at [http://localhost:5173](http://localhost:5173) and proxies API calls to port 3001. The API uses `backend/data/multiplication.sqlite` by default; set `DB_PATH` to choose another file.

## Build and tests

```sh
npm run build
npm test
```

The test suites cover game configuration, factor generation, retries, attempt limits, outcome counts, shared statistics for reversed factors, grid colouring, the REST game flow, SQLite persistence, and four-choice rendering.

## Game behavior defaults

- The question timer is 10 seconds. It starts again for each new question and pauses with the game.
- Questions are shuffled and use factors from 2 through the configured maximum. Selected tables include a question when either factor matches a selected table.
- Each incorrect, skipped, or timed-out question is queued for retry in its original factor order. Retries take priority over new questions. After all available distinct questions have been used, the pool is shuffled again so the configured attempt count can always be reached.
- An incorrect answer reveals the correct blue area after four seconds. Skipped and timed-out answers reveal it immediately and advance after five seconds. Correct answers remain visible until Next is selected.
- Accuracy is correct attempts divided by all attempts. The summary combines reversed factor orders into one table statistic.
- A refresh does not resume a game. There are no player accounts or prior-game browser screens.

## API

- `POST /api/games` — start a game.
- `POST /api/games/:id/attempts` — submit correct, incorrect, skipped, or timed-out outcome.
- `POST /api/games/:id/finish` — finish a game and store elapsed active time.
- `GET /api/games/:id` — retrieve the game state.
- `GET /api/games/:id/summary` — retrieve the result and per-table statistics.
- `GET /api/health` — health check.
