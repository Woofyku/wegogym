import { t } from '../i18n';
import { useState } from 'react';
import { checkKey, looksLikeKey } from '../data/claude';
import { AI_MODELS, AI_MODEL_LABEL } from '../domain/meal-ai';
import { Icon } from './icons';
import { useStore } from './store';
import { AI_FAILURE } from './lib/ai-text';

/** Clé Claude de l'utilisateur : gardée sur ce téléphone, jamais dans une sauvegarde. */
export function AiSettings() {
  const { data, saveSettings, toast } = useStore();
  const ai = data.settings.ai;
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const key = text.trim();
    if (!looksLikeKey(key)) return toast(t('This does not look like a Claude key (it starts with sk-ant-).'), true);
    setBusy(true);
    const r = await checkKey(key, ai.model);
    setBusy(false);
    if (!r.ok) return toast([t(AI_FAILURE[r.why]), r.detail].filter(Boolean).join(' '), true);
    await saveSettings({ ai: { ...ai, key, on: true } });
    setText('');
    toast(t('Photo analysis is on'));
  };
  return (
    <section className="card stack" aria-label={t('Meal photo analysis')}>
      <span className="row"><Icon name="meal" /><b>{t('Meal photo analysis')}</b></span>
      <span className="small">{t('Meal photos are sent to Claude, with your own key.')}{!ai.key && <> <a className="link" href="https://platform.claude.com/" target="_blank" rel="noopener noreferrer">{t('Create a key')}</a></>}</span>
      {ai.key ? (
        <>
          <div className="chips" role="group" aria-label={t('Meal photo analysis')}>
            <button type="button" className={`chip tall ${ai.on ? 'outline' : 'on'}`} aria-pressed={!ai.on} onClick={() => void saveSettings({ ai: { ...ai, on: false } })}>{t('Off')}</button>
            {AI_MODELS.map((m) => <button key={m} type="button" className={`chip tall ${ai.on && ai.model === m ? 'on' : 'outline'}`} aria-pressed={ai.on && ai.model === m} onClick={() => void saveSettings({ ai: { ...ai, on: true, model: m } })}>{AI_MODEL_LABEL[m]}</button>)}
          </div>
          <div className="row between"><span className="muted small">{t('Key ending in {0}', ai.key.slice(-4))}</span><button type="button" className="btn sm danger" onClick={() => void saveSettings({ ai: { ...ai, key: null, on: false } })}>{t('Remove the key')}</button></div>
        </>
      ) : (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <div className="row">
            <input className="input" style={{ flex: 1, minWidth: 0 }} type="password" autoComplete="off" spellCheck={false} placeholder="sk-ant-…" aria-label={t('Claude key')} value={text} maxLength={320} onChange={(e) => setText(e.target.value)} />
            <button type="submit" className="btn" style={{ minHeight: 46 }} disabled={busy || !text.trim()}>{busy ? t('Checking…') : t('Turn on')}</button>
          </div>
        </form>
      )}
    </section>
  );
}
