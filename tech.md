# Technical Stack and Architecture

Status: Draft  
Last updated: 2026-12-02

This document records the stack selected in the project discussion and the proposed architecture for the requirements in [requirements.md](requirements.md).

## Technical stack

| Area | Choice |
| --- | --- |
| Application | Browser-based web application |
| Frontend | React and TypeScript |
| Backend | Node.js, TypeScript and Express |
| Communication | REST API using JSON |
| Database | SQLite, stored as a persistent file, with schema migrations |
| Packaging | Docker |
| Testing | Automated tests |
| Initial environment | Test application running at home |
| Identity | Player name entry; no user accounts |

SQLite is the initial database. The intention is to replace it later if performance requires a different database. The replacement database and the threshold for migration have not been chosen.

## Architecture

```mermaid
flowchart TD
    Browser["Browser: React and TypeScript"] -->|"REST / JSON"| API["Node.js / Express API"]
    API --> Rules["Game rules and scoring"]
    Rules --> Data["Data access layer"]
    Data --> SQLite["SQLite database"]
    SQLite --> Volume["Persistent Docker storage"]
```

The component boundaries below are the proposed implementation approach.

### Frontend

- Provide the game setup, question, pause and summary screens.
- Render the multiplication grid and its colours, visual feedback and animations.
- Manage presentation timing, including the visible question timer and feedback transitions.
- Send game actions to the backend and display the returned game state and results.

### Backend

- Expose the REST/JSON API.
- Validate game configuration and player actions.
- Own question generation, retry rules, answer evaluation and scoring.
- Store games and attempts and provide summary and statistics data.
- Keep HTTP handling, game rules and database access in separate components.

### Data access and persistence

- Access SQLite through a dedicated data-access layer so that a later database migration has a smaller impact on game logic and API code.
- Manage database schema changes through migrations.
- Store the SQLite database on persistent Docker storage so it survives container replacement.
- Persist game and attempt information required for summaries and statistics. The precise schema and retention policy remain to be decided.

## API responsibilities

The API is expected to support the following operations; endpoint names and payloads are not yet fixed:

1. Start a game using the player's name and selected settings.
2. Record an answer, skip or timeout and return the resulting game state.
3. Finish a game.
4. Retrieve the game summary and statistics.

Pause, timing synchronization, interrupted games and recovery need further design before the API contract can be finalized.

## Testing and deployment

- Use automated tests for game rules, retry and scoring behavior, API and persistence, and relevant frontend interactions.
- Package the application using Docker for the initial home test environment.
- Mount persistent storage for the SQLite file and run the applicable migrations when deploying schema changes.
- Deployment topology, backup and recovery procedures remain to be decided.

## Open technical decisions

- Exact library versions, frontend build tooling, SQLite driver and migration tool.
- API endpoint definitions, error responses and concurrency handling.
- Timer authority and handling of network interruptions or page refreshes.
- Database schema, retention and deletion policies.
- Criteria and target technology for replacing SQLite.
- Container topology, home networking, backups and recovery.
