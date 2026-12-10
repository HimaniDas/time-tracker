export interface Project {
  id: string;
  name: string;
  /** Colour slot 0-7. 8 means "no colour left" and renders grey. */
  color: number;
  archived: boolean;
  /** Weekly target in minutes. null for none; undefined if the database has no goal column yet. */
  weeklyGoal?: number | null;
}

export interface Entry {
  id: string;
  projectId: string;
  /** Epoch milliseconds. */
  start: number;
  /** null while the timer is running. */
  end: number | null;
  note: string;
}

export interface Data {
  projects: Project[];
  entries: Entry[];
}
