import { useEffect, useState, type FormEvent } from 'react';
import { colorVar } from './colors';
import { Delta } from './Delta';
import { LAST_SEEN_KEY, type Change } from './store';
import {
  HOUR, addDays, formatClock, formatDuration, fromInputs, manualSpan, startOfDay,
  startOfWeek, toDateInput, toDatetimeInput, toTimeInput, totalsByProject,
} from './time';
import type { Data, Entry, Project } from './types';

/** A timer running longer than this was probably forgotten. */
const LONG_RUN = 8 * HOUR;

interface Props { data: Data; now: number; apply: (c: Change, message?: string) => void }

export function Tracker({ data, now, apply }: Props) {
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<Entry | null>(null);
  const [shown, setShown] = useState(20);

  const projects = [...data.projects].sort((a, b) => a.name.localeCompare(b.name));
  const active = projects.filter((p) => !p.archived);
  const archived = projects.filter((p) => p.archived);
  const byId = new Map(projects.map((p) => [p.id, p]));
  const running = data.entries.filter((e) => e.end === null);
  const tomorrow = addDays(startOfDay(now), 1);
  const today = totalsByProject(data.entries, { from: startOfDay(now), to: tomorrow }, now);
  const week = totalsByProject(data.entries, { from: startOfWeek(now), to: tomorrow }, now);
  const sum = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);
  // Last week up to the same moment, so a half-finished week compares fairly.
  const lastWeek = sum(totalsByProject(data.entries, { from: addDays(startOfWeek(now), -7), to: addDays(now, -7) }, now));
  const history = data.entries.filter((e) => e.end !== null).sort((a, b) => b.start - a.start);

  const stopped = () => running.map((e) => ({ ...e, end: Date.now() }));
  const nameOf = (projectId: string) => byId.get(projectId)?.name ?? 'Deleted project';
  const stoppedMessage = (e: Entry) => `Stopped ${nameOf(e.projectId)} · ${formatDuration(Date.now() - e.start)}`;

  // Only one timer runs at a time: starting a project stops the current one.
  const start = (projectId: string, note = '', verb = 'Started') =>
    apply(
      { entries: [...stopped(), { id: crypto.randomUUID(), projectId, start: Date.now(), end: null, note }] },
      `${verb} ${nameOf(projectId)}`,
    );

  const addProject = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const used = new Set(data.projects.map((p) => p.color));
    const color = [0, 1, 2, 3, 4, 5, 6, 7].find((c) => !used.has(c)) ?? 8;
    apply({ projects: [{ id: crypto.randomUUID(), name: name.trim(), color, archived: false, weeklyGoal: null }] }, `Added project "${name.trim()}"`);
    setName('');
  };

  const rename = (p: Project) => {
    const next = window.prompt('Project name', p.name)?.trim();
    if (next && next !== p.name) apply({ projects: [{ ...p, name: next }] }, `Renamed to "${next}"`);
  };

  const setGoal = (p: Project) => {
    const current = p.weeklyGoal ? String(+(p.weeklyGoal / 60).toFixed(2)) : '';
    const input = window.prompt(`Weekly goal for "${p.name}", in hours. Leave empty to remove it.`, current);
    if (input === null) return;
    const hours = Number(input.trim().replace(',', '.'));
    if (input.trim() && !(hours > 0 && hours <= 168)) {
      window.alert('Enter a number of hours between 0 and 168.');
      return;
    }
    const goal = input.trim() ? Math.round(hours * 60) : null;
    apply({ projects: [{ ...p, weeklyGoal: goal }] }, goal ? `Goal for ${p.name}: ${formatDuration(goal * 60_000)} per week` : `Goal removed from ${p.name}`);
  };

  const remove = (p: Project) => {
    const mine = data.entries.filter((e) => e.projectId === p.id);
    if (window.confirm(`Delete "${p.name}" and its ${mine.length} time entries? This cannot be undone.`)) {
      apply({ deleteProjects: [p.id], deleteEntries: mine.map((e) => e.id) }, `Deleted "${p.name}"`);
    }
  };

  return (
    <>
      {running.map((e) => (
        <RunningTimer
          key={e.id}
          entry={e}
          project={byId.get(e.projectId)}
          now={now}
          save={(entry, message) => apply({ entries: [entry] }, message)}
          discard={() => window.confirm('Discard this timer? Its time will not be saved.') && apply({ deleteEntries: [e.id] }, 'Timer discarded')}
        />
      ))}

      <div className="stats">
        <Stat label="Today" value={formatDuration(sum(today))} />
        <Stat label="This week" value={formatDuration(sum(week))}>
          <Delta current={sum(week)} previous={lastWeek} label="last week" />
        </Stat>
        <Stat label="Active projects" value={String(active.length)} />
      </div>

      <div className="dash">
      <section className="card dash-projects">
        <h2>Projects</h2>
        {active.length === 0 && <p className="muted">Add your first project below, then press Start.</p>}
        <ul className="list">
          {active.map((p) => (
            <li key={p.id}>
              <span className="grow">
                <Dot project={p} />{p.name}
                {p.weeklyGoal ? <Goal done={week.get(p.id) ?? 0} goal={p.weeklyGoal * 60_000} color={colorVar(p.color)} /> : null}
              </span>
              <span className="muted num">{formatDuration(today.get(p.id) ?? 0)} today · {formatDuration(week.get(p.id) ?? 0)} week</span>
              {running.some((e) => e.projectId === p.id)
                ? <button onClick={() => apply({ entries: stopped() }, stoppedMessage(running[0]))}>Stop</button>
                : <button className="primary" onClick={() => start(p.id)}>Start</button>}
              <button className="ghost" onClick={() => rename(p)}>Rename</button>
              <button className="ghost" onClick={() => setGoal(p)}>Goal</button>
              <button className="ghost" onClick={() => apply({ projects: [{ ...p, archived: true }], entries: stopped().filter((e) => e.projectId === p.id) }, `Archived "${p.name}"`)}>Archive</button>
            </li>
          ))}
        </ul>
        <form className="row" onSubmit={addProject}>
          <input className="grow" aria-label="New project name" placeholder="New project name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          <button className="primary">Add project</button>
        </form>
        {archived.length > 0 && (
          <details>
            <summary>Archived ({archived.length})</summary>
            <ul className="list">
              {archived.map((p) => (
                <li key={p.id}>
                  <span className="grow"><Dot project={p} />{p.name}</span>
                  <button onClick={() => apply({ projects: [{ ...p, archived: false }] }, `Restored "${p.name}"`)}>Restore</button>
                  <button className="danger" onClick={() => remove(p)}>Delete</button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <aside className="dash-side">
      {projects.length > 0 && (
        <section className="card dash-manual">
          <h2>{editing ? 'Edit entry' : 'Add time manually'}</h2>
          <EntryForm
            key={editing?.id ?? 'new'}
            entry={editing}
            projects={editing ? projects : active}
            now={now}
            onSave={(entry) => {
              apply({ entries: [entry] }, editing ? 'Entry updated' : `Added ${formatDuration(entry.end! - entry.start)} to ${nameOf(entry.projectId)}`);
              setEditing(null);
            }}
            onCancel={() => setEditing(null)}
          />
        </section>
      )}

      <WeekDays data={data} projects={projects} now={now} />
      </aside>

      <section className="card dash-history">
        <h2>History</h2>
        {history.length === 0 && <p className="muted">No entries yet.</p>}
        <ul className="list">
          {history.slice(0, shown).map((e) => {
            const project = byId.get(e.projectId);
            return (
              <li key={e.id}>
                <span className="grow">
                  <Dot project={project} />{project?.name ?? 'Deleted project'}
                  {e.note && <span className="note">{e.note}</span>}
                </span>
                <span className="muted num">
                  {new Date(e.start).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })} · {toTimeInput(e.start)}–{toTimeInput(e.end!)}
                </span>
                <strong className="num">{formatDuration(e.end! - e.start)}</strong>
                {project && !project.archived && (
                  <button className="ghost" title="Start a new timer with the same project and note" onClick={() => start(e.projectId, e.note, 'Continued')}>▶ Continue</button>
                )}
                <button className="ghost" onClick={() => { setEditing(e); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</button>
                <button className="ghost danger" onClick={() => window.confirm('Delete this entry?') && apply({ deleteEntries: [e.id] }, 'Entry deleted')}>Delete</button>
              </li>
            );
          })}
        </ul>
        {history.length > shown && <button onClick={() => setShown(shown + 50)}>Show more</button>}
      </section>
      </div>
    </>
  );
}

/** Hours per day of the current week, stacked by project. */
function WeekDays({ data, projects, now }: { data: Data; projects: Project[]; now: number }) {
  const monday = startOfWeek(now);
  const days = [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const from = addDays(monday, i);
    const totals = totalsByProject(data.entries, { from, to: addDays(from, 1) }, now);
    return { from, totals, sum: [...totals.values()].reduce((a, b) => a + b, 0) };
  });
  const peak = Math.max(HOUR, ...days.map((d) => d.sum));
  const total = days.reduce((a, d) => a + d.sum, 0);
  const worked = days.filter((d) => d.sum > 0).length;
  const today = startOfDay(now);

  return (
    <section className="card dash-week">
      <h2>This week</h2>
      <div className="week" role="list">
        {days.map((d) => (
          <div
            key={d.from}
            role="listitem"
            className={`week-day${d.from === today ? ' today' : ''}`}
            title={`${new Date(d.from).toLocaleDateString(undefined, { weekday: 'long' })}: ${formatDuration(d.sum)}`}
          >
            <span className="small muted num">{d.sum ? formatDuration(d.sum) : ''}</span>
            <span className="week-track">
              <span className="week-bar" style={{ height: `${(d.sum / peak) * 100}%` }}>
                {projects.filter((p) => d.totals.has(p.id)).map((p) => (
                  <span key={p.id} style={{ flexGrow: d.totals.get(p.id), background: colorVar(p.color) }} />
                ))}
              </span>
            </span>
            <span className="small">{new Date(d.from).toLocaleDateString(undefined, { weekday: 'short' })}</span>
          </div>
        ))}
      </div>
      <p className="muted small week-foot">
        {worked ? `Average ${formatDuration(total / worked)} on the ${worked} day${worked === 1 ? '' : 's'} you worked` : 'No time recorded this week yet.'}
      </p>
    </section>
  );
}

interface TimerProps {
  entry: Entry;
  project?: Project;
  now: number;
  save: (e: Entry, message?: string) => void;
  discard: () => void;
}

function RunningTimer({ entry, project, now, save, discard }: TimerProps) {
  const [note, setNote] = useState(entry.note);
  const [startText, setStartText] = useState(toTimeInput(entry.start));
  const [kept, setKept] = useState(false);
  const [stopAt, setStopAt] = useState(() => {
    // Best guess for when work stopped: when this app was last left, or an hour in.
    const seen = Number(localStorage.getItem(LAST_SEEN_KEY));
    const guess = seen > entry.start && seen < Date.now() ? seen : entry.start + HOUR;
    return toDatetimeInput(Math.min(guess, Date.now()));
  });
  const [problem, setProblem] = useState('');

  const saveNote = () => {
    if (note !== entry.note) save({ ...entry, note });
  };

  // Saves shortly after typing stops, so closing the tab does not lose the note.
  useEffect(() => {
    const id = setTimeout(saveNote, 400);
    return () => clearTimeout(id);
  }, [note, entry.note]);

  useEffect(() => setStartText(toTimeInput(entry.start)), [entry.start]);

  // "I started 10 minutes ago": a start time later than now means yesterday.
  const saveStart = () => {
    if (!startText || startText === toTimeInput(entry.start)) return;
    let start = fromInputs(toDateInput(Date.now()), startText);
    if (start > Date.now()) start = addDays(start, -1);
    save({ ...entry, note, start }, `Start time changed to ${toTimeInput(start)}`);
  };

  const stopEarlier = () => {
    const end = new Date(stopAt).getTime();
    if (!(end > entry.start && end <= Date.now())) {
      setProblem('Choose a time after the timer started and not in the future.');
      return;
    }
    save({ ...entry, note, end }, `Stopped at ${toTimeInput(end)} · ${formatDuration(end - entry.start)}`);
  };

  return (
    <section className="card timer">
      <div>
        <Dot project={project} />
        <strong>{project?.name ?? 'Deleted project'}</strong>
      </div>
      <div className="clock">{formatClock(now - entry.start)}</div>
      <label className="started">
        Started
        <input
          type="time"
          aria-label="Start time"
          value={startText}
          onChange={(e) => setStartText(e.target.value)}
          onBlur={saveStart}
          onKeyDown={(e) => e.key === 'Enter' && saveStart()}
        />
      </label>
      <input
        className="timer-note"
        aria-label="Note for the running timer"
        placeholder="What are you working on?"
        value={note}
        maxLength={500}
        onChange={(e) => setNote(e.target.value)}
        onBlur={saveNote}
      />
      <button className="primary" onClick={() => save({ ...entry, note, end: Date.now() }, `Stopped ${project?.name ?? 'timer'} · ${formatDuration(Date.now() - entry.start)}`)}>Stop</button>

      {!kept && now - entry.start > LONG_RUN && (
        <div className="forgot" role="alert">
          <strong>Did you forget to stop this timer? It has been running for {formatDuration(now - entry.start)}.</strong>
          <div className="row">
            <label className="row">
              Stop it at
              <input type="datetime-local" value={stopAt} onChange={(e) => setStopAt(e.target.value)} />
            </label>
            <button onClick={stopEarlier}>Stop at this time</button>
            <button onClick={discard}>Discard</button>
            <button onClick={() => setKept(true)}>Keep it running</button>
          </div>
          {problem && <p>{problem}</p>}
        </div>
      )}
    </section>
  );
}

function Goal({ done, goal, color }: { done: number; goal: number; color: string }) {
  const pct = Math.min(100, (done / goal) * 100);
  return (
    <span className="goal">
      <span className="goal-bar" role="progressbar" aria-label="Weekly goal" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${pct}%`, background: color }} />
      </span>
      <span className="muted small num">
        {done >= goal ? '✓ Goal reached · ' : ''}{formatDuration(done)} of {formatDuration(goal)} this week
      </span>
    </span>
  );
}

function Stat({ label, value, children }: { label: string; value: string; children?: React.ReactNode }) {
  return (
    <div className="card stat">
      <span className="muted small">{label}</span>
      <strong>{value}</strong>
      {children}
    </div>
  );
}

function Dot({ project }: { project?: Project }) {
  return <span className="dot" style={{ background: colorVar(project?.color ?? 8) }} />;
}

interface FormProps {
  entry: Entry | null;
  projects: Project[];
  now: number;
  onSave: (e: Entry) => void;
  onCancel: () => void;
}

function EntryForm({ entry, projects, now, onSave, onCancel }: FormProps) {
  const [projectId, setProjectId] = useState(entry?.projectId ?? '');
  const [date, setDate] = useState(toDateInput(entry?.start ?? now));
  const [from, setFrom] = useState(entry ? toTimeInput(entry.start) : '00:00');
  const [to, setTo] = useState(entry?.end ? toTimeInput(entry.end) : '00:00');
  const [note, setNote] = useState(entry?.note ?? '');
  const [error, setError] = useState('');
  const selected = projects.some((p) => p.id === projectId) ? projectId : (projects[0]?.id ?? '');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    // Inputs only hold minutes, so keep the exact times when they were not edited.
    const unchanged = entry?.end != null && date === toDateInput(entry.start)
      && from === toTimeInput(entry.start) && to === toTimeInput(entry.end);
    const span = unchanged ? { start: entry.start, end: entry.end! } : manualSpan(date, from, to);
    if (!selected) return setError('Choose a project.');
    if (!span) return setError('Enter a start and an end time.');
    if (span.end > Date.now()) return setError('That time is in the future.');
    setError('');
    onSave({ id: entry?.id ?? crypto.randomUUID(), projectId: selected, note: note.trim(), ...span });
    // Clear the form, so pressing Add again cannot save the same time twice.
    setFrom('00:00');
    setTo('00:00');
    setNote('');
  };

  return (
    <form className="entry-form" onSubmit={submit}>
      <label>Project
        <select value={selected} onChange={(e) => setProjectId(e.target.value)}>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      <label>Date<input type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></label>
      <label>Start<input type="time" required value={from} onChange={(e) => setFrom(e.target.value)} /></label>
      <label>End<input type="time" required value={to} onChange={(e) => setTo(e.target.value)} /></label>
      <label className="wide">Note<input value={note} maxLength={500} placeholder="Optional" onChange={(e) => setNote(e.target.value)} /></label>
      <button className="primary">{entry ? 'Save changes' : 'Add entry'}</button>
      {entry && <button type="button" onClick={onCancel}>Cancel</button>}
      {error && <p className="error wide" role="alert">{error}</p>}
    </form>
  );
}
