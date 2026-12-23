import { importAudio } from '../audio/import';
import { Avatar } from '../characters/Figure';
import { CHARS, charName, IMAGE_KINDS, workshopImages } from '../characters/chars';
import { Button, Details, Panel, PlayIcon, Segmented, UploadIcon } from '../components/ui';
import { importCSVFiles, newGame, openSelect, removeDeck, setSound, update } from '../game/actions';
import { buildPool } from '../game/rules';
import { Services } from '../components/Services';
import { Controllers } from '../components/Controllers';
import { spotify } from '../services/spotify';
import { apple } from '../services/apple';
import { checkYears, yearStatus } from '../services/years';
import { saveFix } from '../lib/storage';
import { chipTxt } from '../lib/util';
import { emit, S } from '../store';
import type { Song, State } from '../types';
import { useEffect, useRef } from 'preact/hooks';

const Label = ({ children }: { children: preact.ComponentChildren }) => (
  <span class="mt-5 mb-2 block text-[17px] font-bold first:mt-0">{children}</span>
);
const Note = ({ children }: { children: preact.ComponentChildren }) => <p class="mt-2 text-sm opacity-85">{children}</p>;

const FILE_BOX =
  'relative flex cursor-pointer items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed p-2.5 text-center font-bold hover:bg-white/10 focus-within:bg-white/10';
const MAIN_FILE = `${FILE_BOX} min-h-[84px] border-lime bg-lime/10`;
const HIDDEN_INPUT = 'absolute size-px opacity-0';

/** Runs the handler with the chosen files and clears the input, so the same files can be picked again. */
const onFiles = (handle: (files: File[]) => void) => (e: Event) => {
  const input = e.currentTarget as HTMLInputElement;
  const files = [...(input.files || [])];
  input.value = '';
  if (files.length) handle(files);
};

const set = <K extends keyof State>(key: K) => (value: State[K]) => update(() => (S[key] = value));

/* uncontrolled while typing; takes over years found in the background otherwise */
function YearInput({ song: s }: { song: Song }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el && document.activeElement !== el) el.value = String(s.y ?? '');
  });
  return (
    <input
      ref={ref} type="number" inputmode="numeric" min="1900" max="2030" aria-label={`Jahr ${s.t}`}
      class={`h-10 w-[78px] rounded-[10px] border-2 bg-white px-2 text-base text-dark ${s.y ? 'border-transparent' : 'border-pink'}`}
      onInput={(e) => {
        const v = parseInt(e.currentTarget.value, 10);
        s.y = v >= 1900 && v <= 2030 ? v : null;
        s.check = false;
        saveFix(s);
        emit();
      }}
    />
  );
}

function Songs() {
  const rows = S.decks.flatMap((d, di) => (d.on ? d.songs.map((s, si) => ({ s, key: di + ':' + si })) : []));
  const unsure = rows.filter((r) => r.s.check).length;
  const cell = 'border-b border-white/10 px-2.5 py-1.5 text-left align-middle';
  const head = `${cell} sticky top-0 bg-(--bg) text-[13px]`;
  return (
    <Details k="songs" summary={`Songliste prüfen und Jahre korrigieren (${rows.length})`}>
      <Note>Falls ein Jahr nicht passt, trag hier das richtige ein. Die Korrektur wird gespeichert und gilt auf allen Geräten.</Note>
      <div class="mb-2 flex flex-wrap items-center gap-2.5">
        <Button variant="ghost" size="sm" disabled={yearStatus.open > 0 || !rows.length} onClick={() => checkYears(S.decks.filter((d) => d.on).flatMap((d) => d.songs))}>
          Jahre mit MusicBrainz prüfen
        </Button>
        <span class="text-sm opacity-85" role="status">
          {yearStatus.open > 0 ? `Noch ${yearStatus.open} Songs …` : yearStatus.error ? 'Die Prüfung ging nicht. Versuch es später noch einmal.' : unsure > 0 ? `${unsure} unsicher, markiert mit „?“` : ''}
        </span>
      </div>
      <div class="max-h-[360px] overflow-auto rounded-[14px] bg-black/14">
        <table class="w-full border-collapse text-sm">
          <thead><tr><th class={head}>Jahr</th><th class={head}>Song</th><th class={head}>Abspielen</th></tr></thead>
          <tbody>
            {rows.map(({ s, key }) => (
              <tr key={key + s.t}>
                <td class={cell}>
                  <YearInput song={s} />
                </td>
                <td class={cell}><b>{s.t}</b><br />{s.a}{s.check && <span class="ml-1.5 font-bold text-orange" title="Jahr nicht bestätigt">?{s.y0 && s.y0 !== s.y ? ` Dienst: ${s.y0}` : ''}</span>}</td>
                <td class={cell}>{s.f ? 'Datei' : s.am ? 'Apple Music' : s.sp ? 'Spotify' : s.u ? 'Spotify-Link' : 'Suche'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Details>
  );
}

function SongSources() {
  return (
    <Panel>
      <Label>Deine Musikdateien</Label>
      <div class="grid grid-cols-2 gap-2 max-[440px]:grid-cols-1">
        <label class={MAIN_FILE}>
          <UploadIcon /><span>Songs auswählen</span>
          <input class={HIDDEN_INPUT} type="file" id="aud" accept="audio/*,.mp3,.m4a,.flac,.ogg,.opus,.wav,.aac" multiple onChange={onFiles(importAudio)} />
        </label>
        <label class={MAIN_FILE}>
          <UploadIcon /><span>Ganzen Ordner wählen</span>
          <input class={HIDDEN_INPUT} type="file" id="audir" {...{ webkitdirectory: true }} multiple onChange={onFiles(importAudio)} />
        </label>
      </div>
      <Note>MP3, M4A, FLAC, OGG, OPUS oder WAV. Titel, Interpret und Jahr liest das Spiel aus den Infos in der Datei, sonst aus dem Dateinamen, etwa „Interpret - Titel (1999).mp3“. Die Dateien bleiben auf deinem Gerät. Nach dem Neuladen der Seite musst du sie neu auswählen.</Note>
      {S.msg && <p class="mt-3 rounded-[14px] bg-white px-3.5 py-2.5 font-semibold text-dark" role="status">{S.msg}</p>}
      <Services />
      <Label>Kartenstapel</Label>
      <div class="grid gap-2">
        {S.decks.map((d, i) => (
          <div key={d.name + i} class="flex items-center gap-3 rounded-[14px] bg-white/10 py-1.5 pr-1.5 pl-3.5">
            <label class="flex min-h-11 flex-1 cursor-pointer items-center gap-3">
              <input class="size-[22px] flex-none accent-lime" type="checkbox" checked={d.on} onChange={(e) => {
                const on = e.currentTarget.checked;
                update(() => (d.on = on));
              }} />
              <span><b class="block leading-[1.2]">{d.name}</b><small class="text-[13px] opacity-80">{d.songs.length} Songs · {d.sub}</small></span>
            </label>
            {d.own && <RemoveButton label="Playlist entfernen" onClick={() => removeDeck(i)} />}
          </div>
        ))}
      </div>
      <Details k="csv" summary="Ohne Dateien: Spotify-Playlist als CSV">
        <label class={`${FILE_BOX} min-h-16 border-white/60`}>
          <UploadIcon /><span>CSV-Datei auswählen</span>
          <input class={HIDDEN_INPUT} type="file" id="csv" accept=".csv,.tsv,.txt,text/csv" multiple onChange={onFiles(importCSVFiles)} />
        </label>
        <Note>Am besten mit <a href="https://exportify.app/" target="_blank" rel="noopener">exportify.app</a> erstellt. Mit Spotify-Anmeldung und direktem Track-Link laufen diese Songs im Spiel, sonst öffnen sie sich in Spotify oder YouTube.</Note>
      </Details>
      <Songs />
    </Panel>
  );
}

const RemoveButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button class="size-11 flex-none rounded-xl border-0 bg-white/18 text-[22px] text-white" aria-label={label} onClick={onClick}>×</button>
);

function addPlayer() {
  const used = new Set(S.roster.map((r) => r.char));
  const free = CHARS.find((c) => !used.has(c.id));
  update(() => S.roster.push({ name: '', char: free ? free.id : CHARS[0].id }));
  const id = 'p' + (S.roster.length - 1);
  requestAnimationFrame(() => document.getElementById(id)?.focus());
}

function Workshop() {
  return (
    <Details k="werk" summary="Charakter-Werkstatt: eigene Bilder testen">
      <Note>Lade pro Charakter deine Bilder und sieh sofort, wie sie im Spiel wirken. Am besten quadratische PNGs oder GIFs mit transparentem Hintergrund, die Figur unten mittig, etwa 512 × 512 Pixel. Die Bilder bleiben nur bis zum Neuladen der Seite.</Note>
      <div class="mt-2.5 grid gap-2.5">
        {CHARS.map((c) => (
          <div key={c.id} class="flex items-center gap-3 rounded-2xl bg-white/10 p-2">
            <Avatar id={c.id} cls="lg" />
            <div class="grid flex-1 gap-1.5">
              <input class="h-10 w-full max-w-60 rounded-[10px] border-0 bg-white px-2.5 text-base text-dark" value={charName(c.id)} maxLength={18} aria-label={`Name von ${charName(c.id)}`} onInput={(e) => {
                S.charNames[c.id] = e.currentTarget.value.trim();
                emit();
              }} />
              <div class="flex flex-wrap gap-1.5">
                {IMAGE_KINDS.map(([kind, label]) => {
                  const isSet = !!workshopImages[c.id]?.[kind];
                  return (
                    <label key={kind} class={`relative inline-flex min-h-9 cursor-pointer items-center rounded-full px-3 text-[13px] font-bold focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-lime ${isSet ? "bg-lime text-dark before:content-['✓_']" : 'shadow-[inset_0_0_0_2px_rgba(255,255,255,.55)]'}`}>
                      {label}
                      <input class={HIDDEN_INPUT} type="file" accept="image/*" onChange={onFiles(([file]) => update(() => {
                        const own = (workshopImages[c.id] ||= {});
                        if (own[kind]) URL.revokeObjectURL(own[kind]);
                        own[kind] = URL.createObjectURL(file);
                      }))} />
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        ))}
      </div>
    </Details>
  );
}

function TimelineSettings() {
  const n = S.roster.length;
  return (
    <>
      <Label>Mitspielende ({n})</Label>
      <div class="grid gap-2">
        {S.roster.map((r, i) => (
          <div key={i}>
            <div class="flex gap-2">
              <button class="avbtn" aria-label={`Charakter für ${r.name || 'Person ' + (i + 1)} wählen`} onClick={() => openSelect(i)}><Avatar id={r.char} /></button>
              <input class="h-12 flex-1 rounded-[14px] border-2 border-transparent bg-white px-3.5 text-base text-dark" id={'p' + i} value={r.name} maxLength={16} aria-label={`Name ${i + 1}`} onInput={(e) => {
                r.name = e.currentTarget.value;
                emit();
              }} />
              {n > 2 && <RemoveButton label="Entfernen" onClick={() => update(() => S.roster.splice(i, 1))} />}
            </div>
            <div class="mt-0.5 ml-[60px] text-[13px] opacity-80">{charName(r.char)}</div>
          </div>
        ))}
      </div>
      {n < Math.min(6, CHARS.length) && <Button variant="ghost" size="sm" class="mt-2.5" onClick={addPlayer}>+ Person hinzufügen</Button>}
      <Workshop />
      <Label>Karten zum Sieg</Label>
      <Segmented options={[5, 7, 10].map((v) => [v, `${v} Karten`])} value={S.target} onPick={set('target')} />
      <Label>Chips</Label>
      <Segmented options={[0, 1, 2, 3].map((v) => [v, `${v} am Start`])} value={S.chips0} onPick={set('chips0')} />
      <Segmented class="mt-1.5" options={[1, 2, 3].map((v) => [v, `Karte für ${chipTxt(v)}`])} value={S.cost} onPick={set('cost')} />
      <Note>Chips gibt es für richtig genannte Titel und Interpreten. Einlösen: Song überspringen für 1 Chip, die Karte direkt holen (sie landet automatisch an der richtigen Stelle), oder Hitster! rufen für 1 Chip, wenn ihr glaubt, dass jemand falsch liegt.</Note>
    </>
  );
}

const FX_NOTES = {
  normal: 'Die Songs laufen ganz normal.',
  rev: 'Jeder Song läuft komplett rückwärts. Das Vorbereiten dauert pro Song einen Moment.',
  up: 'Schneller und höher, wie Mickymaus.',
  down: 'Langsamer und tiefer, wie in Zeitlupe.',
  mix: 'Jede Karte bekommt zufällig rückwärts, hoch oder tief.',
};

function StartButton() {
  const pool = buildPool(S.decks);
  const miss = S.decks.filter((d) => d.on).reduce((x, d) => x + d.songs.filter((s) => !s.y).length, 0);
  const timeline = S.mode === 'timeline';
  const need = timeline ? S.roster.length + 3 : 1;
  const disabled = pool.length < need;
  const notes: string[] = [];
  if (disabled)
    notes.push(pool.length
      ? `Für ${timeline ? S.roster.length + ' Personen mit Zeitleiste' : 'das Spiel'} braucht ihr mindestens ${need} Songs mit Jahr.`
      : 'Wähl oben Songs oder einen Kartenstapel aus.');
  if (yearStatus.open) notes.push(`Die Jahre von ${yearStatus.open} Songs werden noch geprüft.`);
  if (miss) notes.push(miss + ' Songs ohne Jahr werden ausgelassen, bis du es in der Songliste einträgst.');
  return (
    <>
      <Button id="startbtn" class="mt-[22px] w-full" disabled={disabled} onClick={() => (timeline ? openSelect(0) : newGame(false))}>
        <PlayIcon />{timeline ? 'Zur Charakterauswahl · ' : 'Spiel starten · '}{pool.length} Songs
      </Button>
      {notes.length > 0 && <Note>{notes.join(' ')}</Note>}
    </>
  );
}

const playOptions = (inGame: boolean): [State['play'], string][] => {
  const external: [State['play'], string][] = [['qr', 'QR-Code fürs Handy'], ['pc', 'Direkt am PC']];
  return inGame ? [['game', 'Im Spiel'], ...external] : external;
};

function GameSettings() {
  const hasLocal = S.decks.some((d) => d.on && d.local);
  const hasLink = S.decks.some((d) => d.on && !d.local);
  const inGame = spotify.status.connected || apple.status.connected;
  const app = S.src === 'youtube' ? 'YouTube' : 'Spotify';
  return (
    <Panel>
      <Label>Spielart</Label>
      <Segmented options={[['timeline', 'Zeitleiste & Punkte'], ['draw', 'Nur Karten ziehen']]} value={S.mode} onPick={set('mode')} />
      <Note>{S.mode === 'timeline' ? 'Wie Hitster: Song einordnen, richtige Karten sammeln, wer zuerst die Zielzahl hat, gewinnt.' : 'Karte ziehen, Song abspielen, raten, mit einem Klick Jahr, Titel und Interpret aufdecken. Punkte zählt ihr selbst.'}</Note>
      {S.mode === 'timeline' && <TimelineSettings />}
      {(hasLocal || (inGame && S.play === 'game')) && (
        <>
          <Label>Song startet</Label>
          <Segmented options={[['0', 'Am Anfang'], ['30', 'Ab 0:30'], ['rand', 'Zufällige Stelle']]} value={S.startAt} onPick={set('startAt')} />
        </>
      )}
      {hasLocal && (
        <>
          <Label>Abspielmodus</Label>
          <Segmented options={[['normal', 'Normal'], ['rev', 'Rückwärts'], ['up', 'Hochgepitcht'], ['down', 'Tiefgepitcht'], ['mix', 'Zufällig gemischt']]} value={S.fx} onPick={set('fx')} />
          <Note>{FX_NOTES[S.fx]} {S.fx !== 'normal' && 'Nach dem Aufdecken könnt ihr das Original anhören.'}</Note>
        </>
      )}
      {hasLink && (
        <>
          <Label>Abspielen über</Label>
          <Segmented options={[['spotify', 'Spotify'], ['youtube', 'YouTube']]} value={S.src} onPick={set('src')} />
          <Label>Abspielen mit</Label>
          <Segmented options={playOptions(inGame)} value={!inGame && S.play === 'game' ? 'qr' : S.play} onPick={set('play')} />
          <Note>{S.play === 'game' && inGame ? 'Die Songs laufen verdeckt direkt hier im Spiel. Wo das nicht geht, erscheint ein QR-Code.' : S.play !== 'pc' ? `Die Karte zeigt einen QR-Code. Mit dem Handy scannen, der Song öffnet sich in ${app}.` : `Ein Klick öffnet den Song in ${app}. Am besten klickt jemand anderes, denn ${app} zeigt den Titel an.`}</Note>
        </>
      )}
      <Controllers />
      <Label>Aufdecken mit Übergang</Label>
      <Segmented options={[[1, 'Mit Sound'], [0, 'Ohne Sound']]} value={S.sfx ? 1 : 0} onPick={(v) => setSound(v === 1)} />
      <StartButton />
    </Panel>
  );
}

export function Setup() {
  return (
    <section class="grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-start gap-5 max-[820px]:grid-cols-1">
      <div>
        <h1 class="mb-2.5 text-[clamp(34px,5.5vw,54px)]">Hitster mit deiner Musik</h1>
        <p class="mb-4 max-w-[60ch]">Lade deine Musikdateien, wählt eure Charaktere und los. Die Songs laufen gemischt und verdeckt, Jahr, Titel und Interpret siehst du erst beim Aufdecken.</p>
        <SongSources />
      </div>
      <GameSettings />
    </section>
  );
}
