/* Offers the last unfinished game in the setup, for instance after the page was reloaded. */
import { useEffect, useState } from 'preact/hooks';
import { FILES } from '../audio/player';
import { resumeGame } from '../game/actions';
import { clearGame, loadGame, songsLeft } from '../game/saved';
import { boot } from '../live/boot';
import { spotify } from '../services/spotify';
import { andList } from '../lib/util';
import { S } from '../store';
import { Note } from './Settings';
import { Button, Panel, PlayIcon } from './ui';

/* a service that does not answer must not hold up the game for longer */
const CONNECT_MS = 10_000;

const connecting = () => !boot.done || (spotify.status.connected && !spotify.status.ready && !spotify.status.error);

export function ResumeGame() {
  const [saved, setSaved] = useState(loadGame);
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setWaited(true), CONNECT_MS);
    return () => clearTimeout(t);
  }, []);
  if (!saved) return null;

  const { state } = saved;
  const { total, missing, streamed } = songsLeft(saved, FILES);
  const waiting = streamed && S.play === 'game' && !waited && connecting();
  const standing = state.mode === 'draw'
    ? `Karte ${state.drawn} von ${saved.pool.length}`
    : `${andList(state.players.map((p) => `${p.name} (${p.cards.length})`))}, gespielt wird bis ${state.target} Karten. ${state.players[state.cur].name} ist dran.`;
  return (
    <Panel class="mb-5">
      <h2 class="mb-1.5 text-2xl">Letztes Spiel</h2>
      <p class="m-0 wrap-anywhere">{standing}</p>
      {missing > 0 && (
        <Note>
          {missing === total
            ? 'Wähl unten zuerst dieselben Musikdateien noch einmal aus. Der Browser vergisst sie beim Neuladen.'
            : `${missing} von ${total} übrigen Songs fehlen noch. Wähl ihre Dateien unten aus, oder überspringt sie im Spiel.`}
        </Note>
      )}
      <div class="mt-3.5 flex flex-wrap gap-2.5">
        <Button disabled={waiting || (missing > 0 && missing === total)} onClick={() => resumeGame(saved)}>
          <PlayIcon />{waiting ? 'Musikdienst verbindet sich …' : 'Spiel fortsetzen'}
        </Button>
        <Button variant="ghost" onClick={() => {
          clearGame();
          setSaved(null);
        }}>Verwerfen</Button>
      </div>
    </Panel>
  );
}
