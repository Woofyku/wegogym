import { t, tn } from '../../i18n';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { decodeCard, findPayload } from '../../data/friend-link';
import { friendsUrl, leaveFriends, newSecret } from '../../data/friends-server';
import { addFriendTo, leaderboard, myCard, receive, withFriend, type Board, type Card, type Friend } from '../../domain/friends';
import { RANK_GROUP_LABEL, RANK_GROUPS, stepOf } from '../../domain/rank';
import { compareSessions, weekStartOf } from '../../domain/stats';
import { Avatar, MyAvatar } from '../Avatar';
import { BackButton, ConfirmSheet, Sheet } from '../components';
import { NameSheet, SharedWorkout, ShareSheet, tonnes } from '../Friends';
import { Icon } from '../icons';
import { dayMonth, nowISO, todayISO, toISODate } from '../lib/time';
import { gradeName, RankBadge, useRank } from '../Rank';
import { go, href } from '../router';
import { useStore } from '../store';

const BOARDS: readonly Board[] = ['grade', 'week'];
const BOARD_LABEL = { grade: 'Grade', week: 'This week' } as const satisfies Record<Board, string>;

function useMyCard(): Card {
  const { data, history } = useStore();
  const rank = useRank();
  const today = todayISO();
  return useMemo(() => myCard({ profile: data.profile ?? { id: 'me', name: '', scale: null }, rank, history, exercises: data.exercises, today, now: nowISO() }), [data.profile, rank, history, data.exercises, today]);
}

/** Le classement entre amis. Chaque carte date du dernier lien reçu. */
export function FriendsScreen() {
  const { data, repo, reload, saveProfile, saveSettings, toast } = useStore();
  const me = useMyCard();
  const [by, setBy] = useState<Board>('grade');
  const [sheet, setSheet] = useState<'share' | 'paste' | 'leave' | null>(null);
  const [open, setOpen] = useState<Friend | null>(null);
  const [del, setDel] = useState<Friend | null>(null);
  const [pasted, setPasted] = useState('');
  const week = weekStartOf(todayISO());
  const board = leaderboard([me, ...data.friends], by, week);
  const paste = () => {
    const code = findPayload(pasted);
    if (!code) return toast(t('There is no friend link in this text.'), true);
    go('friend', code);
  };
  return (
    <div className="screen">
      <header className="top"><div className="topbar"><BackButton to={href()} /><a className="btn sm" href={href('rank')}><Icon name="trophy" size={18} /> {t('My grade')}</a></div><h1 className="page-title">{t('Friends')}</h1></header>
      <button type="button" className="btn primary big" onClick={() => setSheet('share')}><Icon name="users" size={20} /> {t('Invite a friend')}</button>
      <div className="tabs" role="tablist">{BOARDS.map((b) => <button key={b} type="button" role="tab" aria-selected={by === b} onClick={() => setBy(b)}>{t(BOARD_LABEL[b])}</button>)}</div>
      <ol className="card flush divided board" aria-label={t('Ranking')}>
        {board.map((c, i) => {
          const mine = c === me;
          const fresh = c.week.start === week;
          const row = (
            <>
              <span className="pos">{i + 1}</span>
              {mine ? <MyAvatar size={46} /> : <Avatar url={null} name={c.name} size={46} />}
              <span className="meta"><span className="name">{mine ? t('You|person') : c.name}</span><br /><span className="sub">{by === 'grade' ? (c.score === null ? t('No grade yet') : gradeName(stepOf(c.score))) : fresh ? tn(c.week.sessions, '{0} workout', '{0} workouts') : t('Seen on {0}', dayMonth(toISODate(new Date(c.at))))}</span></span>
              {by === 'week' ? <b>{fresh ? tonnes(c.week.volume) : '–'}</b> : c.score !== null && <RankBadge step={stepOf(c.score)} size={48} />}
              <Icon name="chevron" size={18} />
            </>
          );
          return <li key={c.id} className={mine ? 'me' : undefined}>{mine ? <a className="list-row" href={href('profile')}>{row}</a> : <button type="button" className="list-row" onClick={() => setOpen(c)}>{row}</button>}</li>;
        })}
      </ol>
      <button type="button" className="btn big ghost" onClick={() => { setPasted(''); setSheet('paste'); }}><Icon name="link" size={18} /> {t('Paste a link I received')}</button>
      {friendsUrl() && data.profile?.secret && <button type="button" className="btn big ghost" onClick={() => setSheet('leave')}>{t('Stop sharing')}</button>}
      {sheet === 'share' && <ShareSheet onClose={() => setSheet(null)} />}
      {sheet === 'paste' && (
        <Sheet title={t('Paste a link I received')} onClose={() => setSheet(null)}>
          <textarea className="input" value={pasted} aria-label={t('Link')} onChange={(e) => setPasted(e.target.value)} />
          <button type="button" className="btn primary big" onClick={paste}>{t('Open')}</button>
        </Sheet>
      )}
      {open && <FriendSheet friend={open} me={me} onClose={() => setOpen(null)} onRemove={() => { setDel(open); setOpen(null); }} />}
      {del && <ConfirmSheet title={t('Remove {0}?', del.name)} text={t('Your workouts together stay in your history.')} confirm={t('Remove this friend')} onClose={() => setDel(null)} onConfirm={async () => {
        // d'abord noté à retirer : le serveur ne le ramène pas
        if (del.key !== undefined) await saveSettings({ friendsDropped: [...data.settings.friendsDropped, del.key] });
        await repo.deleteFriend(del.id);
        await reload();
        setDel(null);
      }} />}
      {sheet === 'leave' && <ConfirmSheet title={t('Stop sharing?')} text={t('Your stats are erased from the friends server. Your friends keep what they already received.')} confirm={t('Stop sharing')} onClose={() => setSheet(null)} onConfirm={async () => {
        if (!(await leaveFriends(data.profile!.secret!))) return toast(t('The friends server does not answer. Try again later.'), true);
        await saveProfile({ secret: undefined });
        setSheet(null);
      }} />}
    </div>
  );
}

/** Un ami face à moi, muscle par muscle. */
function FriendSheet({ friend, me, onClose, onRemove }: { friend: Friend; me: Card; onClose: () => void; onRemove: () => void }) {
  const { history } = useStore();
  const both = withFriend(friend.id, history);
  const grade = (step: number | null | undefined): string => (step == null ? '–' : gradeName(step));
  const who = (c: Card, name: string, face: ReactNode) => {
    const step = c.score === null ? null : stepOf(c.score);
    return <span className="who"><RankBadge step={step} size={88} /><b>{face}<span>{name}</span></b><span className="muted small">{step === null ? t('No grade yet') : gradeName(step)}</span></span>;
  };
  return (
    <Sheet title={friend.name} onClose={onClose}>
      <div className="duel">
        {who(me, t('You|person'), <MyAvatar size={30} />)}
        <span className="muted small">{t('Seen on {0}', dayMonth(toISODate(new Date(friend.at))))}</span>
        {who(friend, friend.name, <Avatar url={null} name={friend.name} size={30} />)}
      </div>
      <div className="card flush divided">
        {RANK_GROUPS.map((g, i) => {
          const [a, b] = [me.steps[i] ?? -1, friend.steps[i] ?? -1];
          return <div key={g} className="versus-row"><span className={a >= 0 && a >= b ? 'ahead' : undefined}>{grade(me.steps[i])}</span><span className="muted small">{t(`${RANK_GROUP_LABEL[g]}|rank`)}</span><span className={b >= 0 && b >= a ? 'ahead' : undefined}>{grade(friend.steps[i])}</span></div>;
        })}
      </div>
      {both.sessions > 0 && <p className="nudge" style={{ margin: 0 }}><Icon name="users" size={18} />{[tn(both.sessions, '{0} workout together', '{0} workouts together'), both.volume > 0 ? tonnes(both.volume) : ''].filter(Boolean).join(' · ')}</p>}
      {friend.session && <SharedWorkout s={friend.session} />}
      <button type="button" className="btn big ghost danger-text" onClick={onRemove}>{t('Remove this friend')}</button>
    </Sheet>
  );
}

/** Arrivée par le lien d'un ami : on montre sa carte, rien n'est gardé sans un « oui ». */
export function FriendLink({ payload }: { payload: string }) {
  const { data, history, repo, reload, commitSession, saveProfile, saveSettings, toast } = useStore();
  const [naming, setNaming] = useState(false);
  const [card, setCard] = useState<Card | null | 'wait'>('wait');
  const [there, setThere] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    setCard('wait');
    void decodeCard(payload).then((c) => live && setCard(c));
    return () => {
      live = false;
    };
  }, [payload]);

  if (card === 'wait') return <div className="loading" role="status">WE GO GYM</div>;
  const mine = card !== null && card.id === data.profile?.id;
  if (!card || mine) {
    return (
      <div className="screen no-nav">
        <h1 className="page-title">{mine ? t('This is your own link') : t('This link cannot be read')}</h1>
        <p className="muted" style={{ margin: 0 }}>{mine ? t('Send it to a friend, or let them scan it.') : t('It may have been cut on the way. Ask your friend to send it again.')}</p>
        <a className="btn primary big" href={href('friends')}>{t('Friends')}</a>
      </div>
    );
  }
  const known = data.friends.find((f) => f.id === card.id);
  // la même séance dans mon historique, ce jour-là
  const same = card.session?.date ? history.filter((s) => s.date === card.session!.date).sort(compareSessions).at(-1) : undefined;
  const already = same?.partners?.some((p) => p.friendId === card.id || p.name.toLowerCase() === card.name.toLowerCase()) ?? false;
  const named = card.session?.with.some((n) => n.toLowerCase() === data.profile?.name.toLowerCase()) ?? false;
  const joined = there ?? (already || named);
  const live = friendsUrl() !== null && card.key !== undefined;
  const accept = async (named = false) => {
    if (live && !named && !data.profile?.name) return setNaming(true);
    setNaming(false);
    if (live) {
      if (!data.profile?.secret) await saveProfile({ secret: newSecret() });
      if (data.settings.friendsDropped.includes(card.key!)) await saveSettings({ friendsDropped: data.settings.friendsDropped.filter((k) => k !== card.key) });
    }
    const r = await repo.saveFriend(receive(known, card, nowISO()));
    if (!r.ok) return toast(r.error, true);
    if (same && joined) await commitSession(addFriendTo(same, card));
    await reload();
    toast(known ? t('{0} is up to date', card.name) : t('{0} is in your friends', card.name));
    go('friends');
  };
  return (
    <div className="screen no-nav">
      <header className="top"><div className="topbar"><BackButton to={href('friends')} /></div></header>
      <section className="rank-hero" aria-label={card.name}>
        <RankBadge step={card.score === null ? null : stepOf(card.score)} size={176} />
        <h1>{card.name}</h1>
        <span className="muted">{card.score === null ? t('No grade yet') : gradeName(stepOf(card.score))}</span>
      </section>
      {card.session && <SharedWorkout s={card.session} />}
      {same && <label className="card toggle"><span>{t('We trained together')}<br /><span className="muted small">{same.title}</span></span><input type="checkbox" checked={joined} onChange={(e) => setThere(e.target.checked)} /></label>}
      <button type="button" className="btn primary big" onClick={() => void accept()}>{known ? t('Update {0}', card.name) : t('Add to my friends')}</button>
      <a className="btn big ghost" href={href()}>{t('Not now')}</a>
      {naming && <NameSheet onClose={() => setNaming(false)} onDone={() => void accept(true)} />}
    </div>
  );
}
