import { t } from '../i18n';
import { useEffect } from 'react';
import { formatWeight } from '../domain/format';
import type { LiveRecord } from '../domain/live';

const BARS = [34, 48, 62, 78, 100];

/** Petite célébration quand une série bat le record ; disparaît seule, ou d'un toucher. */
export function RecordBanner({ record, name, onClose }: { record: LiveRecord; name: string; onClose: () => void }) {
  useEffect(() => {
    navigator.vibrate?.([30, 60, 30]);
    const t = setTimeout(onClose, 5000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [record]);
  const weight = record.kind === 'weight';
  return (
    <div role="status">
      <button type="button" className="record" onClick={onClose}>
        <span className="stack-bars" aria-hidden="true">{BARS.map((h, i) => <i key={h} style={{ height: `${h}%`, animationDelay: `${i * 70}ms` }} />)}</span>
        <span className="what">
          <span>{weight ? t('New best weight') : t('New best estimated 1RM')} · {name}</span>
          <b>{formatWeight(record.value)} {t('kg')}</b>
          <span>{t('Before:')} {formatWeight(record.previous)} {t('kg')}{weight && record.oneRepMax !== null && ' · ' + t('Estimated 1RM {0} kg', record.oneRepMax)}</span>
        </span>
      </button>
    </div>
  );
}
