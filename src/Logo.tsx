import { useId } from 'react';

/** Stopwatch with a teal progress ring on a near-black tile. Same artwork as public/favicon.svg. */
export function Logo({ size = 34 }: { size?: number }) {
  const bg = useId();
  return (
    <svg className="logo" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id={bg} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1e1e1e" />
          <stop offset="1" stopColor="#121212" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${bg})`} />
      <rect x="27" y="8" width="10" height="5" rx="2.5" fill="#ffffff" />
      <rect x="44.5" y="14" width="7" height="4.5" rx="2.25" fill="#ffffff" transform="rotate(45 48 16.25)" />
      <circle cx="32" cy="36" r="17" fill="none" stroke="#ffffff" strokeOpacity=".18" strokeWidth="5" />
      <circle cx="32" cy="36" r="17" fill="none" stroke="#36a18b" strokeWidth="5" strokeLinecap="round" strokeDasharray="72 107" transform="rotate(-90 32 36)" />
      <path d="M32 36 L39 27" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" />
      <circle cx="32" cy="36" r="3.5" fill="#ffffff" />
    </svg>
  );
}
