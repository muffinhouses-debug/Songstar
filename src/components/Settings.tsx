/* Settings that can also be changed during a game, and the dialog that shows them there. */
import type { ComponentChildren } from 'preact';
import { openOrder } from '../input/order';
import { padSignal, pads } from '../input/pads';
import { addPlayer, canAddPlayer, removePlayer, setPlay, setRevealMusic, setSetting, setSound, toSetup } from '../game/actions';
import { apple } from '../services/apple';
import { spotify } from '../services/spotify';
import { S } from '../store';
import type { State } from '../types';
import { Button, Segmented } from './ui';

export const Label = ({ children }: { children: ComponentChildren }) => (
  <span class="mt-5 mb-2 block text-[17px] font-bold first:mt-0">{children}</span>
);
export const Note = ({ children }: { children: ComponentChildren }) => <p class="mt-2 text-sm opacity-85">{children}</p>;

const isRunning = () => S.phase !== 'setup' && S.phase !== 'lobby' && S.phase !== 'select';
/* a resumed game keeps its own songs, whatever is selected in the setup */
const hasLocal = () => (isRunning() ? S.pool.some((s) => s.f) : S.decks.some((d) => d.on && d.local));
const hasOther = () => (isRunning() ? S.pool.some((s) => !s.f) : S.decks.some((d) => d.on && !d.local));
const connected = () => spotify.status.connected || apple.status.connected;
const playsHere = () => hasLocal() || (S.play === 'game' && connected());

const FX_NOTES = {
  normal: 'Die Songs laufen ganz normal.',
  rev: 'Jeder Song läuft komplett rückwärts. Das Vorbereiten dauert pro Song einen Moment.',
  up: 'Schneller und höher, wie Mickymaus.',
  down: 'Langsamer und tiefer, wie in Zeitlupe.',
  mix: 'Jede Karte bekommt zufällig rückwärts, hoch oder tief.',
};

/** The rules of the timeline game. */
export function RuleSettings() {
  const full = (S.phase === 'play' || S.phase === 'reveal') && S.players.some((p) => p.cards.length >= S.target);
  return (
    <>
      <Label>Karten zum Sieg</Label>
      <Segmented options={[5, 7, 10].map((v) => [v, `${v} Karten`])} value={S.target} onPick={(v) => setSetting('target', v)} />
      {full && <Note>So viele Karten hat schon jemand: Das Spiel endet nach diesem Song.</Note>}
      <Label>Reihenfolge</Label>
      <Segmented options={[[0, 'Wie aufgestellt'], [1, 'Zufällig auslosen']]} value={S.drawOrder ? 1 : 0} onPick={(v) => setSetting('drawOrder', v === 1)} />
      <Note>{S.drawOrder ? 'Vor dem ersten Song wird ausgelost, wer wann dran ist.' : 'P1 fängt an, dann geht es der Reihe nach.'}{isRunning() && ' Das gilt ab der nächsten Runde.'}</Note>
      <Label>Chips</Label>
      <Segmented options={[0, 1, 2, 3].map((v) => [v, `${v} am Start`])} value={S.chips0} onPick={(v) => setSetting('chips0', v)} />
      {/* chips are handed out when a game starts */ isRunning() && <Note>Die Chips am Start gelten ab der nächsten Runde.</Note>}
      <Note>Chips gibt es für richtig genannte Titel und Interpreten. Einlösen: Song überspringen für 1 Chip oder Hitster! rufen für 1 Chip, wenn ihr glaubt, dass jemand falsch liegt.</Note>
    </>
  );
}

const playOptions = (inGame: boolean): [State['play'], string][] => {
  const external: [State['play'], string][] = [['qr', 'QR-Code fürs Handy'], ['pc', 'Direkt am PC']];
  return inGame ? [['game', 'Im Spiel'], ...external] : external;
};

/** Where songs without a file of their own are played. */
export function PlaybackSettings() {
  if (!hasOther()) return null;
  const inGame = connected();
  const app = S.src === 'youtube' ? 'YouTube' : 'Spotify';
  return (
    <>
      <Label>Abspielen über</Label>
      <Segmented options={[['spotify', 'Spotify'], ['youtube', 'YouTube']]} value={S.src} onPick={(v) => setSetting('src', v)} />
      <Label>Abspielen mit</Label>
      <Segmented options={playOptions(inGame)} value={!inGame && S.play === 'game' ? 'qr' : S.play} onPick={setPlay} />
      <Note>{S.play === 'game' && inGame ? 'Die Songs laufen verdeckt direkt hier im Spiel. Wo das nicht geht, erscheint ein QR-Code.' : S.play !== 'pc' ? `Die Karte zeigt einen QR-Code. Mit dem Handy scannen, der Song öffnet sich in ${app}.` : `Ein Klick öffnet den Song in ${app}. Am besten klickt jemand anderes, denn ${app} zeigt den Titel an.`}</Note>
    </>
  );
}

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
        {S.mode === 'timeline' && <RuleSettings />}
        <PlaybackSettings />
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
