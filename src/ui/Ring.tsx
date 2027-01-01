import type { ReactNode } from 'react';

/** Un anneau qui se remplit ; ce qu'il dit est écrit au milieu. */
export function Ring({ part, label, size, width = 10, children }: { part: number; label: string; size: number; width?: number; children?: ReactNode }) {
  const r = (size - width) / 2;
  const round = 2 * Math.PI * r;
  const on = Math.min(1, Math.max(0, part)) * round;
  return (
    <div className="ring" role="img" aria-label={label} style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={width} />
        {on > 0 && <circle className="on" cx={size / 2} cy={size / 2} r={r} strokeWidth={width} strokeDasharray={`${on} ${round}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}
      </svg>
      <div aria-hidden="true">{children}</div>
    </div>
  );
}
