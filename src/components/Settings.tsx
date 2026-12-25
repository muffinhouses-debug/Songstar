/* Settings that can also be changed during a game, and the dialog that shows them there. */
import type { ComponentChildren } from 'preact';
import { openOrder } from '../input/order';
import { padSignal, pads } from '../input/pads';
import { addPlayer, canAddPlayer, removePlayer, setRevealMusic, setSetting, setSound, toSetup } from '../game/actions';
import { apple } from '../services/apple';
import { spotify } from '../services/spotify';
import { S } from '../store';
import { Button, Segmented } from './ui';

export const Label = ({ children }: { children: ComponentChildren }) => (
  <span class="mt-5 mb-2 block text-[17px] font-bold first:mt-0">{children}</span>
);
export const Note = ({ children }: { children: ComponentChildren }) => <p class="mt-2 text-sm opacity-85">{children}</p>;

const hasLocal = () => S.decks.some((d) => d.on && d.local);
const playsHere = () => hasLocal() || (S.play === 'game' && (spotify.status.connected || apple.status.connected));

const FX_NOTES = {
  normal: 'Die Songs laufen ganz normal.',
  rev: 'Jeder Song läuft komplett rückwärts. Das Vorbereiten dauert pro Song einen Moment.',
  up: 'Schneller und höher, wie Mickymaus.',
  down: 'Langsamer und tiefer, wie in Zeitlupe.',
  mix: 'Jede Karte bekommt zufällig rückwärts, hoch oder tief.',
};

export function SongSettings() {
  return (
    <>
      {playsHere() && (
        <>
          <Label>Song startet</Label>
          <Segmented options={[['0', 'Am Anfang'], ['30', 'Ab 0:30'], ['rand', 'Zufällige Stelle']]} value={S.startAt} onPick={(v) => setSetting('startAt', v)} />
        </>
      )}
      {hasLocal() && (
        <>
          <Label>Abspielmodus</Label>
          <Segmented options={[['normal', 'Normal'], ['rev', 'Rückwärts'], ['up', 'Hochgepitcht'], ['down', 'Tiefgepitcht'], ['mix', 'Zufällig gemischt']]} value={S.fx} onPick={(v) => setSetting('fx', v)} />
          <Note>{FX_NOTES[S.fx]} {S.fx !== 'normal' && 'Nach dem Aufdecken könnt ihr das Original anhören.'}</Note>
        </>
      )}
    </>
  );
}

export function RevealSettings() {
  return (
    <>
      {playsHere() && (
        <>
          <Label>Musik nach dem Aufdecken</Label>
          <Segmented options={[[1, 'Gleich laut'], [0.5, 'Etwas leiser'], [0.25, 'Leise'], [0.1, 'Sehr leise'], [0, 'Pause']]} value={S.revealMusic} onPick={setRevealMusic} />
          <Note>{S.revealMusic === 1 ? 'Die Musik läuft unverändert weiter.' : `Die Musik ${S.revealMusic ? 'wird leiser' : 'hält an'}, damit ihr reden könnt. Der nächste Song ist wieder normal laut.`}</Note>
        </>
      )}
      <Label>Aufdecken mit Übergang</Label>
      <Segmented options={[[1, 'Mit Sound'], [0, 'Ohne Sound']]} value={S.sfx ? 1 : 0} onPick={(v) => setSound(v === 1)} />
    </>
  );
}

const DIALOG_ID = 'settings';
export const settingsDialog = () => document.getElementById(DIALOG_ID) as HTMLDialogElement | null;
export const openSettings = () => settingsDialog()?.showModal();
export const settingsOpen = () => !!settingsDialog()?.open;

/** Adding and removing players without the mouse. */
function PlayerSettings() {
  return (
    <>
      <Label>Spieler</Label>
      <div class="flex flex-wrap gap-1.5">
        {canAddPlayer() && <Button variant="ghost" size="sm" onClick={() => addPlayer(false)}>+ Spieler</Button>}
        {S.roster.length > 2 && S.roster.map((r, i) => (
          <Button key={i} variant="ghost" size="sm" onClick={() => removePlayer(i)}>P{i + 1} {r.name.trim()} entfernen</Button>
        ))}
      </div>
    </>
  );
}

/** Lives outside the screens, so it stays open when the game moves on behind it. */
export function SettingsDialog() {
  padSignal.useSubscribe();
  const close = () => settingsDialog()?.close();
  /** Closes first, since the next screen or dialog takes over. */
  const leave = (then: () => void) => () => {
    close();
    then();
  };
  return (
    <dialog
      id={DIALOG_ID} aria-labelledby="settings-title"
      class="m-auto max-h-[calc(100dvh-24px)] w-[min(560px,calc(100vw-24px))] overflow-y-auto rounded-[22px] border-0 bg-(--bg) p-0 text-white backdrop:bg-black/60"
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <div class="p-[clamp(16px,3vw,28px)]">
        <h2 id="settings-title" class="mb-4 text-[28px]">Einstellungen</h2>
        {S.phase === 'select' && <PlayerSettings />}
        <RevealSettings />
        <SongSettings />
        {playsHere() && <Note>Startstelle{hasLocal() && ' und Abspielmodus'} {hasLocal() ? 'gelten' : 'gilt'} ab dem nächsten Song.</Note>}
        <Button class="mt-6 w-full" onClick={close}>Fertig</Button>
        <div class="mt-3 flex flex-wrap gap-2 *:flex-1">
          {pads.length > 0 && <Button variant="ghost" onClick={leave(openOrder)}>Controller anordnen</Button>}
          <Button variant="ghost" onClick={leave(toSetup)}>Zum Hauptmenü</Button>
        </div>
      </div>
    </dialog>
  );
}
