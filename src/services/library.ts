/* Turns a streaming playlist into a card deck. */
import { saveOwn, saveSettings, withFix } from '../lib/storage';
import { S, emit } from '../store';
import type { DeckSource, Song } from '../types';
import { syncYears, withKnownYears } from './years';

export interface Playlist {
  id: string;
  name: string;
  count?: number;
}

export function addDeck(name: string, sub: string, songs: Song[], from: DeckSource = 'spotify') {
  const checked = withKnownYears(withFix(songs.map((s) => ({ ...s, y0: s.y }))));
  S.decks = S.decks.filter((d) => !(d.own && !d.local && d.name === name));
  S.decks.forEach((d) => (d.on = false));
  const deck = { name, sub, on: true, own: true, from, songs: checked };
  S.decks.unshift(deck);
  S.play = 'game';
  saveOwn(S.decks);
  saveSettings(S);
  const miss = deck.songs.filter((s) => !s.y).length;
  S.msg = `„${name}“ mit ${songs.length} Songs geladen.` + (miss ? ` ${miss} Songs haben noch kein Jahr.` : '');
  emit();
  void syncYears();
}
