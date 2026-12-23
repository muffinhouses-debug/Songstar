/* The face-down side of the current card. */
import qrcode from 'qrcode-generator';
import { curFx, sourceOf } from '../audio/player';
import { Figure } from '../characters/Figure';
import { songUrl } from '../lib/links';
import { FX_LABEL } from '../lib/util';
import { S } from '../store';
import { Player } from './Audio';
import { btn, PlayIcon } from './ui';

const appName = () => (S.src === 'youtube' ? 'YouTube' : 'Spotify');

function Qr({ url, class: cls }: { url: string; class: string }) {
  const q = qrcode(0, 'M');
  q.addData(url);
  q.make();
  const n = q.getModuleCount();
  let path = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) path += `M${c} ${r}h1v1h-1z`;
  return (
    <div class={`aspect-square ${cls}`}>
      <svg class="block size-full" viewBox={`-2 -2 ${n + 4} ${n + 4}`} role="img" aria-label="QR-Code zum Song">
        <rect x="-2" y="-2" width={n + 4} height={n + 4} fill="#fff" />
        <path d={path} fill="#10121a" shape-rendering="crispEdges" />
      </svg>
    </div>
  );
}

function Vinyl() {
  const grooves = [46, 42, 38, 34, 30, 26, 22];
  return (
    <svg class="block size-full" viewBox="0 0 100 100" role="img" aria-label="Verdeckter Song">
      <g class="spin">
        <circle cx="50" cy="50" r="48" fill="#10121a" />
        {grooves.map((r) => <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="#2c3042" stroke-width=".6" />)}
        <path d="M18 30 A38 38 0 0 1 40 13" stroke="rgba(255,255,255,.35)" stroke-width="3" fill="none" stroke-linecap="round" />
        <circle cx="50" cy="50" r="17" fill="#d7ff3c" />
        <text x="50" y="57" text-anchor="middle" font-family="Archivo Black,Arial Black,sans-serif" font-size="20" fill="#10121a">?</text>
      </g>
    </svg>
  );
}

const FxBadge = ({ class: cls }: { class: string }) =>
  curFx() !== 'normal' ? (
    <span class={`absolute z-2 whitespace-nowrap rounded-full bg-dark px-2.5 py-1 text-[13px] font-bold text-lime ${cls}`}>{FX_LABEL[curFx()]}</span>
  ) : null;

export const BIG_CARD =
  'relative flex aspect-square w-[min(100%,340px)] flex-col items-center overflow-hidden rounded-[26px] p-[22px] text-center text-dark shadow-[0_10px_0_rgba(0,0,0,.2)]';

/** Draw mode: the big face-down card with the host figure. */
export function Front() {
  const s = S.pool[S.mystery!];
  if (sourceOf(s))
    return (
      <>
        <div class={`${BIG_CARD} justify-center gap-2.5 bg-white`}>
          {s.f && <FxBadge class="top-3 left-3" />}
          <div class="aspect-[200/220] w-[86%]"><Figure id="host" mode="dance" /></div>
        </div>
        <Player />
      </>
    );
  const url = songUrl(s, S.src);
  if (S.play !== 'pc')
    return (
      <>
        <div class={`${BIG_CARD} justify-center gap-2.5 bg-white`}>
          <Qr url={url} class="w-[78%]" />
          <div class="text-sm font-semibold opacity-70">Mit der Handy-Kamera scannen</div>
        </div>
        <a href={url} target="_blank" rel="noopener" class="text-sm">Oder hier am PC abspielen</a>
      </>
    );
  return (
    <>
      <div class={`${BIG_CARD} justify-center gap-2.5 bg-white`}>
        <div class="aspect-square w-[min(70vw,230px)]"><Vinyl /></div>
      </div>
      <a class={btn()} href={url} target="_blank" rel="noopener"><PlayIcon />Auf {appName()} abspielen</a>
    </>
  );
}

/** Timeline mode: the small face-down card next to the dancer. */
export function MiniCard() {
  const s = S.pool[S.mystery!];
  if (!sourceOf(s) && S.play !== 'pc')
    return (
      <div class="grid w-[min(100%,210px)] justify-items-center gap-1 rounded-[18px] bg-white p-2.5 text-[13px] font-semibold text-dark">
        <Qr url={songUrl(s, S.src)} class="w-full" />
        Mit der Handy-Kamera scannen
      </div>
    );
  return (
    <div class="relative mb-2.5 grid aspect-[3/4] w-[92px] flex-none rotate-6 place-items-center rounded-[14px] bg-lime text-dark shadow-[0_8px_0_rgba(0,0,0,.25)] max-[600px]:absolute max-[600px]:right-[2%] max-[600px]:bottom-[4%] max-[600px]:m-0 max-[600px]:w-[72px]">
      {s.f && <FxBadge class="-top-3.5 left-1/2 -translate-x-1/2 -rotate-6" />}
      <span class="font-display text-[46px] leading-none max-[600px]:text-4xl">?</span>
      <small class="absolute bottom-2 text-xs font-bold max-[600px]:text-[11px]">Noch {S.deck.length}</small>
    </div>
  );
}

/** How the current song is played in timeline mode. */
export function SongControls() {
  const s = S.pool[S.mystery!];
  const player = S.players[S.cur];
  const dj = S.players[(S.cur + 1) % S.players.length];
  const hint = 'relative m-0 max-w-[38ch] text-sm opacity-85';
  if (sourceOf(s))
    return (
      <>
        <Player />
        <p class={hint}>Der Song läuft hier, Titel und Interpret bleiben verdeckt.</p>
      </>
    );
  const url = songUrl(s, S.src);
  if (S.play !== 'pc')
    return (
      <>
        <a href={url} target="_blank" rel="noopener" class="relative text-sm">Oder hier am PC abspielen</a>
        <p class={hint}>Scannen und das Handy sofort umgedreht hinlegen.</p>
      </>
    );
  const step = S.src === 'youtube' ? 'auf YouTube das passende Video anklicken' : 'in Spotify Play drücken';
  return (
    <>
      <a class={`${btn()} relative`} href={url} target="_blank" rel="noopener"><PlayIcon />Auf {appName()} abspielen</a>
      <p class={hint}>DJ ist {dj.name}: auf Abspielen klicken, {step}, dann dieses Fenster wieder nach vorne holen. {player.name} schaut weg.</p>
    </>
  );
}
