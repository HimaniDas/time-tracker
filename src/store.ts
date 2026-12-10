import type { Data, Entry, Project } from './types';

export interface Change {
  projects?: Project[];
  entries?: Entry[];
  deleteProjects?: string[];
  deleteEntries?: string[];
}

export interface Store {
  /** Calls onData now and after every change. Returns an unsubscribe function. */
  subscribe(onData: (data: Data) => void, onError: (e: Error) => void): () => void;
  apply(change: Change): Promise<void>;
}

const KEY = 'time-tracker-data';

function merge<T extends { id: string }>(items: T[], put: T[] = [], remove: string[] = []): T[] {
  const map = new Map(items.map((i) => [i.id, i]));
  for (const i of put) map.set(i.id, i);
  for (const id of remove) map.delete(id);
  return [...map.values()];
}

export function applyChange(data: Data, c: Change): Data {
  return {
    projects: merge(data.projects, c.projects, c.deleteProjects),
    entries: merge(data.entries, c.entries, c.deleteEntries),
  };
}

export function readLocal(): Data {
  const raw = localStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as Data) : { projects: [], entries: [] };
}

export function clearLocal(): void {
  localStorage.removeItem(KEY);
}

export function localStore(): Store {
  const listeners = new Set<(d: Data) => void>();
  return {
    subscribe(onData, onError) {
      const emit = () => {
        try {
          onData(readLocal());
        } catch (e) {
          onError(e as Error);
        }
      };
      // Keeps two open tabs in step.
      window.addEventListener('storage', emit);
      listeners.add(onData);
      emit();
      return () => {
        window.removeEventListener('storage', emit);
        listeners.delete(onData);
      };
    },
    async apply(change) {
      const next = applyChange(readLocal(), change);
      localStorage.setItem(KEY, JSON.stringify(next));
      listeners.forEach((l) => l(next));
    },
  };
}
