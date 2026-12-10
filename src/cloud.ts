import { initializeApp, type FirebaseOptions } from 'firebase/app';
import { GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection, doc, initializeFirestore, onSnapshot, persistentLocalCache,
  persistentMultipleTabManager, writeBatch,
} from 'firebase/firestore';
import type { Store } from './store';
import type { Entry, Project } from './types';

export function connect(config: FirebaseOptions) {
  const app = initializeApp(config);
  const auth = getAuth(app);
  // The offline cache lets the timer keep working without a connection.
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });

  return {
    onUser: (cb: (u: User | null) => void) => onAuthStateChanged(auth, cb),
    signIn: () => signInWithPopup(auth, new GoogleAuthProvider()),
    signOut: () => signOut(auth),
    store(uid: string): Store {
      const projects = collection(db, 'users', uid, 'projects');
      const entries = collection(db, 'users', uid, 'entries');
      return {
        subscribe(onData, onError) {
          let p: Project[] | null = null;
          let e: Entry[] | null = null;
          const emit = () => {
            if (p && e) onData({ projects: p, entries: e });
          };
          const stopP = onSnapshot(projects, (s) => { p = s.docs.map((d) => d.data() as Project); emit(); }, onError);
          const stopE = onSnapshot(entries, (s) => { e = s.docs.map((d) => d.data() as Entry); emit(); }, onError);
          return () => { stopP(); stopE(); };
        },
        async apply(c) {
          const ops = [
            ...(c.projects ?? []).map((x) => ({ ref: doc(projects, x.id), data: x })),
            ...(c.entries ?? []).map((x) => ({ ref: doc(entries, x.id), data: x })),
            ...(c.deleteProjects ?? []).map((id) => ({ ref: doc(projects, id), data: null })),
            ...(c.deleteEntries ?? []).map((id) => ({ ref: doc(entries, id), data: null })),
          ];
          const commits: Promise<void>[] = [];
          // Firestore allows at most 500 writes per batch.
          for (let i = 0; i < ops.length; i += 450) {
            const batch = writeBatch(db);
            for (const op of ops.slice(i, i + 450)) {
              if (op.data) batch.set(op.ref, op.data);
              else batch.delete(op.ref);
            }
            commits.push(batch.commit());
          }
          await Promise.all(commits);
        },
      };
    },
  };
}
