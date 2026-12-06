import { useEffect, useMemo, useRef, useState } from 'react';
import { accuracy, advance, choices, counts, createGame, factStats, formatTime, recordAttempt, wrongShape } from './game.js';
import { beginGame, endGame, exportData, gameAttempts, importData, recentGames, saveAttempt } from './storage.js';

const preferencesKey = 'multiplication-garden-preferences-v2';
function savedPreferences() {
  try { return JSON.parse(localStorage.getItem(preferencesKey)) ?? {}; } catch { return {}; }
}
const initialPreferences = savedPreferences();

function Grid({ max, question, attempt, reveal }) {
  const correct = new Set();
  if (attempt && (attempt.outcome === 'correct' || reveal)) {
    for (let row = 0; row < question.a; row++) for (let col = 0; col < question.b; col++) correct.add(row * max + col);
  }
  const wrong = attempt?.outcome === 'incorrect' ? new Set(wrongShape(question.a, question.b, attempt.answer, max).cells) : new Set();
  return <div className="grid-wrap">
    <div className="grid-label">The multiplication grid · {max} × {max}</div>
    <div className="grid" role="img" aria-label={`${max} by ${max} multiplication grid. ${attempt ? `${attempt.outcome} answer.` : 'Ready for your answer.'}`} style={{ '--columns': max }}>
      {Array.from({ length: max * max }, (_, i) => <span key={i} className={`grid-cell ${correct.has(i) ? attempt?.outcome === 'correct' ? 'green' : 'blue' : ''} ${wrong.has(i) ? 'red-edge' : ''}`} title={`Row ${Math.floor(i / max) + 1}, column ${i % max + 1}`} />)}
    </div>
    <div className="legend"><span><i className="swatch green" /> Correct</span><span><i className="swatch red" /> Your answer</span><span><i className="swatch blue" /> Correct area</span></div>
  </div>;
}

function Summary({ game, onAgain }) {
  const tally = counts(game.attempts);
  return <section className="summary panel">
    <div className="eyebrow">Session complete</div>
    <h1>Nice work, {game.config.name}!</h1>
    <p className="summary-accuracy">{accuracy(game.attempts)}</p>
    <div className="stat-grid">
      <div><strong>{tally.correct}</strong><span>Correct</span></div>
      <div><strong>{tally.incorrect}</strong><span>Incorrect</span></div>
      <div><strong>{tally.skipped}</strong><span>Skipped</span></div>
      <div><strong>{tally['timed-out']}</strong><span>Timed out</span></div>
      <div><strong>{formatTime(game.activeMs)}</strong><span>Active time</span></div>
    </div>
    <h2>Every attempt</h2>
    <div className="table-scroll"><table><thead><tr><th>#</th><th>Question</th><th>Your answer</th><th>Result</th></tr></thead><tbody>
      {game.attempts.map(attempt => <tr key={attempt.id}><td>{attempt.sequence}</td><td>{attempt.a} × {attempt.b}{attempt.retryOf ? <small> · retry</small> : null}</td><td>{attempt.answer ?? '—'}</td><td><span className={`result ${attempt.outcome}`}>{attempt.outcome}</span></td></tr>)}
    </tbody></table></div>
    <h2>Multiplication facts</h2><p className="field-hint">Reversed questions share one statistic.</p>
    <div className="facts">{factStats(game.attempts).map(fact => <span key={fact.key}>{fact.key} <strong>{fact.correct}/{fact.total}</strong></span>)}</div>
    <button className="primary" onClick={onAgain}>Play again</button>
  </section>;
}

export default function App() {
  const [settings, setSettings] = useState({ name: initialPreferences.name ?? '', max: 10, total: 10, seconds: 15, mode: initialPreferences.mode ?? 'choices', selected: [] });
  const [game, setGame] = useState(null);
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [history, setHistory] = useState([]);
  const [historyAttempts, setHistoryAttempts] = useState(null);
  const [busy, setBusy] = useState(false);
  const persistedCount = useRef(0);
  const finishedId = useRef(null);
  const importRef = useRef(null);

  const refreshHistory = () => recentGames().then(setHistory).catch(() => setError('Could not read saved games. Browser storage may be unavailable.'));
  useEffect(() => { refreshHistory(); }, []);
  useEffect(() => {
    if (!game || game.attempts.length <= persistedCount.current) return;
    const newAttempts = game.attempts.slice(persistedCount.current);
    persistedCount.current = game.attempts.length;
    Promise.all(newAttempts.map(attempt => saveAttempt(game.id, attempt))).catch(() => setError('An attempt could not be saved. Export a backup when you finish.'));
  }, [game?.attempts.length]);
  useEffect(() => {
    if (game?.phase !== 'summary' || finishedId.current === game.id) return;
    finishedId.current = game.id;
    endGame(game, counts(game.attempts)).then(refreshHistory).catch(() => setError('The game summary could not be saved.'));
  }, [game?.phase]);

  useEffect(() => {
    if (!game || game.phase === 'summary' || game.paused) return;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      const delta = now - last;
      last = now;
      setGame(current => {
        if (!current || current.paused || current.phase === 'summary') return current;
        const updated = { ...current, activeMs: current.activeMs + delta };
        if (current.phase === 'asking') {
          updated.questionMs = current.questionMs + delta;
          return updated.questionMs >= current.config.seconds * 1000 ? recordAttempt(updated, 'timed-out', null) : updated;
        }
        updated.feedbackMs = current.feedbackMs + delta;
        const latest = current.attempts.at(-1);
        const duration = latest.outcome === 'correct' ? 2000 : latest.outcome === 'incorrect' ? 7000 : 5000;
        return updated.feedbackMs >= duration ? advance(updated) : updated;
      });
    }, 100);
    return () => clearInterval(timer);
  }, [game?.id, game?.phase, game?.paused]);

  const questionKey = game ? `${game.attempts.length}:${game.question?.a}:${game.question?.b}` : '';
  useEffect(() => { setInput(''); }, [questionKey]);
  const options = useMemo(() => game?.question && game.config.mode === 'choices' ? choices(game.question.a, game.question.b, game.config.max) : [], [questionKey, game?.config.mode]);
  const latest = game?.phase === 'feedback' ? game.attempts.at(-1) : null;
  const reveal = latest && (latest.outcome === 'skipped' || latest.outcome === 'timed-out' || latest.outcome === 'incorrect' && game.feedbackMs >= 4000);

  function updateSetting(key, value) { setSettings(current => ({ ...current, [key]: value })); }
  function toggleNumber(number) { setSettings(current => ({ ...current, selected: current.selected.includes(number) ? current.selected.filter(n => n !== number) : [...current.selected, number] })); }
  async function start(event) {
    event.preventDefault();
    const config = { ...settings, name: settings.name.trim(), max: Number(settings.max), total: Number(settings.total), seconds: Number(settings.seconds), selected: settings.selected.filter(n => n <= Number(settings.max)) };
    if (!config.name || config.max < 2 || config.max > 20 || config.total < 5 || config.total > 100 || config.seconds < 5 || config.seconds > 120) { setError('Enter a name and choose valid game settings.'); return; }
    setBusy(true); setError('');
    const next = { ...createGame(config), id: crypto.randomUUID(), startedAt: new Date().toISOString() };
    try {
      await beginGame(next);
      localStorage.setItem(preferencesKey, JSON.stringify({ name: config.name, mode: config.mode }));
      persistedCount.current = 0; finishedId.current = null; setInput(''); setGame(next);
    } catch { setError('Could not start the game because browser storage is unavailable.'); }
    setBusy(false);
  }
  function submit(value) {
    if (!game || game.phase !== 'asking' || game.paused) return;
    const numeric = Number(value);
    if (value === '' || !Number.isSafeInteger(numeric) || numeric < 0) { setError('Enter a whole number, including 0 if you think it is the answer.'); return; }
    setError(''); setInput('');
    setGame(current => current?.phase === 'asking' && !current.paused ? recordAttempt(current, numeric === current.question.a * current.question.b ? 'correct' : 'incorrect', numeric) : current);
  }
  function skip() { setGame(current => current?.phase === 'asking' && !current.paused ? recordAttempt(current, 'skipped', null) : current); }
  function pause() { setGame(current => current ? { ...current, paused: true } : current); }
  function resume() { setGame(current => current ? { ...current, paused: false } : current); }
  function finish() { setGame(current => current ? { ...current, phase: 'summary' } : current); }
  async function downloadBackup() {
    try {
      const data = await exportData();
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a'); link.href = url; link.download = 'multiplication-garden-backup.json'; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { setError('Could not export the backup.'); }
  }
  async function restoreBackup(event) {
    const file = event.target.files?.[0]; if (!file) return;
    try { await importData(JSON.parse(await file.text())); await refreshHistory(); setError('Backup imported.'); }
    catch (cause) { setError(cause.message || 'Could not import the backup.'); }
    event.target.value = '';
  }
  async function showHistory(id) { try { setHistoryAttempts(await gameAttempts(id)); } catch { setError('Could not read those attempts.'); } }

  return <div className="app-shell">
    <header className="site-header"><div className="brand"><div className="brand-mark">×</div><div><strong>Multiplication Garden</strong><small>Grow your number skills</small></div></div><div className="header-note">Practice makes progress ✦</div></header>
    <main>
      {!game ? <div className="setup-layout"><section className="intro"><div className="eyebrow">A little practice, a lot of progress</div><h1>Make numbers<br /><em>click.</em></h1><p>Choose your challenge, answer at your own pace, and watch every multiplication take shape.</p><div className="intro-art" aria-hidden="true"><span>4</span><b>×</b><span>6</span><b>=</b><span>24</span></div></section>
        <section className="panel setup-panel"><div className="eyebrow">Set up your game</div><h2>Ready to play?</h2><form onSubmit={start}>
          <label>Your name<input value={settings.name} maxLength="40" onChange={event => updateSetting('name', event.target.value)} placeholder="What should we call you?" required /></label>
          <div className="form-row"><label>Maximum number<input type="number" min="2" max="20" value={settings.max} onChange={event => updateSetting('max', event.target.value)} required /></label><label>Attempts<input type="number" min="5" max="100" value={settings.total} onChange={event => updateSetting('total', event.target.value)} required /></label></div>
          <label>Seconds per question<input type="number" min="5" max="120" value={settings.seconds} onChange={event => updateSetting('seconds', event.target.value)} required /></label>
          <fieldset><legend>Answer style</legend><div className="segmented"><label><input type="radio" name="mode" checked={settings.mode === 'choices'} onChange={() => updateSetting('mode', 'choices')} /> Four choices</label><label><input type="radio" name="mode" checked={settings.mode === 'text'} onChange={() => updateSetting('mode', 'text')} /> Type an answer</label></div></fieldset>
          <fieldset className="number-field"><legend>Practise multiplication with selected numbers</legend><p className="field-hint">Optional. Leave all unselected to practise every number.</p><div className="number-options">{Array.from({ length: Math.max(0, Math.min(20, Number(settings.max) || 0) - 1) }, (_, i) => i + 2).map(number => <label key={number} className={settings.selected.includes(number) ? 'selected' : ''}><input type="checkbox" checked={settings.selected.includes(number)} onChange={() => toggleNumber(number)} />{number}</label>)}</div></fieldset>
          <button className="primary start" disabled={busy}>{busy ? 'Starting…' : 'Start playing'} <span aria-hidden="true">→</span></button>
        </form></section></div> : game.phase === 'summary' ? <Summary game={game} onAgain={() => { setGame(null); setHistoryAttempts(null); }} /> : <div className="game-layout">
          <section className="play-area" inert={game.paused}><div className="game-top"><div><div className="eyebrow">{game.config.name}'s practice</div><h1>What is {game.question.a} × {game.question.b}?</h1></div><div className="timer" aria-label={`${Math.max(0, Math.ceil(game.config.seconds - game.questionMs / 1000))} seconds remaining`}>⏱ <strong>{game.phase === 'asking' ? Math.max(0, Math.ceil(game.config.seconds - game.questionMs / 1000)) : '—'}</strong><small>sec</small></div></div>
            <div className="progress-caption"><span>Attempt {Math.min(game.attempts.length + (game.phase === 'asking' ? 1 : 0), game.config.total)} of {game.config.total}{game.question.retryOf ? ' · retry' : ''}</span><span>{accuracy(game.attempts)}</span></div><div className="progress"><span style={{ width: `${game.attempts.length / game.config.total * 100}%` }} /></div>
            {game.phase === 'asking' ? <div className="answer-area">{game.config.mode === 'choices' ? <div className="choices">{options.map(value => <button key={value} onClick={() => submit(value)}>{value}</button>)}</div> : <form className="answer-form" onSubmit={event => { event.preventDefault(); submit(input); }}><input aria-label="Your answer" type="number" min="0" step="1" inputMode="numeric" value={input} onChange={event => setInput(event.target.value)} placeholder="Your answer" autoFocus /><button className="primary">Check answer</button></form>}<button className="quiet" onClick={skip}>Skip question →</button></div> : <div className={`feedback ${latest.outcome}`} role="status"><strong>{latest.outcome === 'correct' ? 'That’s right!' : latest.outcome === 'incorrect' ? 'Keep growing!' : latest.outcome === 'skipped' ? 'Question skipped' : 'Time is up'}</strong><p>{latest.outcome === 'incorrect' && !reveal ? `You answered ${latest.answer}. Watch the grid for the correct area.` : `The answer is ${game.question.a * game.question.b}.`}</p><button className="primary" onClick={() => setGame(current => advance(current))}>Next →</button></div>}
          </section><aside className="panel grid-panel" inert={game.paused}><Grid max={game.config.max} question={game.question} attempt={latest} reveal={reveal} /><div className="game-actions"><button className="secondary" onClick={pause}>Pause</button><button className="secondary" onClick={finish}>Finish</button></div></aside>
          {game.paused && <div className="pause-overlay"><div className="pause-card" role="dialog" aria-modal="true" aria-label="Game paused"><span className="pause-icon">Ⅱ</span><h2>Taking a breather?</h2><p>Your timer is paused. Come back when you're ready.</p><button className="primary" onClick={resume}>Resume game</button></div></div>}
        </div>}
      {error && <p className="notice" role="alert">{error}</p>}
      {!game && <section className="data-panel"><div><h2>Your saved games</h2><p>Games stay in this browser. Download a backup to keep a copy.</p></div><div className="data-actions"><button className="secondary" onClick={downloadBackup}>Export JSON</button><button className="secondary" onClick={() => importRef.current?.click()}>Import JSON</button><input ref={importRef} className="visually-hidden" type="file" accept="application/json,.json" onChange={restoreBackup} /></div>{history.length > 0 && <div className="history-list">{history.map(item => <button key={item.id} onClick={() => showHistory(item.id)}><strong>{item.playerName}</strong><span>{new Date(item.startedAt).toLocaleDateString()} · {item.counts ? `${item.counts.correct} correct` : 'Unfinished'}</span></button>)}</div>}{historyAttempts && <div className="history-detail"><h3>Saved attempts</h3>{historyAttempts.length ? <ol>{historyAttempts.map(item => <li key={item.id}>{item.a} × {item.b} = {item.answer ?? '—'} · {item.outcome}</li>)}</ol> : <p>No attempts saved.</p>}</div>}</section>}
    </main><footer>Small steps add up. ✦</footer>
  </div>;
}
