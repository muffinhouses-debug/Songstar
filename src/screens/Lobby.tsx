/* Game settings, reached with "Spielen" in the main menu: which playlists, how many play, the rules, then "Start!".
   Everything is a button, so the first controller moves through it like a menu. */
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { importAudio } from '../audio/import';
import { CHARS } from '../characters/chars';
import { HudButtons } from '../components/GameStage';
import { LinkField, Status } from '../components/Services';
import { PlayIcon, UploadIcon } from '../components/ui';
import { canAddPlayer, setPlayerCount, setSetting, startFromLobby, toggleDeck, toSetup } from '../game/actions';
import { songPool, songsNeeded } from '../game/rules';
import { saveOwn } from '../lib/storage';
import { apple, parseLink } from '../services/apple';
import type { Playlist } from '../services/library';
import { playlistId, spotify } from '../services/spotify';
import { yearStatus } from '../services/years';
import { emit, S } from '../store';
import type { Deck, DeckSource } from '../types';

const TABS: [DeckSource, string][] = [['spotify', 'Spotify'], ['apple', 'Apple Musik'], ['files', 'Eigene Dateien']];

export const deckFrom = (d: Deck): DeckSource => (d.local ? 'files' : d.from ?? 'spotify');

/** Loading a playlist selects only it everywhere else; here it joins the ones already chosen. */
async function addPlaylist(load: () => Promise<unknown>) {
  const before = S.decks.filter((d) => d.on);
  await load();
  before.forEach((d) => (d.on = true));
  saveOwn(S.decks);
  emit();
}

const CHECK = 'M5 12.5l4.5 4.5L19 7.5';

function Row({ title, sub, on, action, onClick }: { title: string; sub: string; on?: boolean; action?: string; onClick: () => void }) {
  return (
    <button
      class={`flex min-h-14 w-full items-center gap-3 rounded-2xl border-0 px-3.5 py-2 text-left not-wide:min-h-11 not-wide:gap-2 not-wide:px-2.5 ${on ? 'bg-white text-dark' : 'bg-white/10 text-white hover:bg-white/18'}`}
      aria-pressed={action ? undefined : !!on}
      onClick={onClick}
    >
      <span class={`grid size-7 flex-none place-items-center rounded-lg not-wide:size-5 ${on ? 'bg-lime' : 'shadow-[inset_0_0_0_2px_rgba(255,255,255,.55)]'}`} aria-hidden="true">
        {on && <svg viewBox="0 0 24 24" class="size-5 not-wide:size-4"><path d={CHECK} fill="none" stroke="#10121a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /></svg>}
      </span>
      <span class="grid min-w-0 flex-1 leading-tight">
        <b class="truncate not-wide:text-sm">{title}</b>
        <small class="truncate text-[13px] opacity-75 not-wide:text-[11px]">{sub}</small>
      </span>
      {action && <span class="flex-none rounded-full bg-lime px-3 py-1 text-sm font-bold text-dark not-wide:text-xs">{action}</span>}
    </button>
  );
}

const DeckRow = ({ d }: { d: Deck }) => (
  <Row title={d.name} sub={`${d.songs.length} Songs · ${d.sub}`} on={d.on} onClick={() => toggleDeck(d, !d.on)} />
);

const Hint = ({ children }: { children: ComponentChildren }) => <p class="m-0 px-1 text-sm opacity-85 not-wide:text-xs">{children}</p>;

/** A streaming service: its decks, the account's other playlists to load, and a field for links. */
function Service({ from, name, status, onLogin, load, link }: {
  from: 'spotify' | 'apple';
  name: string;
  status: { available: boolean; connected: boolean; busy: boolean; error: string; playlists: Playlist[] };
  onLogin: () => void;
  load: (p: Playlist) => Promise<unknown>;
  link: (v: string) => boolean;
}) {
  const decks = S.decks.filter((d) => deckFrom(d) === from);
  const loaded = (p: Playlist) => decks.some((d) => d.own && d.name === p.name);
  const more = status.connected ? status.playlists.filter((p) => !loaded(p)) : [];
  return (
    <>
      {!status.available ? (
        <Hint>{name} ist auf dem Server noch nicht eingerichtet.{from === 'spotify' && ' Die Listen unten laufen über QR-Code oder Link.'}</Hint>
      ) : !status.connected && (
        <Row title={`Bei ${name} anmelden`} sub="Dann erscheinen hier deine Playlists" action="Anmelden" onClick={onLogin} />
      )}
      {decks.map((d, i) => <DeckRow key={d.name + i} d={d} />)}
      {more.map((p) => (
        <Row key={p.id} title={p.name} sub={(p.count != null ? `${p.count} Songs · ` : '') + 'noch nicht geladen'} action="Laden" onClick={() => void addPlaylist(() => load(p))} />
      ))}
      <Status busy={status.busy} error={status.error} />
      {status.connected && <div class="mt-1"><LinkField label={`${name}-Playlist-Link einfügen`} onLink={link} /></div>}
    </>
  );
}

const FILE_BUTTON = 'relative flex min-h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-lime bg-lime/10 px-3 font-bold hover:bg-lime/20 focus-within:bg-lime/20 not-wide:min-h-10 not-wide:text-sm';
const pickFiles = (e: Event) => {
  const input = e.currentTarget as HTMLInputElement;
  const files = [...(input.files || [])];
  input.value = '';
  if (files.length) void importAudio(files);
};

function Files() {
  const decks = S.decks.filter((d) => deckFrom(d) === 'files');
  return (
    <>
      {decks.map((d, i) => <DeckRow key={d.name + i} d={d} />)}
      {!decks.length && <Hint>Deine Musikdateien laufen verdeckt direkt hier im Spiel. Sie bleiben auf deinem Gerät.</Hint>}
      <div class="flex gap-2">
        <label class={FILE_BUTTON}><UploadIcon />Songs auswählen<input class="absolute size-px opacity-0" type="file" accept="audio/*,.mp3,.m4a,.flac,.ogg,.opus,.wav,.aac" multiple onChange={pickFiles} /></label>
        <label class={FILE_BUTTON}><UploadIcon />Ordner wählen<input class="absolute size-px opacity-0" type="file" {...{ webkitdirectory: true }} multiple onChange={pickFiles} /></label>
      </div>
    </>
  );
}

function Playlists() {
  const firstOn = S.decks.find((d) => d.on);
  const [tab, setTab] = useState<DeckSource>(firstOn ? deckFrom(firstOn) : 'spotify');
  const chosen = (t: DeckSource) => S.decks.filter((d) => d.on && deckFrom(d) === t).length;
  return (
    <div class="flex min-h-0 flex-col">
      <div class="flex flex-none gap-1 border-b-2 border-white/15" role="tablist" aria-label="Woher die Playlists kommen">
        {TABS.map(([t, label]) => (
          <button
            key={t} role="tab" aria-selected={tab === t}
            class={`-mb-0.5 flex items-center gap-2 border-0 border-b-3 bg-transparent px-4 pt-1 pb-2.5 text-lg font-bold not-wide:px-2 not-wide:pb-1.5 not-wide:text-sm ${tab === t ? 'border-lime text-white' : 'border-transparent text-white/65 hover:text-white'}`}
            onClick={() => setTab(t)}
          >
            {label}
            {chosen(t) > 0 && <span class="grid h-5 min-w-5 place-items-center rounded-full bg-lime px-1 text-xs text-dark" aria-label={`${chosen(t)} gewählt`}>{chosen(t)}</span>}
          </button>
        ))}
      </div>
      <div class="mt-3 grid min-h-0 flex-1 content-start gap-2 overflow-y-auto overscroll-contain rounded-2xl bg-black/20 p-3 not-wide:mt-2 not-wide:gap-1.5 not-wide:p-2" role="tabpanel">
        {tab === 'spotify' && (
          <Service from="spotify" name="Spotify" status={spotify.status} onLogin={spotify.login}
            load={(p) => spotify.loadPlaylist(p.id, p.name)}
            link={(v) => {
              const id = playlistId(v);
              if (id) void addPlaylist(() => spotify.loadPlaylist(id));
              return !!id;
            }}
          />
        )}
        {tab === 'apple' && (
          <Service from="apple" name="Apple Music" status={apple.status} onLogin={apple.connect}
            load={(p) => apple.loadPlaylist(p.id, p.name)}
            link={(v) => {
              const l = parseLink(v);
              if (l) void addPlaylist(() => apple.loadLink(l));
              return !!l;
            }}
          />
        )}
        {tab === 'files' && <Files />}
      </div>
    </div>
  );
}

/** A number with minus and plus, sized like the input fields of the wireframe. */
function Stepper({ label, value, min, max, unit, onChange }: { label: string; value: number; min: number; max: number; unit: [string, string]; onChange: (v: number) => void }) {
  const step = 'grid size-11 flex-none place-items-center rounded-xl border-0 bg-white/16 font-display text-2xl text-white hover:bg-white/26 disabled:opacity-35 not-wide:size-8 not-wide:text-lg';
  return (
    <div class="grid gap-1.5 not-wide:gap-0.5 compact:grid-cols-[52px_minmax(0,1fr)] compact:items-center compact:gap-1.5">
      <span class="text-[15px] font-bold leading-tight not-wide:text-xs compact:text-[11px]">{label}</span>
      <div class="flex items-center gap-2 not-wide:gap-1" role="group" aria-label={label}>
        <button class={step} disabled={value <= min} aria-label={`${label}: weniger`} onClick={() => onChange(value - 1)}>−</button>
        <output class="flex-1 rounded-xl bg-white py-1.5 text-center leading-tight text-dark not-wide:py-0.5" aria-live="polite">
          <b class="block font-display text-2xl not-wide:text-base">{value}</b>
          <small class="text-xs not-wide:hidden">{value === 1 ? unit[0] : unit[1]}</small>
        </output>
        <button class={step} disabled={value >= max} aria-label={`${label}: mehr`} onClick={() => onChange(value + 1)}>+</button>
      </div>
    </div>
  );
}

function Rules() {
  const chaos = S.fx === 'mix';
  const pool = songPool(S).length;
  const need = songsNeeded(S);
  const files = S.decks.some((d) => d.on && d.local);
  const timeline = S.mode === 'timeline';
  const notes: string[] = [];
  if (pool < need) notes.push(pool ? `Für ${timeline ? S.roster.length + ' Personen' : 'das Spiel'} braucht ihr mindestens ${need} Songs mit Jahr.` : 'Wähl links eine Playlist aus.');
  if (yearStatus.open) notes.push(`Die Jahre von ${yearStatus.open} Songs werden noch geprüft.`);
  if (chaos && !files) notes.push('Chaos wirkt nur bei eigenen Dateien, Spotify und Apple Music laufen normal.');
  return (
    <aside class="flex min-h-0 flex-col gap-4 not-wide:gap-2 compact:gap-1.5 tall:grid tall:grid-cols-3 tall:items-end tall:gap-x-2">
      {timeline ? (
        <>
          <Stepper label="Spieler Anzahl" value={S.roster.length} min={2} max={canAddPlayer() ? 6 : S.roster.length} unit={['Person', 'Personen']} onChange={setPlayerCount} />
          <Stepper label="Karten zum Sieg" value={S.target} min={3} max={20} unit={['Karte', 'Karten']} onChange={(v) => setSetting('target', v)} />
          <Stepper label="Start Chips" value={S.chips0} min={0} max={5} unit={['Chip', 'Chips']} onChange={(v) => setSetting('chips0', v)} />
        </>
      ) : (
        <Hint>Spielart „Nur Karten ziehen“: Ihr zählt die Punkte selbst. Umstellen könnt ihr das im Hauptmenü.</Hint>
      )}
      <div class="flex-1 tall:hidden" />
      <button
        class={`chaos col-span-3 grid min-h-14 rounded-2xl border-0 px-4 py-2 text-center font-display text-xl not-wide:min-h-10 not-wide:text-base ${chaos ? 'is-on text-white' : 'bg-white/12 text-white/85 hover:bg-white/20'}`}
        aria-pressed={chaos}
        onClick={() => setSetting('fx', chaos ? 'normal' : 'mix')}
      >
        Chaos Modus!
        <small class="font-sans text-xs font-bold not-wide:text-[10px] compact:hidden">{chaos ? 'An: zufällig rückwärts, hoch oder tief' : 'Aus: alle Songs laufen normal'}</small>
      </button>
      <button
        data-first
        class="col-span-3 flex min-h-16 items-center justify-center gap-2.5 rounded-2xl border-0 bg-white font-display text-2xl text-dark shadow-[0_5px_0_rgba(0,0,0,.3)] active:translate-y-0.5 active:shadow-none disabled:opacity-45 not-wide:min-h-11 not-wide:text-lg [&_svg]:size-6"
        disabled={pool < need}
        onClick={() => startFromLobby()}
      >
        <PlayIcon />Start!
      </button>
      <p class="col-span-3 m-0 -mt-1 text-center text-sm leading-snug opacity-85 not-wide:text-[11px]" role="status">
        {notes.length ? notes.join(' ') : `${pool} Songs im Stapel`}
      </p>
    </aside>
  );
}

export function Lobby() {
  return (
    <>
      {/* the background picture or GIF goes here */}
      <div class="lobby-bg absolute inset-0" aria-hidden="true" />
      <header class="relative flex flex-none items-center justify-between gap-3">
        <div class="flex min-w-0 items-center gap-3 not-wide:gap-2">
          <button class="min-h-11 whitespace-nowrap rounded-full border-0 bg-transparent px-4 font-bold text-white shadow-[inset_0_0_0_2px_rgba(255,255,255,.6)] hover:bg-white/10 not-wide:min-h-9 not-wide:px-3 not-wide:text-sm" onClick={toSetup}>‹ Zurück</button>
          <h1 class="truncate text-[32px] not-wide:text-xl tall:text-lg" aria-label="Spieleinstellungen"><span class="tall:hidden">Spieleinstellungen</span><span class="hidden tall:inline" aria-hidden="true">Einstellungen</span></h1>
        </div>
        <HudButtons />
      </header>
      <section class="relative mx-auto grid min-h-0 w-full max-w-[1200px] flex-1 grid-cols-[minmax(0,1fr)_300px] gap-8 rounded-[26px] bg-dark/45 p-7 compact:grid-cols-[minmax(0,1fr)_200px] compact:gap-3 compact:rounded-2xl compact:p-2.5 tall:grid-cols-1 tall:grid-rows-[minmax(0,1fr)_auto] tall:gap-3 tall:rounded-2xl tall:p-2.5">
        <Playlists />
        <Rules />
      </section>
    </>
  );
}
