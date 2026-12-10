import { useEffect, useState, type FormEvent } from 'react';
import { colorVar } from './colors';
import type { Change } from './store';
import {
  addDays, formatClock, formatDuration, manualSpan, retentionCutoff, startOfDay,
  startOfWeek, toDateInput, toTimeInput, totalsByProject,
} from './time';
import type { Data, Entry, Project } from './types';

interface Props { data: Data; now: number; apply: (c: Change) => void }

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
  const history = data.entries.filter((e) => e.end !== null).sort((a, b) => b.start - a.start);

  const stopped = () => running.map((e) => ({ ...e, end: Date.now() }));

  // Only one timer runs at a time: starting a project stops the current one.
  const start = (projectId: string) =>
    apply({ entries: [...stopped(), { id: crypto.randomUUID(), projectId, start: Date.now(), end: null, note: '' }] });

  const addProject = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const used = new Set(data.projects.map((p) => p.color));
    const color = [0, 1, 2, 3, 4, 5, 6, 7].find((c) => !used.has(c)) ?? 8;
    apply({ projects: [{ id: crypto.randomUUID(), name: name.trim(), color, archived: false }] });
    setName('');
  };

  const rename = (p: Project) => {
    const next = window.prompt('Project name', p.name)?.trim();
    if (next) apply({ projects: [{ ...p, name: next }] });
  };

  const remove = (p: Project) => {
    const mine = data.entries.filter((e) => e.projectId === p.id);
    if (window.confirm(`Delete "${p.name}" and its ${mine.length} time entries? This cannot be undone.`)) {
      apply({ deleteProjects: [p.id], deleteEntries: mine.map((e) => e.id) });
    }
  };

  return (
    <>
      {running.map((e) => (
        <RunningTimer key={e.id} entry={e} project={byId.get(e.projectId)} now={now} save={(entry) => apply({ entries: [entry] })} />
      ))}

      <div className="stats">
        <Stat label="Today" value={formatDuration(sum(today))} />
        <Stat label="This week" value={formatDuration(sum(week))} />
        <Stat label="Active projects" value={String(active.length)} />
      </div>

      <section className="card">
        <h2>Projects</h2>
        {active.length === 0 && <p className="muted">Add your first project below, then press Start.</p>}
        <ul className="list">
          {active.map((p) => (
            <li key={p.id}>
              <span className="grow"><Dot project={p} />{p.name}</span>
              <span className="muted num">{formatDuration(today.get(p.id) ?? 0)} today · {formatDuration(week.get(p.id) ?? 0)} week</span>
              {running.some((e) => e.projectId === p.id)
                ? <button onClick={() => apply({ entries: stopped() })}>Stop</button>
                : <button className="primary" onClick={() => start(p.id)}>Start</button>}
              <button className="ghost" onClick={() => rename(p)}>Rename</button>
              <button className="ghost" onClick={() => apply({ projects: [{ ...p, archived: true }], entries: stopped().filter((e) => e.projectId === p.id) })}>Archive</button>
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
                  <button onClick={() => apply({ projects: [{ ...p, archived: false }] })}>Restore</button>
                  <button className="danger" onClick={() => remove(p)}>Delete</button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      {projects.length > 0 && (
        <section className="card">
          <h2>{editing ? 'Edit entry' : 'Add time manually'}</h2>
          <EntryForm
            key={editing?.id ?? 'new'}
            entry={editing}
            projects={editing ? projects : active}
            now={now}
            onSave={(entry) => { apply({ entries: [entry] }); setEditing(null); }}
            onCancel={() => setEditing(null)}
          />
        </section>
      )}

      <section className="card">
        <h2>History</h2>
        {history.length === 0 && <p className="muted">No entries yet.</p>}
        <ul className="list">
          {history.slice(0, shown).map((e) => (
            <li key={e.id}>
              <span className="grow">
                <Dot project={byId.get(e.projectId)} />{byId.get(e.projectId)?.name ?? 'Deleted project'}
                {e.note && <span className="note">{e.note}</span>}
              </span>
              <span className="muted num">
                {new Date(e.start).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })} · {toTimeInput(e.start)}–{toTimeInput(e.end!)}
              </span>
              <strong className="num">{formatDuration(e.end! - e.start)}</strong>
              <button className="ghost" onClick={() => { setEditing(e); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</button>
              <button className="ghost danger" onClick={() => window.confirm('Delete this entry?') && apply({ deleteEntries: [e.id] })}>Delete</button>
            </li>
          ))}
        </ul>
        {history.length > shown && <button onClick={() => setShown(shown + 50)}>Show more</button>}
        <p className="muted small">Entries older than 12 months are deleted automatically. Export a CSV from Reports to keep a copy.</p>
      </section>
    </>
  );
}

function RunningTimer({ entry, project, now, save }: { entry: Entry; project?: Project; now: number; save: (e: Entry) => void }) {
  const [note, setNote] = useState(entry.note);
  const saveNote = () => {
    if (note !== entry.note) save({ ...entry, note });
  };

  // Saves shortly after typing stops, so closing the tab does not lose the note.
  useEffect(() => {
    const id = setTimeout(saveNote, 400);
    return () => clearTimeout(id);
  }, [note, entry.note]);

  return (
    <section className="card timer">
      <div>
        <Dot project={project} />
        <strong>{project?.name ?? 'Deleted project'}</strong>
      </div>
      <div className="clock">{formatClock(now - entry.start)}</div>
      <input
        aria-label="Note for the running timer"
        placeholder="What are you working on?"
        value={note}
        maxLength={500}
        onChange={(e) => setNote(e.target.value)}
        onBlur={saveNote}
      />
      <button className="primary" onClick={() => save({ ...entry, note, end: Date.now() })}>Stop</button>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card stat">
      <span className="muted small">{label}</span>
      <strong>{value}</strong>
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
  const [from, setFrom] = useState(entry ? toTimeInput(entry.start) : '09:00');
  const [to, setTo] = useState(entry?.end ? toTimeInput(entry.end) : '10:00');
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
    if (!span) return setError('Enter a date, and start and end times that differ.');
    if (span.end < retentionCutoff(Date.now())) return setError('That date is more than 12 months ago.');
    if (span.end > Date.now()) return setError('That time is in the future.');
    setError('');
    onSave({ id: entry?.id ?? crypto.randomUUID(), projectId: selected, note: note.trim(), ...span });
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
