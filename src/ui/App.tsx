import { useEffect } from 'react';
import { BottomNav, Toasts } from './components';
import { useRoute } from './router';
import { Body } from './screens/Body';
import { Month } from './screens/Month';
import { QuickStart } from './screens/QuickStart';
import { ExerciseDetail } from './screens/ExerciseDetail';
import { Exercises } from './screens/Exercises';
import { History, SessionDetail } from './screens/History';
import { Home } from './screens/Home';
import { PlaylistEditor, Playlists } from './screens/Playlists';
import { ImportScreen, Settings } from './screens/Settings';
import { Workout } from './screens/Workout';

export function App() {
  const { path } = useRoute();
  const [a, b] = path;
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [path.join('/')]);

  let screen;
  let nav: string | null = a ?? '';
  switch (a) {
    case undefined:
      screen = <Home />;
      break;
    case 'playlists':
      screen = b ? <PlaylistEditor id={b} /> : <Playlists />;
      break;
    case 'exercises':
      screen = b ? <ExerciseDetail id={b} /> : <Exercises />;
      break;
    case 'history':
      screen = b ? <SessionDetail id={b} /> : <History />;
      break;
    case 'workout':
      screen = b ? <Workout id={b} /> : <Home />;
      nav = null;
      break;
    case 'month':
      screen = <Month month={b} />;
      nav = 'history';
      break;
    case 'body':
      screen = <Body />;
      nav = '';
      break;
    case 'start':
      screen = <QuickStart />;
      nav = null;
      break;
    case 'settings':
      screen = <Settings />;
      nav = null;
      break;
    case 'import':
      screen = <ImportScreen />;
      nav = null;
      break;
    default:
      screen = <Home />;
      nav = '';
  }
  return (
    <div className="app">
      <main>{screen}</main>
      {nav !== null && <BottomNav current={nav} />}
      <Toasts />
    </div>
  );
}
