# Multiplication Garden

A browser-based multiplication practice app built with React, Vite, and Dexie. Game data is stored in this browser's IndexedDB; there is no server or account.

## Run locally

```bash
npm install
npm run dev
```

Run checks with `npm test` and `npm run build`.

## Game decisions

- The question timer defaults to 15 seconds and can be set from 5 to 120 seconds.
- Selected numbers filter questions to those with at least one selected factor. With none selected, every factor from 2 through the configured maximum is used.
- New ordered questions are shuffled. After a missed attempt, a retry is offered after one new question, or immediately if no new question remains. Once the question pool is exhausted, it is shuffled again. Retries retain their original factor order and count toward the attempt limit.
- Correct answers advance after two seconds. Incorrect answers show the correct area after four seconds and advance after seven seconds in total. Skipped and timed-out questions advance after five seconds. Next advances immediately.
- A finished session is saved. An unfinished session remains in history after a refresh, but live play does not resume.
- Export and Import JSON in the setup screen provide local backups.
