import { render } from 'preact';
import { App } from './app';
import { startDancing } from './characters/dancer';
import { initControllers, startControllers } from './input/controller';
import { mergeFixes, withFix } from './lib/storage';
import { ControllerTest } from './screens/ControllerTest';
import { apple } from './services/apple';
import { loadConfig } from './services/config';
import { loadHistory } from './services/history';
import { spotify } from './services/spotify';
import { syncYears } from './services/years';
import { S, emit } from './store';
import './styles/app.css';

const root = document.getElementById('app')!;

async function connectServices() {
  void loadHistory();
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
  /* continue a check that a reload interrupted */
  void syncYears();
  const config = await loadConfig();
  void apple.init(config.apple);
  await spotify.init(config.spotifyClientId);
}

if (['/controller', '/joycon'].includes(location.pathname)) {
  render(<ControllerTest />, root);
  initControllers();
} else {
  render(<App />, root);
  startDancing();
  startControllers();
  void connectServices();
}
