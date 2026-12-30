import { dec, t } from '../../i18n';
import { muscleLabel } from '../../domain/format';
import type { MonthReview } from '../../domain/month';
import { lookOf, PAPER, type Palette } from '../../domain/palette';
import { monthName } from './time';

const W = 1080;
const H = 1350;

/** Image du bilan (1080 × 1350 au plus), dessinée sur le téléphone : rien n'est envoyé nulle part. */
export async function monthImage(r: MonthReview, nameOf: (id: string) => string, palette: Palette): Promise<Blob | null> {
  const C = { ...PAPER.light, ...lookOf(palette).light };
  await Promise.all(["500 40px 'Instrument Sans Variable'", "600 40px 'Instrument Sans Variable'", "600 40px 'Instrument Num'"].map((f) => document.fonts?.load(f))).catch(() => undefined);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  if (!c) return null;
  const text = (words: string, x: number, y: number, size: number, o: { bold?: boolean; color?: string; num?: boolean; align?: CanvasTextAlign; max?: number } = {}) => {
    c.font = o.num ? `600 ${size}px 'Instrument Num', system-ui, sans-serif` : `${o.bold ? 600 : 500} ${size}px 'Instrument Sans Variable', system-ui, sans-serif`;
    c.fillStyle = o.color ?? C.ink;
    c.textAlign = o.align ?? 'left';
    let s = words;
    while (o.max && s.length > 2 && c.measureText(s).width > o.max) s = `${s.slice(0, -2).trimEnd()}…`;
    c.fillText(s, x, y);
  };
  const box = (x: number, y: number, w: number, h: number, rad: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, rad);
    c.fill();
  };
  c.fillStyle = C.bg;
  c.fillRect(0, 0, W, H);

  // la barre en W
  c.save();
  c.translate(60, 44);
  c.scale(0.2, 0.2);
  c.lineWidth = 44;
  c.lineJoin = c.lineCap = 'round';
  c.strokeStyle = C.ink;
  c.stroke(new Path2D('M70 178H150L203 350L256 222L309 350L362 178H442'));
  c.restore();
  box(77.6, 62.4, 8.4, 34.4, 3.2, C.now);
  box(136.4, 62.4, 8.4, 34.4, 3.2, C.now);
  text('WE GO GYM', 172, 108, 32, { bold: true });

  text(monthName(r.month), 72, 244, 84, { bold: true, max: W - 144 });
  const tiles: [string, string][] = [[String(r.sessions), r.sessions === 1 ? t('workout') : t('workouts')], [String(r.sets), t('sets')], [dec((r.volume / 1000).toFixed(1)), t('tonnes')]];
  if (r.runs > 0) tiles.push([r.km > 0 ? dec(Math.round(r.km * 10) / 10) : String(r.runs), r.km > 0 ? t('km run') : t('runs|tile')]);
  const tw = (W - 144 - 20 * (tiles.length - 1)) / tiles.length;
  tiles.forEach(([n, l], i) => {
    const x = 72 + i * (tw + 20);
    box(x, 296, tw, 190, 32, i === 0 ? C.btn : C.surface2);
    text(n, x + 28, 396, 72, { color: i === 0 ? C.on : C.ink, num: true, max: tw - 48 });
    text(l, x + 28, 446, 30, { color: i === 0 ? C.on : C.soft });
  });

  let y = 570;
  if (r.progress.length > 0) {
    text(t('Heavier than ever'), 72, y, 40, { bold: true });
    y += 66;
    for (const p of r.progress.slice(0, 4)) {
      text(nameOf(p.exerciseId), 72, y, 34, { max: 560 });
      text(`${p.from}  →`, 850, y, 32, { color: C.soft, align: 'right' });
      text(`${dec(p.to)} kg`, W - 72, y, 38, { num: true, color: C.ac, align: 'right' });
      y += 62;
    }
    y += 34;
  }
  const muscles = r.muscles.slice(0, Math.max(3, Math.floor((H - y - 130) / 58)));
  if (muscles.length > 0) {
    text(t('Sets per muscle'), 72, y, 40, { bold: true });
    y += 58;
    const max = muscles[0]!.sets;
    for (const m of muscles) {
      text(muscleLabel(m.muscle), 72, y, 32, { max: 260 });
      box(350, y - 25, Math.max(10, (m.sets / max) * (W - 350 - 160)), 26, 8, C.btn);
      text(String(m.sets), W - 72, y, 32, { num: true, align: 'right', color: C.soft });
      y += 58;
    }
  }
  // petit mois : on coupe le vide du bas (carré au minimum)
  const h = Math.min(H, Math.max(W, y + 40));
  const out = document.createElement('canvas');
  out.width = W;
  out.height = h;
  out.getContext('2d')?.drawImage(canvas, 0, 0);
  return new Promise((res) => out.toBlob(res, 'image/png'));
}
