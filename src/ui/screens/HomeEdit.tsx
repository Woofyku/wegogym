import { useRef } from 'react';
import { t } from '../../i18n';
import { HOME_BLOCK_LABEL, isDefaultLayout, moveBlock, readLayout, toggleBlock, type HomeBlock, type HomeLayout } from '../../domain/home-layout';
import { BackButton } from '../components';
import { Icon } from '../icons';
import { useReorder } from '../lib/reorder';
import { back, href } from '../router';
import { useStore } from '../store';

/** Accueil à la main : montrer, masquer, ranger. Appui long pour déplacer, ou les flèches. */
export function HomeEdit() {
  const { data, saveSettings, toast } = useStore();
  const layout = data.settings.home;
  // deux touchers rapides : le second part de ce que le premier vient de changer, même pas encore enregistré
  const latest = useRef(layout);
  const save = async (change: (l: HomeLayout) => HomeLayout) => {
    latest.current = change(latest.current);
    try {
      await saveSettings({ home: latest.current });
    } catch {
      latest.current = layout;
      toast('Could not save.', true);
    }
  };
  const step = (id: HomeBlock, by: number) => save((l) => moveBlock(l, id, Math.max(0, Math.min(l.order.length - 1, l.order.indexOf(id) + by))));
  const drag = useReorder(layout.order, (id, to) => save((l) => moveBlock(l, id as HomeBlock, to)));
  return (
    <div className="screen no-nav">
      <header className="top"><div className="topbar"><BackButton to={href()} /><h1>{t('My home screen')}</h1><span style={{ width: 44 }} /></div></header>
      <div className="card flush divided slots" ref={drag.list}>
        {layout.order.map((id, i) => {
          const name = t(HOME_BLOCK_LABEL[id]);
          const on = !layout.hidden.includes(id);
          return (
            <div key={id} {...drag.row(i)} className={`${drag.row(i).className} home-row${on ? '' : ' off'}`}>
              <button type="button" role="checkbox" aria-checked={on} className="tick" onClick={() => void save((l) => toggleBlock(l, id))}><i>{on && <Icon name="check" size={16} stroke={3} />}</i>{name}</button>
              <button type="button" className="icon-btn plain" aria-label={t('Move {0} up', name)} disabled={i === 0} data-no-drag onClick={() => void step(id, -1)}><Icon name="up" size={18} /></button>
              <button type="button" className="icon-btn plain" aria-label={t('Move {0} down', name)} disabled={i === layout.order.length - 1} data-no-drag onClick={() => void step(id, 1)}><Icon name="down" size={18} /></button>
            </div>
          );
        })}
      </div>
      <button type="button" className="btn primary big" onClick={() => back()}>{t('Done')}</button>
      {!isDefaultLayout(layout) && <button type="button" className="btn big ghost" onClick={() => void save(() => readLayout(null))}>{t('Back to the original order')}</button>}
    </div>
  );
}
