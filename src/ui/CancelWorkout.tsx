import { t, tn } from '../i18n';
import type { Session } from '../domain/types';
import { ConfirmSheet } from './components';
import { stopRest } from './lib/rest';
import { useStore } from './store';

/** Annuler la séance en cours : on dit ce qui sera perdu, puis elle disparaît pour de bon. */
export function CancelWorkout({ session, onClose, onDone }: { session: Session; onClose: () => void; onDone: () => void }) {
  const { dropSession, toast } = useStore();
  const sets = session.exercises.reduce((n, e) => n + e.sets.filter((s) => s.weight !== null || s.reps !== null).length, 0);
  return (
    <ConfirmSheet
      title={t('Cancel this workout?')}
      text={sets === 0 ? t('Nothing is logged in it.') : tn(sets, '{0} logged set will be deleted.', '{0} logged sets will be deleted.')}
      confirm={t('Cancel workout')}
      keep={t('Keep going')}
      onClose={onClose}
      onConfirm={() => {
        stopRest();
        onDone();
        void dropSession(session.id).then(() => toast(t('Workout cancelled')));
      }}
    />
  );
}
