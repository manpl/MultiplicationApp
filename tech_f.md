# Technical Stack and Architecture — Version 2

## Overview

Version 2 is a browser-based multiplication practice application. It has no application backend: the user interface, game rules, question generation, retries, scoring, timers, summaries, and persistence all run in the browser. The built static files are hosted on GitLab Pages.

## Technical stack

| Area | Choice |
| --- | --- |
| Application | Static browser-based web application |
| Language | JavaScript with JSX |
| UI framework | React |
| Build tool | Vite |
| Styling | CSS Modules or plain CSS |
| Game logic | Frontend JavaScript modules |
| Persistent structured data | IndexedDB, accessed through Dexie |
| Small preferences | `localStorage` |
| Temporary browser-session state | `sessionStorage`, where appropriate |
| Testing | Vitest and React Testing Library |
| Hosting and deployment | GitLab Pages, deployed by GitLab CI/CD |
| Backend | None |

## Architecture

```mermaid
flowchart TD
    Browser["Browser: React and JavaScript"] --> UI["Setup, game, pause and summary screens"]
    UI --> Rules["Question generation, retries, scoring and timing"]
    Rules --> Storage["Storage layer"]
    Storage --> IDB["IndexedDB via Dexie: games and attempts"]
    Storage --> WebStorage["localStorage: small preferences"]
    CI["GitLab CI/CD"] --> Pages["GitLab Pages: static build"]
```

### Frontend

- React renders the setup, question, pause, feedback, and summary screens.
- Frontend JavaScript modules own question generation, answer evaluation, retry selection, scoring, and game timing.
- React manages screen and interaction state. Persistent records are written through a dedicated storage module rather than directly from UI components.
- Vite builds the application into static assets for deployment.

### Client-side storage

Use IndexedDB for structured, persistent game data. Access it through Dexie to simplify database operations and versioned schema upgrades.

Suggested IndexedDB stores:

- **Players** — player name and creation date.
- **Games** — player reference, game configuration, start and end times, and final counts.
- **Attempts** — game reference, factors, submitted answer, outcome, elapsed time, and retry relationship.

Game summaries and multiplication statistics can be calculated from the stored game and attempt records. Keep small preferences, such as the last-used player name and preferred answer mode, in `localStorage`. Use `sessionStorage` only for temporary state that should not persist after the browser session.

The storage layer should include a schema version and apply database upgrades through Dexie migrations. Provide JSON export and import so users can make and restore backups.

Browser storage belongs to the browser profile and site origin. It is not synchronized between devices or browsers, and the user may lose it by clearing site data or using private browsing. Storage keys and the IndexedDB database name should be unique to this application, especially if other GitLab Pages projects use the same origin.

### GitLab Pages deployment

GitLab CI/CD installs dependencies, builds the application with Vite, and publishes the generated static files through GitLab Pages. No server process or API is deployed.

For a project site published under a path such as `namespace.gitlab.io/multiplication-app/`, configure Vite's `base` path as `/multiplication-app/`. For a user or group site published at the domain root, use `/`.

## Architecture boundaries

- All business rules execute in the browser and can be inspected or modified by the user; this design does not provide server-side enforcement.
- Data is local to the browser and origin. There are no user accounts, central database, or automatic cross-device synchronization.
- The deployment host serves application files only; it does not store individual players' game data.
