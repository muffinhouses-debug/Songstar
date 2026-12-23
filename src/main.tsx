import { render } from 'preact';
import { App } from './app';
import { startDancing } from './characters/dancer';
import './styles/app.css';

render(<App />, document.getElementById('app')!);
startDancing();
