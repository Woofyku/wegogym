import { useLayoutEffect, useRef, useState } from 'react';

/** Le dernier nombre montré sous ce nom : en passant à la série suivante, il roule jusqu'au nouveau. */
const last = new Map<string, { text: string; at: number }>();
const JUST_NOW = 200;

const size = (text: string): number => Number(text.replace(',', '.')) || 0;

/** Un nombre dont les chiffres roulent comme un compteur quand il change ; seuls ceux qui changent bougent. */
export function Digits({ text, name }: { text: string; name: string }) {
  const [roll, setRoll] = useState<{ text: string; was: string | null }>({ text, was: null });
  if (roll.text !== text) setRoll({ text, was: roll.text });
  const shown = useRef(text);
  shown.current = text;
  useLayoutEffect(() => {
    const l = last.get(name);
    if (l && l.text !== text && performance.now() - l.at < JUST_NOW) setRoll({ text, was: l.text });
    return () => void last.set(name, { text: shown.current, at: performance.now() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);
  const { was } = roll;
  if (was === null || matchMedia('(prefers-reduced-motion: reduce)').matches) return <>{text}</>;
  const up = size(text) >= size(was);
  return (
    <span className="digits" key={`${was}>${text}`} onAnimationEnd={() => setRoll({ text, was: null })}>
      {[...text].map((c, i) => {
        const old = was[was.length - text.length + i] ?? '';
        return <i key={i} className={old === c ? undefined : up ? 'up' : 'down'} data-was={old}>{c}</i>;
      })}
    </span>
  );
}
