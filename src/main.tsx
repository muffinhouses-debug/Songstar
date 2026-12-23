import { render } from 'preact';
import { App } from './app';
import { startDancing } from './characters/dancer';
import { startControllers } from './input/controller';
import { initControllers } from './input/joycon';
import { mergeFixes, withFix } from './lib/storage';
import { JoyconTest } from './screens/JoyconTest';
import { apple } from './services/apple';
import { loadConfig } from './services/config';
import { spotify } from './services/spotify';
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
  void apple.init(config.apple);
  await spotify.init(config.spotifyClientId);
}

if (location.pathname === '/joycon') {
  render(<JoyconTest />, root);
  void initControllers();
} else {
  render(<App />, root);
  startDancing();
  startControllers();
  void connectServices();
}
