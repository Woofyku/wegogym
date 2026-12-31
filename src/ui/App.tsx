import { useEffect } from 'react';
import { CloudProvider } from './Cloud';
import { BottomNav, Toasts } from './components';
import { paintStatusBar } from './lib/settings';
import { useRoute } from './router';
import { useStore } from './store';
import { Body } from './screens/Body';
import { Meals } from './screens/Meals';
import { Month } from './screens/Month';
import { MonthStory } from './screens/MonthStory';
import { PickMuscles } from './screens/PickMuscles';
import { QuickStart } from './screens/QuickStart';
import { ExerciseDetail } from './screens/ExerciseDetail';
import { Exercises } from './screens/Exercises';
import { History, SessionDetail } from './screens/History';
import { Home } from './screens/Home';
import { FriendsSync } from './friends-sync';
import { FriendLink, FriendsScreen } from './screens/Friends';
import { HomeEdit } from './screens/HomeEdit';
import { OutfitEdit } from './screens/OutfitEdit';
import { PlaylistEditor, Playlists } from './screens/Playlists';
import { ImportScreen, Settings } from './screens/Settings';
import { ProfileEdit, ProfileScreen } from './screens/Profile';
import { RankScreen } from './screens/Rank';
import { Lyfta } from './screens/Lyfta';
import { Runs } from './screens/Runs';
import { Shared } from './screens/Shared';
import { Week } from './screens/Week';
import { Workout } from './screens/Workout';
import { Year } from './screens/Year';

const SCREENS = ['playlists', 'exercises', 'history', 'workout', 'month', 'week', 'home', 'outfit', 'year', 'runs', 'shared', 'body', 'meals', 'start', 'muscles', 'settings', 'import', 'rank', 'friends', 'friend', 'profile', 'lyfta'];

export function App() {
  const { path } = useRoute();
  const { language, theme, palette } = useStore().data.settings;
  const [a, b] = path;
  useEffect(paintStatusBar, [theme, palette]);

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
      screen = b ? (path[2] === 'edit' ? <Workout key={b} id={b} editing /> : <SessionDetail id={b} />) : <History />;
      if (path[2] === 'edit') nav = null;
      break;
    case 'workout':
      screen = b ? <Workout id={b} /> : <Home />;
      nav = null;
      break;
    case 'month':
      screen = b && path[2] === 'story' ? <MonthStory key={b} month={b} /> : <Month month={b} />;
      nav = path[2] === 'story' ? null : 'history';
      break;
    case 'week':
      screen = <Week start={b} />;
      nav = '';
      break;
    case 'year':
      screen = <Year year={b} />;
      nav = 'history';
      break;
    case 'lyfta':
      screen = <Lyfta />;
      nav = null;
      break;
    case 'runs':
      screen = <Runs />;
      nav = '';
      break;
    case 'shared':
      screen = <Shared />;
      nav = null;
      break;
    case 'home':
      screen = <HomeEdit />;
      nav = null;
      break;
    case 'outfit':
      screen = <OutfitEdit />;
      nav = null;
      break;
    case 'body':
      screen = <Body />;
      nav = '';
      break;
    case 'meals':
      screen = <Meals />;
      nav = '';
      break;
    case 'rank':
      screen = <RankScreen key={b} muscle={b} />;
      nav = '';
      break;
    case 'profile':
      screen = b === 'edit' ? <ProfileEdit /> : <ProfileScreen />;
      nav = b === 'edit' ? null : '';
      break;
    case 'friends':
      screen = <FriendsScreen />;
      nav = '';
      break;
    case 'friend':
      screen = <FriendLink payload={b ?? ''} />;
      nav = null;
      break;
    case 'muscles':
      screen = <PickMuscles />;
      nav = null;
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
    <div className="app" key={language}>
      <CloudProvider>
        <main>{screen}</main>
        {nav !== null && <BottomNav current={nav} />}
      </CloudProvider>
      <FriendsSync />
      <Toasts />
    </div>
  );
}
