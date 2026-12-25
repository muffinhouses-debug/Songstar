/* Login and playlist choice for Spotify and Apple Music. */
import { useState } from 'preact/hooks';
import { apple, parseLink } from '../services/apple';
import type { Playlist } from '../services/library';
import { playlistId, spotify } from '../services/spotify';
import { Button } from './ui';

const FIELD = 'h-12 w-full rounded-[14px] border-2 border-transparent bg-white px-3.5 text-base text-dark';

function Picker({ name, playlists, onPick }: { name: string; playlists: Playlist[]; onPick: (p: Playlist) => void }) {
  return (
    <select class={FIELD} aria-label={`${name}-Playlist wählen`} value="" onChange={(e) => {
      const p = playlists.find((x) => x.id === e.currentTarget.value);
      if (p) onPick(p);
    }}>
      <option value="" disabled>{playlists.length ? 'Playlist wählen …' : 'Keine Playlists gefunden'}</option>
      {playlists.map((p) => <option key={p.id} value={p.id}>{p.name}{p.count != null ? ` (${p.count})` : ''}</option>)}
    </select>
  );
}

export function LinkField({ label, onLink }: { label: string; onLink: (v: string) => boolean }) {
  const [value, setValue] = useState('');
  const [wrong, setWrong] = useState(false);
  return (
    <form class="grid gap-1.5" onSubmit={(e) => {
      e.preventDefault();
      const ok = onLink(value);
      setWrong(!ok);
      if (ok) setValue('');
    }}>
      <div class="flex gap-2">
        <input class={FIELD} value={value} placeholder={label} aria-label={label} onInput={(e) => setValue(e.currentTarget.value)} />
        <Button size="sm" class="flex-none self-center" disabled={!value}>Laden</Button>
      </div>
      {wrong && <p class="m-0 text-sm font-semibold text-orange">Das ist kein Playlist-Link.</p>}
    </form>
  );
}

export const Status = ({ busy, error }: { busy: boolean; error: string }) => (
  <>
    {busy && <p class="m-0 text-sm opacity-85" role="status">Lädt …</p>}
    {error && <p class="m-0 rounded-[14px] bg-white px-3.5 py-2.5 font-semibold text-dark" role="alert">{error}</p>}
  </>
);

export function Services() {
  const sp = spotify.status;
  const am = apple.status;
  if (!sp.available && !am.available)
    return <p class="mt-5 mb-0 text-sm opacity-85">Spotify und Apple Music sind auf dem Server noch nicht eingerichtet. Ohne das gibt es nur QR-Codes und Links.</p>;
  return (
    <>
      <span class="mt-5 mb-2 block text-[17px] font-bold">Spotify und Apple Music</span>
      <div class="grid gap-2.5">
        {sp.available && (!sp.connected ? (
          <Button variant="white" onClick={spotify.login}>Bei Spotify anmelden</Button>
        ) : (
          <>
            <Picker name="Spotify" playlists={sp.playlists} onPick={(p) => spotify.loadPlaylist(p.id, p.name)} />
            <LinkField label="oder Spotify-Playlist-Link einfügen" onLink={(v) => {
              const id = playlistId(v);
              if (id) spotify.loadPlaylist(id);
              return !!id;
            }} />
            <p class="m-0 text-sm opacity-85">
              {sp.ready ? 'Spotify ist bereit.' : 'Player startet …'} Es gehen nur eigene oder gemeinsame Playlists.{' '}
              <button class="border-0 bg-transparent p-0 text-lime underline" onClick={spotify.logout}>Abmelden</button>
            </p>
          </>
        ))}
        <Status busy={sp.busy} error={sp.error} />
        {am.available && (!am.connected ? (
          <Button variant="white" disabled={am.busy} onClick={apple.connect}>Bei Apple Music anmelden</Button>
        ) : (
          <>
            <Picker name="Apple-Music" playlists={am.playlists} onPick={(p) => apple.loadPlaylist(p.id, p.name)} />
            <LinkField label="oder Apple-Music-Playlist-Link einfügen" onLink={(v) => {
              const link = parseLink(v);
              if (link) apple.loadLink(link);
              return !!link;
            }} />
          </>
        ))}
        <Status busy={am.busy} error={am.error} />
      </div>
    </>
  );
}
