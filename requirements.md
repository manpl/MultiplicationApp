# MultiplicationApp Requirements

Status: Draft  
Last updated: 2026-12-02

## 1. Purpose

MultiplicationApp is a web application that helps children practise multiplication through timed questions and visual feedback.

## 2. Technology and scope

- The frontend shall use React JS.
- The backend shall use Node.js.
- The application shall use SQLite for persistent storage.
- A player shall identify themselves using a name. User accounts are not required.
- Data export is outside the current scope.

## 3. Game configuration

- The player shall enter a name before playing.
- The maximum multiplication number shall be configurable up to 20.
- The multiplication range starts at 1, but questions shall never involve multiplication by 1. Both factors in a question shall therefore be at least 2 and no greater than the configured maximum.
- The player shall be able to optionally select a subset of multiplication tables.
- The player shall configure a game to contain between 5 and 100 attempts, inclusive. The total includes retries.
- Each question shall have a timer. The timer configuration and duration remain to be defined.
- The player shall be able to choose either a four-choice answer mode or a text-input answer mode. The multiple-choice mode shall present exactly four options.

## 4. Questions, attempts and retries

- A question with reversed factors, such as 3 × 4 and 4 × 3, shall be treated as a separate question, while sharing the same statistic.
- Incorrect, skipped and timed-out questions shall be eligible for retry.
- A retry shall retain the original factor order: 3 × 4 is retried as 3 × 4.
- Every retry counts as an attempt toward the configured game total. For example, a 10-attempt game includes both initial attempts and retries.
- Correct, incorrect, skipped and timed-out attempts shall be counted separately.
- Accuracy shall be displayed as “X out of Y correct — Z%”.

## 5. Multiplication grid and feedback

- The game shall display a square grid whose dimensions match the configured maximum multiplication number. For example, a maximum of 20 produces a 20 × 20 grid.
- Grid coordinates shall start at 1, and the grid shall reset for each question.
- For a correct answer, the corresponding area shall be shown in green.
- For an incorrect answer, the entered value shall be represented in red as follows:
  1. Prefer a rectangle using one of the original factors. For example, for 4 × 4 answered as 12, use a 4 × 3 rectangle.
  2. Otherwise, use a rectangle with factors other than 1 where possible, such as 2 × 5 for 10.
  3. If neither rectangle is possible, show consecutive cells, such as for 17.
  4. If the answer exceeds the grid's capacity, mark the entire grid red.
- Four seconds after an incorrect answer, the correct area shall be shown in blue while retaining the red borders from the incorrect-answer visualization.
- For a skipped or timed-out question, the correct area shall be shown in blue and the game shall automatically advance after five seconds.
- A Next control shall allow the player to advance immediately.

## 6. Pause and finish

- The player shall be able to pause the game. While paused, the screen shall be greyed out and only Resume shall be available.
- The question timer shall be suspended during a pause, and pause time shall be excluded from total game time.
- A Finish control shall end the game and open the summary.

## 7. Game summary and persistence

The summary shall show:

- Counts of correct, incorrect, skipped and timed-out attempts.
- Accuracy in the format “X out of Y correct — Z%”.
- Total game time, excluding pauses.
- A list of questions, submitted answers and results.

Game data and individual attempts shall be stored in the backend SQLite database.

## 8. Open decisions

The following details were not established in the recovered discussion and require clarification:

- Timer duration, whether it is configurable, and its default.
- How the shared statistic for reversed questions is calculated and presented.
- Selection and ordering of new questions and retries, including what happens if the attempt limit is reached before all retries occur.
- Detailed behavior for invalid or empty text input, generation of four distinct answer choices, and displaying the correct answer.
- Exact timing and advancement behavior after a correct answer and after incorrect-answer feedback.
- Whether and how unfinished games can be resumed after a refresh or interruption.
- Which game and player information is stored, retention and deletion behavior, and whether prior results are visible.
- Supported browsers, accessibility criteria and interface language.

## 9. Previously proposed technical choices

TypeScript, an Express REST/JSON API, database migrations, automated tests and persistent SQLite storage during deployment were previously proposed. They are not confirmed requirements.
