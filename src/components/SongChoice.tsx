/* Before a new game: every song, or only those that were not played yet. */
import { setSetting } from '../game/actions';
import { songPool, songsNeeded } from '../game/rules';
import { S } from '../store';
import { Segmented } from './ui';

export function SongChoice({ keepPlayers = false, class: cls = '' }: { keepPlayers?: boolean; class?: string }) {
  const all = songPool(S, 'all').length;
  const fresh = songPool(S, 'new').length;
  const need = songsNeeded(S, keepPlayers);
  return (
    <div>
      <Segmented class={cls} options={[['all', `Alle Lieder · ${all}`], ['new', `Nur neue · ${fresh}`]]} value={S.songPick} onPick={(v) => setSetting('songPick', v)} />
      {S.songPick === 'new' && (
        <p class="mt-2 mb-0 text-sm leading-snug opacity-85 not-wide:mt-1 not-wide:text-xs" role="status">
          {fresh >= need || fresh === all
            ? 'Nur Lieder, die in keinem gespeicherten Spiel dran waren.'
            : `${fresh ? `Nur noch ${fresh} neue Lieder, ihr braucht mindestens ${need}.` : 'Alle Lieder waren schon dran.'} Wählt „Alle Lieder“ oder im Hauptmenü weitere Songs.`}
        </p>
      )}
    </div>
  );
}
