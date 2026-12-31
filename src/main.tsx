import { render } from 'preact';
import { App, startKeys } from './app';
import { startPlayer } from './audio/player';
import { startDancing } from './characters/dancer';
import { startGame } from './game/actions';
import { initControllers, startControllers } from './input/controller';
import { mergeFixes, withFix } from './lib/storage';
import { isCalm, watchInput } from './live/calm';
import { boot } from './live/boot';
import { launch, watchForUpdates } from './live/update';
import { ControllerTest } from './screens/ControllerTest';
import { Remote } from './screens/Remote';
import { startRoom } from './remote/host';
import { apple } from './services/apple';
import { loadConfig } from './services/config';
import { loadHistory } from './services/history';
import { spotify } from './services/spotify';
import { syncYears } from './services/years';
import { S, emit } from './store';
import './styles/app.css';

const root = document.getElementById('app')!;

async function connectServices() {
  /* corrections made on other devices */
  try {
    const res = await fetch('/api/fixes');
    if (res.ok) {
      mergeFixes(await res.json());
      S.decks.forEach((d) => (d.songs = withFix(d.songs)));
      emit();
    }
  } catch {
    /* no backend */
  }
  const config = await loadConfig();
  await Promise.allSettled([apple.init(config.apple), spotify.init(config.spotifyClientId)]);
}

launch((signal) => {
  /* every version draws into an element of its own, as each brings its own copy of Preact */
  const mount = document.createElement('div');
  signal.addEventListener('abort', () => {
    render(null, mount);
    mount.remove();
  });
  const scroll = window.scrollY;
  root.append(mount);

  const join = /^\/r\/([A-Za-z0-9]{4,8})\/?$/.exec(location.pathname);
  if (join) {
    /* a phone playing along: no game, music or controllers of its own */
    render(<Remote code={join[1].toUpperCase()} />, mount);
    /* the placeholder figures are drawn frame by frame */
    startDancing(signal);
    boot.done = true;
    return;
  }
  if (['/controller', '/joycon'].includes(location.pathname)) {
    render(<ControllerTest />, mount);
    initControllers(signal);
    boot.done = true;
  } else {
    startGame(signal);
    render(<App />, mount);
    startKeys(signal);
    startPlayer(signal);
    startDancing(signal);
    startControllers(signal);
    startRoom(signal);
    void loadHistory(signal);
    apple.start(signal);
    spotify.start(signal);
    if (!boot.begun) {
      boot.begun = true;
      void connectServices().finally(() => {
        boot.done = true;
        emit();
      });
    }
    /* goes on with a check that a reload or an update interrupted */
    void syncYears();
  }
  window.scrollTo({ top: scroll });
  watchInput(signal);
  watchForUpdates(signal, () => boot.done && isCalm());
});
