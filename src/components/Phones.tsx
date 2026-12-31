/* Playing along by phone, on the big screen: a button that opens the room, and a dialog with the QR code and who is connected. */
import qrcode from 'qrcode-generator';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { Avatar } from '../characters/Figure';
import { PLAYER_COLORS } from '../lib/util';
import { closeRoom, joinUrl, openRoom, phoneSeats, room, roomSignal } from '../remote/host';
import { S, createSignal } from '../store';
import { Button } from './ui';

const dialogSignal = createSignal('phones-dialog');
let open = false;
export const phonesOpen = () => open;
export function openPhones() {
  open = true;
  dialogSignal.emit();
  void openRoom();
}
const closePhones = () => {
  open = false;
  dialogSignal.emit();
};

export const PHONE_ICON = 'M8 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM11 18h2';

export function QrSvg({ url, label, class: cls = '' }: { url: string; label: string; class?: string }) {
  const q = qrcode(0, 'M');
  q.addData(url);
  q.make();
  const n = q.getModuleCount();
  let path = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) path += `M${c} ${r}h1v1h-1z`;
  return (
    <svg class={`block aspect-square ${cls}`} viewBox={`-3 -3 ${n + 6} ${n + 6}`} role="img" aria-label={label}>
      <rect x="-3" y="-3" width={n + 6} height={n + 6} rx="2" fill="#fff" />
      <path d={path} fill="#10121a" shape-rendering="crispEdges" />
    </svg>
  );
}

/** Who plays, and whether their phone is connected. */
function Seats() {
  const on = new Set(phoneSeats());
  const people = S.players.length && S.phase !== 'select' && S.phase !== 'lobby' ? S.players : S.roster;
  return (
    <ul class="m-0 grid list-none gap-1.5 p-0">
      {people.map((p, i) => (
        <li key={i} class="flex items-center gap-2.5 rounded-xl bg-white/10 px-2.5 py-1.5" style={{ '--pc': PLAYER_COLORS[i % PLAYER_COLORS.length] }}>
          <Avatar id={p.char} cls="sm" />
          <b class="flex-1 truncate">{p.name.trim() || 'P' + (i + 1)}</b>
          <span class={`rounded-full px-2.5 py-0.5 text-sm font-bold ${on.has(i) ? 'bg-lime text-dark' : 'bg-white/12 text-white/75'}`}>
            {on.has(i) ? 'Handy verbunden' : 'ohne Handy'}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function PhonesDialog() {
  dialogSignal.useSubscribe();
  roomSignal.useSubscribe();
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    if (open) ref.current?.showModal();
    else ref.current?.close();
  }, [open]);

  return (
    <dialog
      ref={ref} aria-labelledby="phones-title"
      class="m-auto max-h-[calc(100dvh-24px)] w-[min(820px,calc(100vw-24px))] overflow-y-auto rounded-[22px] border-0 bg-(--bg) p-0 text-white backdrop:bg-black/60"
      onClose={closePhones}
      onClick={(e) => e.target === e.currentTarget && closePhones()}
    >
      {open && (
        <div class="grid gap-5 p-[clamp(16px,3vw,28px)] sm:grid-cols-[260px_1fr]">
          <div class="grid content-start justify-items-center gap-2">
            {room.code ? (
              <>
                <QrSvg url={joinUrl()} label="QR-Code zum Mitspielen" class="w-full max-w-[260px]" />
                <span class="font-display text-[40px] leading-none tracking-[.12em]" aria-label={'Code ' + room.code.split('').join(' ')}>{room.code}</span>
                <span class="text-center text-sm break-all opacity-85">{joinUrl().replace(/^https?:\/\//, '')}</span>
              </>
            ) : (
              <div class="grid aspect-square w-full max-w-[260px] place-items-center rounded-2xl bg-white/10 p-4 text-center" role="status">
                {room.status === 'error' ? 'Der Server antwortet nicht. Läuft das Spiel über den Songstar-Server?' : 'Raum wird geöffnet …'}
              </div>
            )}
          </div>
          <div class="grid content-start gap-3">
            <h2 id="phones-title" class="m-0 text-[28px]">Mit dem Handy mitspielen</h2>
            <p class="m-0">
              Scannt den QR-Code mit der Handykamera und tippt euren Namen an. Auf dem Handy seht ihr eure Chips und Karten,
              ruft <b>HITSTER!</b> und legt, wenn ihr dran seid, eure Karte selbst.
            </p>
            {room.code && room.status !== 'on' && <p class="m-0 rounded-xl bg-orange px-3 py-2 font-bold text-dark" role="status">Verbindung zum Server weg, verbinde neu …</p>}
            <Seats />
            <div class="mt-1 flex flex-wrap gap-2">
              <Button onClick={closePhones}>Fertig</Button>
              {room.code && (
                <button class="min-h-11 rounded-full border-0 bg-transparent px-4 font-bold text-white underline" onClick={() => { closeRoom(); closePhones(); }}>
                  Handy-Raum schließen
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
