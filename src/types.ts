export interface Project {
  id: string;
  name: string;
  /** Colour slot 0-7. 8 means "no colour left" and renders grey. */
  color: number;
  archived: boolean;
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
