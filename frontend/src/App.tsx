import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from './api';
import { correctCells, wrongCells } from './grid';
import type { Attempt, Game, Result, Summary } from './types';

const QUESTION_SECONDS = 10;

export default function App() {
  const [playerName, setPlayerName] = useState('');
  const [maxNumber, setMaxNumber] = useState(10);
  const [tables, setTables] = useState<number[]>([]);
  const [attemptsTotal, setAttemptsTotal] = useState(20);
  const [answerMode, setAnswerMode] = useState<'choice' | 'text'>('choice');
  const [game, setGame] = useState<Game | null>(null);
  const [question, setQuestion] = useState<Game['currentQuestion']>(null);
  const [phase, setPhase] = useState<'setup' | 'playing' | 'summary'>('setup');
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState<Attempt | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [paused, setPaused] = useState(false);
  const [remaining, setRemaining] = useState(QUESTION_SECONDS);
  const [elapsed, setElapsed] = useState(0);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [choices, setChoices] = useState<number[]>([]);

  const correctGrid = useMemo(() => question ? new Set(correctCells(question.a, question.b, game?.maxNumber ?? 1)) : new Set<number>(), [question, game?.maxNumber]);
  const wrongGrid = useMemo(() => feedback?.result === 'incorrect' && feedback.submittedAnswer !== null
    ? new Set(wrongCells(feedback.submittedAnswer, feedback.a, feedback.b, game?.maxNumber ?? 1)) : new Set<number>(), [feedback, game?.maxNumber]);

  useEffect(() => {
    if (phase !== 'playing' || paused || feedback || !question) return;
    const timer = window.setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [phase, paused, feedback, question]);
  useEffect(() => {
    if (phase !== 'playing' || paused) return;
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [phase, paused]);
  useEffect(() => {
    if (remaining === 0 && !feedback && !paused && phase === 'playing') void record('timed-out', null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining, feedback, paused, phase]);
  useEffect(() => {
    if (!feedback) return;
    if (feedback.result === 'incorrect') {
      const revealTimer = window.setTimeout(() => setRevealed(true), 4000);
      return () => window.clearTimeout(revealTimer);
    }
    if (feedback.result === 'skipped' || feedback.result === 'timed-out') {
      setRevealed(true);
      const nextTimer = window.setTimeout(() => void nextQuestion(), 5000);
      return () => window.clearTimeout(nextTimer);
    }
  }, [feedback]);
  useEffect(() => {
    if (question && game?.answerMode === 'choice') setChoices(makeChoices(question.a * question.b, game.maxNumber));
  }, [question, game?.answerMode, game?.maxNumber]);

  async function startGame(event: FormEvent) {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      const next = await api.start({ playerName, maxNumber, tables, attemptsTotal, answerMode });
      setGame(next); setQuestion(next.currentQuestion); setPhase('playing'); setElapsed(0); setRemaining(QUESTION_SECONDS);
      setFeedback(null); setRevealed(false); setSummary(null);
    } catch (reason) { setError(errorText(reason)); }
    finally { setBusy(false); }
  }
  async function record(result: Result, submittedAnswer: number | null) {
    if (!game || !question || busy || feedback) return;
    setBusy(true); setError('');
    try {
      const response = await api.answer(game.id, result, submittedAnswer);
      setGame(response.game); setFeedback(response.attempt); setAnswer(''); setRevealed(result !== 'incorrect');
    } catch (reason) { setError(errorText(reason)); }
    finally { setBusy(false); }
  }
  async function nextQuestion() {
    if (!game) return;
    if (game.status === 'finished' || !game.currentQuestion) { await showSummary(); return; }
    setQuestion(game.currentQuestion); setFeedback(null); setRevealed(false); setAnswer(''); setRemaining(QUESTION_SECONDS);
  }
  async function showSummary() {
    if (!game) return;
    try {
      const final = await api.finish(game.id, elapsed);
      setGame(final);
      const result = await api.summary(final.id);
      setSummary({ ...result, elapsedSeconds: elapsed }); setPhase('summary'); setFeedback(null);
    } catch (reason) { setError(errorText(reason)); }
  }
  async function submitAnswer(value = answer) {
    const parsed = Number(value.trim());
    if (!value.trim() || !Number.isInteger(parsed) || parsed < 0) { setError('Enter a whole number.'); return; }
    await record(parsed === (question?.a ?? 0) * (question?.b ?? 0) ? 'correct' : 'incorrect', parsed);
  }
  function pauseGame() { setPaused(true); }
  function resumeGame() { setPaused(false); }

  if (phase === 'summary' && summary) return <SummaryScreen summary={summary} onRestart={() => { setPhase('setup'); setGame(null); setSummary(null); }} />;
  return <main className="app-shell">
    <header className="topbar"><div className="brand-mark">×</div><div><p className="eyebrow">A LITTLE PRACTICE, A LOT OF PROGRESS</p><h1>Multiplication Garden</h1></div><div className="topbar-note">🌱 Grow your confidence</div></header>
    {phase === 'setup' ? <section className="setup-card">
      <div className="intro"><span className="intro-icon">✿</span><p className="eyebrow">READY WHEN YOU ARE</p><h2>Let’s practise together</h2><p>Choose your tables, then work through a garden of multiplication questions.</p></div>
      <form onSubmit={startGame} className="setup-form">
        <label className="field-label">Player name<input value={playerName} onChange={(e) => setPlayerName(e.target.value)} maxLength={40} required placeholder="Your name" /></label>
        <div className="field-row"><label className="field-label">Largest number<select value={maxNumber} onChange={(e) => { setMaxNumber(Number(e.target.value)); setTables((values) => values.filter((x) => x <= Number(e.target.value))); }}>{Array.from({ length: 19 }, (_, i) => i + 2).map((n) => <option key={n}>{n}</option>)}</select></label><label className="field-label">Total attempts<input type="number" min="5" max="100" value={attemptsTotal} onChange={(e) => setAttemptsTotal(Number(e.target.value))} required /><small>5–100 attempts; retries count toward this total.</small></label></div>
        <fieldset className="table-picker"><legend>Practise multiplication with selected numbers <span>(optional)</span></legend><div className="table-chips">{Array.from({ length: maxNumber - 1 }, (_, i) => i + 2).map((n) => <button type="button" key={n} className={tables.includes(n) ? 'chip selected' : 'chip'} aria-pressed={tables.includes(n)} onClick={() => setTables((current) => current.includes(n) ? current.filter((x) => x !== n) : [...current, n])}>{n}</button>)}</div><small>No selection practises all tables up to {maxNumber}.</small></fieldset>
        <fieldset className="mode-picker"><legend>How would you like to answer?</legend><label className={answerMode === 'choice' ? 'mode-option active' : 'mode-option'}><input type="radio" name="mode" value="choice" checked={answerMode === 'choice'} onChange={() => setAnswerMode('choice')} /><span className="mode-icon">▦</span><span><b>Pick an answer</b><small>Choose from four options</small></span></label><label className={answerMode === 'text' ? 'mode-option active' : 'mode-option'}><input type="radio" name="mode" value="text" checked={answerMode === 'text'} onChange={() => setAnswerMode('text')} /><span className="mode-icon">⌨</span><span><b>Type an answer</b><small>Enter the product yourself</small></span></label></fieldset>
        <p className="timer-note">⏱ Each question has 10 seconds. You can pause any time.</p>{error && <p role="alert" className="error-message">{error}</p>}<button className="primary-button start-button" disabled={busy}>{busy ? 'Getting the garden ready…' : 'Start practising'} <span>→</span></button>
      </form>
    </section> : <section className="game-layout">
      <div className="game-main"><div className="progress-row"><div><span className="eyebrow">{game?.playerName.toUpperCase()}’S PRACTICE</span><h2>Question {(game?.attempts.length ?? 0) + (feedback ? 0 : 1)}<span className="muted"> / {game?.attemptsTotal}</span></h2></div><div className="timer-pill">◷ {remaining}s</div></div><div className="progress-track"><div style={{ width: `${((game?.attempts.length ?? 0) / (game?.attemptsTotal ?? 1)) * 100}%` }} /></div>
        <div className="question-card"><div className="question-badge">{question?.isRetry ? 'TRY AGAIN' : 'YOUR QUESTION'}</div><div className="equation">{question?.a}<span>×</span>{question?.b}<span>=</span><span className="answer-slot">{feedback ? feedback.submittedAnswer ?? '—' : '?'}</span></div>
          {!feedback && <div className="answer-area">{game?.answerMode === 'choice' ? <div className="answer-choices" role="group" aria-label="Answer choices">{choices.map((choice) => <button key={choice} disabled={busy} onClick={() => void submitAnswer(String(choice))}>{choice}</button>)}</div> : <form className="answer-entry" onSubmit={(e) => { e.preventDefault(); void submitAnswer(); }}><input aria-label="Your answer" type="number" min="0" value={answer} autoFocus onChange={(e) => setAnswer(e.target.value)} placeholder="?" /><button className="primary-button" disabled={busy}>Check answer</button></form>}</div>}
          {feedback && <div className="feedback-area"><p className={feedback.result === 'correct' ? 'feedback correct-text' : feedback.result === 'incorrect' ? 'feedback wrong-text' : 'feedback'}>{feedback.result === 'correct' ? 'Lovely work! That’s correct.' : feedback.result === 'incorrect' ? <>Not quite. The answer is <b>{feedback.correctAnswer}</b>.</> : feedback.result === 'skipped' ? <>Skipped. The answer is <b>{feedback.correctAnswer}</b>.</> : <>Time is up. The answer is <b>{feedback.correctAnswer}</b>.</>}</p><button className="primary-button" onClick={() => void nextQuestion()}>{game?.status === 'finished' ? 'See my results' : 'Next question'} <span>→</span></button></div>}
        </div>{error && <p role="alert" className="error-message">{error}</p>}<div className="game-controls"><button className="text-button" disabled={!!feedback || busy} onClick={() => void record('skipped', null)}>Skip question</button><button className="text-button" onClick={pauseGame}>Ⅱ Pause</button><button className="text-button finish-button" onClick={() => void showSummary()}>Finish practice</button></div>
      </div>
      <aside className="grid-card"><div className="grid-heading"><div><p className="eyebrow">YOUR MULTIPLICATION GRID</p><h3>See the answer grow</h3></div><span className="grid-legend"><i /> 1 square = 1</span></div><div className="grid-board">
        <div className="axis-corner" aria-hidden="true">×</div>
        <div className="grid-column-axis" aria-label="Column coordinates" style={{ gridTemplateColumns: `repeat(${game?.maxNumber ?? 10}, minmax(0, 1fr))` }}>{Array.from({ length: game?.maxNumber ?? 10 }, (_, i) => <span className="axis-label" key={i}>{i + 1}</span>)}</div>
        <div className="grid-row-axis" aria-label="Row coordinates" style={{ gridTemplateRows: `repeat(${game?.maxNumber ?? 10}, minmax(0, 1fr))` }}>{Array.from({ length: game?.maxNumber ?? 10 }, (_, i) => <span className="axis-label" key={i}>{i + 1}</span>)}</div>
        <div className="multiplication-grid" role="grid" aria-label={`${game?.maxNumber} by ${game?.maxNumber} multiplication grid`} style={{ gridTemplateColumns: `repeat(${game?.maxNumber ?? 10}, minmax(0, 1fr))` }}>{Array.from({ length: (game?.maxNumber ?? 10) ** 2 }, (_, index) => {
        const isWrong = wrongGrid.has(index); const isCorrect = correctGrid.has(index);
        let tone = '';
        if (feedback?.result === 'correct' && isCorrect) tone = 'cell-correct';
        else if (isWrong) tone = revealed && isCorrect ? 'cell-reveal' : 'cell-wrong';
        else if (revealed && isCorrect && feedback && feedback.result !== 'correct') tone = 'cell-reveal';
        const gridSize = game?.maxNumber ?? 10;
        return <div key={index} role="gridcell" aria-label={`Row ${Math.floor(index / gridSize) + 1}, column ${index % gridSize + 1}`} className={`grid-cell ${tone}`} />;
      })}</div></div><p className="grid-caption">The shaded area shows the product.</p></aside>
      <div className="game-stats"><span>✓ {game?.attempts.filter((a) => a.result === 'correct').length ?? 0} correct</span><span>◷ {formatTime(elapsed)}</span><span>{game?.attempts.length ?? 0} of {game?.attemptsTotal} attempts</span></div>
    </section>}
    {paused && <div className="pause-screen"><div className="pause-card"><span className="pause-icon">Ⅱ</span><p className="eyebrow">TAKE YOUR TIME</p><h2>Practice is paused</h2><p>Your timer is taking a break too.</p><button className="primary-button" onClick={resumeGame}>Resume practice</button></div></div>}
    <footer>Made for curious minds <span>✿</span></footer>
  </main>;
}

function SummaryScreen({ summary, onRestart }: { summary: Summary; onRestart: () => void }) {
  return <main className="app-shell summary-shell"><header className="topbar"><div className="brand-mark">×</div><div><p className="eyebrow">PRACTICE COMPLETE</p><h1>Your garden grew</h1></div></header><section className="summary-card"><div className="summary-intro"><span className="intro-icon">✿</span><h2>Well done, {summary.playerName}!</h2><p>You kept going, one question at a time.</p></div><div className="accuracy-card"><span>YOUR ACCURACY</span><strong>{summary.accuracy}</strong><div className="summary-progress"><i style={{ width: `${summary.totalAttempts ? summary.counts.correct / summary.totalAttempts * 100 : 0}%` }} /></div></div><div className="stat-cards"><div><b className="green">{summary.counts.correct}</b><span>Correct</span></div><div><b className="red">{summary.counts.incorrect}</b><span>Incorrect</span></div><div><b className="gold">{summary.counts.skipped}</b><span>Skipped</span></div><div><b className="blue">{summary.counts.timedOut}</b><span>Timed out</span></div><div><b>{formatTime(summary.elapsedSeconds)}</b><span>Practice time</span></div></div><div className="history"><h3>Questions and answers</h3><div className="history-list">{summary.attempts.map((attempt) => <div className="history-row" key={attempt.id}><span className="history-equation">{attempt.a} × {attempt.b} = {attempt.submittedAnswer ?? '—'}</span><span className={`history-result ${attempt.result}`}>{attempt.result === 'timed-out' ? 'Timed out' : attempt.result}{attempt.isRetry ? ' · retry' : ''}</span><span className="history-correct">Answer: {attempt.correctAnswer}</span></div>)}</div><h3 className="stats-heading">Table statistics (reversed factors are combined)</h3><div className="history-list">{summary.questionStatistics.map((stat) => <div className="history-row" key={stat.factors.join('x')}><span className="history-equation">{stat.factors[0]} × {stat.factors[1]}</span><span className="history-correct">{stat.accuracy}</span></div>)}</div></div><button className="primary-button start-button" onClick={onRestart}>Practise again <span>↻</span></button></section><footer>Made for curious minds <span>✿</span></footer></main>;
}
function makeChoices(correct: number, max: number) {
  const values = new Set([correct]);
  while (values.size < 4) {
    const offset = Math.floor(Math.random() * Math.max(12, max * 2)) - Math.floor(max / 2);
    const value = Math.max(0, correct + offset);
    if (value !== correct) values.add(value);
  }
  return [...values].sort(() => Math.random() - 0.5);
}
function formatTime(seconds: number) { return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`; }
function errorText(reason: unknown) { return reason instanceof Error ? reason.message : 'Something went wrong.'; }
