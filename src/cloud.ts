import { applyChange, type Store } from './store';
import { supabase } from './supabase';
import type { Data, Entry, Project } from './types';

interface ProjectRow { id: string; name: string; color: number; archived: boolean }
interface EntryRow { id: string; project_id: string; start_ms: number; end_ms: number | null; note: string }

/** Supabase returns at most 1000 rows per request, so read in pages. */
async function readAll<T>(table: string): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await supabase.from(table).select('*').order('id').range(rows.length, rows.length + 999);
    if (error) throw new Error(error.message);
    rows.push(...(data as T[]));
    if (data.length < 1000) return rows;
  }
}

async function load(): Promise<Data> {
  const [projects, entries] = await Promise.all([readAll<ProjectRow>('projects'), readAll<EntryRow>('entries')]);
  return {
    projects: projects.map(({ id, name, color, archived }): Project => ({ id, name, color, archived })),
    entries: entries.map((r): Entry => ({ id: r.id, projectId: r.project_id, start: r.start_ms, end: r.end_ms, note: r.note })),
  };
}

async function check(request: PromiseLike<{ error: { message: string } | null }>) {
  const { error } = await request;
  if (error) throw new Error(error.message);
}

function chunks<T>(items: T[] = [], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export function cloudStore(userId: string): Store {
  let data: Data | null = null;
  let version = 0;
  let queue: Promise<unknown> = Promise.resolve();
  let listener: ((d: Data) => void) | null = null;
  let fail: (e: Error) => void = () => {};

  // Requests run one at a time, so changes reach the database in order.
  const enqueue = (task: () => Promise<void>) => {
    const result = queue.then(task);
    queue = result.catch(() => {});
    return result;
  };

  const refresh = () =>
    enqueue(async () => {
      const started = version;
      const next = await load();
      // Skip if something changed locally while loading.
      if (started !== version) return;
      data = next;
      listener?.(next);
    }).catch((e: Error) => fail(new Error(`Could not load your data: ${e.message}`)));

  return {
    subscribe(onData, onError) {
      listener = onData;
      fail = onError;
      // Picks up changes made on other devices when you come back to this one.
      const onVisible = () => {
        if (document.visibilityState === 'visible') refresh();
      };
      document.addEventListener('visibilitychange', onVisible);
      refresh();
      return () => {
        document.removeEventListener('visibilitychange', onVisible);
        listener = null;
      };
    },
    apply(change) {
      version++;
      // Show the change immediately, then save it.
      if (data) {
        data = applyChange(data, change);
        listener?.(data);
      }
      return enqueue(async () => {
        for (const part of chunks(change.projects, 500)) {
          await check(supabase.from('projects').upsert(part.map((p) => ({ user_id: userId, ...p }))));
        }
        for (const part of chunks(change.entries, 500)) {
          await check(supabase.from('entries').upsert(part.map((e) => ({
            user_id: userId, id: e.id, project_id: e.projectId, start_ms: e.start, end_ms: e.end, note: e.note,
          }))));
        }
        for (const ids of chunks(change.deleteEntries, 100)) {
          await check(supabase.from('entries').delete().in('id', ids));
        }
        for (const ids of chunks(change.deleteProjects, 100)) {
          await check(supabase.from('projects').delete().in('id', ids));
        }
      }).catch((e: Error) => {
        refresh(); // Show what is really saved.
        throw e;
      });
    },
  };
}
