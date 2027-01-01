import type { ReactNode } from 'react';

const PATHS: Record<string, ReactNode> = {
  home: <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  list: (<><path d="M3 6h13M3 12h13M3 18h8" /><path d="M17 15l5 3-5 3z" /></>),
  dumbbell: (<><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" /></>),
  clock: (<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>),
  back: <path d="M15 5l-7 7 7 7" />,
  chevron: <path d="M9 5l7 7-7 7" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  pencil: (<><path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z" /><path d="M14.5 6.5l3 3" /></>),
  trash: (<><path d="M4 7h16M10 11v6M14 11v6" /><path d="M6 7l1 13h10l1-13M9 7V4h6v3" /></>),
  dots: (<><circle cx="5" cy="12" r="1.2" /><circle cx="12" cy="12" r="1.2" /><circle cx="19" cy="12" r="1.2" /></>),
  target: (<><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.2" /></>),
  play: <path d="M7 4.5v15l12-7.5z" fill="currentColor" />,
  pause: <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" />,
  swap: <path d="M4 8h14l-3-3M20 16H6l3 3" />,
  note: (<><path d="M5 4h10l4 4v12H5z" /><path d="M14 4v5h5" /></>),
  gear: (<><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" /></>),
  sliders: <path d="M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M6 14v6" />,
  search: (<><circle cx="11" cy="11" r="6.5" /><path d="M16 16l5 5" /></>),
  pin: (<><path d="M12 21c4.500-4.700 7-8 7-11.500a7 7 0 1 0-14 0C5 13 7.500 16.300 12 21z" /><circle cx="12" cy="9.500" r="2.500" /></>),
  fold: <path d="M6 9.500l6 6 6-6" />,
  erase: <path d="M8 6h12a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H8l-5-6zM11 9.500l5 5M16 9.500l-5 5" />,
  up: <path d="M12 19V6M6 11l6-6 6 6" />,
  down: <path d="M12 5v13M6 13l6 6 6-6" />,
  link: <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />,
  trophy: (<><path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4v2a3 3 0 0 0 4 2.8M16 6h4v2a3 3 0 0 1-4 2.8M12 14v4M8 20h8" /></>),
  download: <path d="M12 4v11M7 11l5 5 5-5M5 20h14" />,
  upload: <path d="M12 16V5M7 9l5-5 5 5M5 20h14" />,
  run: (<><circle cx="15" cy="5" r="1.8" /><path d="M5 20l4-5 3 2 2-5-3-2 2-3 4 2 2 3M9 8l-3 1" /></>),
  share: (<><path d="M12 15V4M8 7.5L12 3.5l4 4" /><path d="M6 11H5v9h14v-9h-1" /></>),
  cloud: (<><path d="M7 18.5h10a4.3 4.3 0 0 0 .7-8.5A6 6 0 0 0 6.3 9.2 4.7 4.7 0 0 0 7 18.5z" /></>),
  shield: (<><path d="M12 3l7.5 3v5.5c0 4.4-3 7.8-7.5 9.5-4.5-1.7-7.5-5.1-7.5-9.5V6z" /><path d="M8.5 12l2.5 2.5 4.5-4.5" /></>),
  globe: (<><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z" /></>),
  sun: (<><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3L7 7M17 17l1.7 1.7M5.3 18.7L7 17M17 7l1.7-1.7" /></>),
  again: (<><path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5" /><path d="M4 4v4.5h4.5" /></>),
  stop: <rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor" />,
  timer: (<><circle cx="12" cy="13.5" r="7.5" /><path d="M12 9.5v4M9.5 3h5" /></>),
  body: (<><circle cx="12" cy="5" r="2.2" /><path d="M5 9.5h14M9.5 9.5v5L8 21M14.5 9.5v5L16 21M9.5 14.5h5" /></>),
  scale: (<><rect x="3.5" y="3.5" width="17" height="17" rx="2.5" /><path d="M8 9.5a5 5 0 0 1 8 0l-2 2h-4z" /></>),
  camera: (<><path d="M4 8h3.5L9 5.5h6L16.5 8H20a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" /><circle cx="12" cy="13.5" r="3.6" /></>),
  image: (<><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="M4 17l5-4 3.5 2.5L16 12l4.5 4" /></>),
  shirt: <path d="M8.5 4L3.5 7l2 4L8 10v10h8V10l2.5 1 2-4-5-3a3.5 3.5 0 0 1-7 0z" />,
  dice: (<><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01" /></>),
  barcode: (<path d="M4 6v12M7.5 6v12M10.5 6v12M14 6v12M16.5 6v12M20 6v12" />),
  meal: (<><path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3" /><path d="M17 21v-7M17 14c-2 0-3-2-3-5.5S15.5 3 17 3z" /></>),
  users: (<><circle cx="9" cy="8" r="3.4" /><path d="M2.5 20c.4-4 2.9-6 6.5-6s6.1 2 6.5 6" /><path d="M15.5 4.9a3.4 3.4 0 0 1 0 6.200M17.5 14.3c2.3.7 3.7 2.600 4 5.700" /></>),
  user: (<><circle cx="12" cy="8" r="3.8" /><path d="M4.500 20.500c.5-4.300 3.400-6.500 7.500-6.500s7 2.200 7.500 6.500" /></>),
  star: <path d="M12 3.600l2.600 5.300 5.800.800-4.200 4.100 1 5.800-5.200-2.700-5.200 2.700 1-5.800L3.600 9.700l5.800-.800z" />,
  starred: <path d="M12 3.600l2.600 5.300 5.800.800-4.200 4.100 1 5.800-5.200-2.700-5.200 2.700 1-5.800L3.600 9.700l5.800-.800z" fill="currentColor" />,
  flame: <path d="M12 3c.500 3.500 5.500 5.500 5.500 11a5.500 5.500 0 0 1-11 0c0-2.200 1-3.700 2.300-5 .200 1.500.900 2.400 1.700 2.800C10.300 8.500 10.800 5.500 12 3z" />,
  filter: <path d="M4 6h16M7 12h10M10 18h4" />,
};

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 22, stroke = 2 }: { name: keyof typeof PATHS | string; size?: number; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {PATHS[name]}
    </svg>
  );
}

/** La marque : une barre chargée, pliée en W. */
export function Mark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="40 70 432 324" aria-hidden="true" focusable="false">
      <path d="M70 178H150L203 350L256 222L309 350L362 178H442" fill="none" stroke="currentColor" strokeWidth="44" strokeLinejoin="round" strokeLinecap="round" />
      <rect x="88" y="92" width="42" height="172" rx="16" style={{ fill: 'var(--play)' }} />
      <rect x="382" y="92" width="42" height="172" rx="16" style={{ fill: 'var(--play)' }} />
    </svg>
  );
}
