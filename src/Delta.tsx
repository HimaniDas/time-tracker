import { formatDuration } from './time';

/** "▲ 2h 10m vs last week" */
export function Delta({ current, previous, label }: { current: number; previous: number; label: string }) {
  const diff = current - previous;
  if (Math.abs(diff) < 60_000) return <span className="delta muted">Same as {label}</span>;
  return (
    <span className={`delta ${diff > 0 ? 'up' : 'down'}`}>
      {diff > 0 ? '▲' : '▼'} {formatDuration(Math.abs(diff))} vs {label}
    </span>
  );
}
