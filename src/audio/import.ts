import { readTags } from '../lib/tags';
import { saveOwn, withFix } from '../lib/storage';
import { syncYears } from '../services/years';
import { S, emit } from '../store';
import type { Song } from '../types';
import { FILES } from './local';

const AUDIO_RE = /\.(mp3|m4a|mp4|aac|flac|ogg|oga|opus|wav|webm)$/i;

export async function importAudio(list: File[]) {
  const files = list.filter((f) => AUDIO_RE.test(f.name) || f.type.startsWith('audio/'));
  if (!files.length) {
    S.msg = 'Keine Musikdateien gefunden. Unterstützt: MP3, M4A, FLAC, OGG, OPUS, WAV.';
    emit();
    return;
  }
  const out = new Array<Song>(files.length);
  let done = 0;
  const show = () => {
    S.msg = `Lese Songinfos … ${done} von ${files.length}`;
    emit();
  };
  show();
  let next = 0;
  const worker = async () => {
    while (next < files.length) {
      const i = next++;
      const f = files[i];
      const t = await readTags(f);
      const key = f.name + '|' + f.size + '|' + f.lastModified;
      FILES.set(key, f);
      out[i] = { ...t, f: key, u: null, w: [] };
      done++;
      if (done % 5 === 0 || done === files.length) show();
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  let d = S.decks.find((x) => x.local);
  if (!d) {
    d = { name: 'Meine Musik', sub: 'Deine Dateien, laufen direkt hier im Spiel', on: true, own: true, local: true, songs: [] };
    S.decks.unshift(d);
  }
  const have = new Set(d.songs.map((s) => s.f));
  const add = withFix(out.filter((s) => !have.has(s.f)));
  d.songs.push(...add);
  d.on = true;
  S.decks.forEach((x) => {
    if (!x.local) x.on = false;
  });
  const miss = d.songs.filter((s) => !s.y).length;
  S.msg =
    `${add.length} Songs geladen` +
    (add.length < files.length ? ` (${files.length - add.length} waren schon drin)` : '') +
    '.' +
    (miss
      ? ` ${miss} Songs haben kein Jahr in der Datei: trag es unter „Songliste prüfen“ ein, sonst bleiben sie draußen.`
      : ' Bei allen ist das Jahr dabei.');
  saveOwn(S.decks);
  emit();
  void syncYears();
}
