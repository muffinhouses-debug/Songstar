/* The face-down side of the current card. */
import qrcode from 'qrcode-generator';
import { curFx, sourceOf } from '../audio/player';
import { Figure } from '../characters/Figure';
import { nextPlayer } from '../game/rules';
import { songUrl } from '../lib/links';
import { FX_LABEL } from '../lib/util';
import { S } from '../store';
import { Player } from './Audio';
import { FitSquare } from './GameStage';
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
  'relative flex size-full flex-col items-center overflow-hidden rounded-[26px] p-[6%] text-center text-dark shadow-[inset_0_-10px_0_rgba(0,0,0,.12)]';

/** Draw mode: the big face-down card with the host figure. */
export function Front() {
  const s = S.pool[S.mystery!];
  if (sourceOf(s))
    return (
      <>
        <FitSquare><div class={`${BIG_CARD} justify-center gap-[2%] bg-white`}>
          {s.f && <FxBadge class="top-3 left-3" />}
          <div class="aspect-[200/220] h-[96%]"><Figure id="host" mode="dance" /></div>
        </div></FitSquare>
        <Player />
      </>
    );
  const url = songUrl(s, S.src);
  if (S.play !== 'pc')
    return (
      <>
        <FitSquare><div class={`${BIG_CARD} justify-center gap-[2%] bg-white`}>
          <Qr url={url} class="w-[78%]" />
          <div class="text-[clamp(8px,4.5cqmin,16px)] font-semibold opacity-70">Mit der Handy-Kamera scannen</div>
        </div></FitSquare>
        <a href={url} target="_blank" rel="noopener" class="text-sm">Oder hier am PC abspielen</a>
      </>
    );
  return (
    <>
      <FitSquare><div class={`${BIG_CARD} justify-center gap-[2%] bg-white`}>
        <div class="aspect-square w-[74%]"><Vinyl /></div>
      </div></FitSquare>
      <a class={btn()} href={url} target="_blank" rel="noopener"><PlayIcon />Auf {appName()} abspielen</a>
    </>
  );
}

/** Timeline mode: the QR code in place of the turntable when the song plays on a phone. */
export const QrCard = () => (
  <FitSquare>
    <div class="flex size-full flex-col items-center justify-center rounded-[18px] bg-white p-[3%] text-[clamp(8px,5.4cqmin,15px)] leading-tight whitespace-nowrap font-semibold text-dark">
      <Qr url={songUrl(S.pool[S.mystery!], S.src)} class="w-[86%]" />
      Mit der Handy-Kamera scannen
    </div>
  </FitSquare>
);

/** How the current song is played in timeline mode. */
export function SongControls() {
  const s = S.pool[S.mystery!];
  const player = S.players[S.cur];
  const dj = S.players[nextPlayer(S)];
  const hint = 'relative m-0 text-sm leading-snug opacity-85 not-wide:text-xs';
  if (sourceOf(s))
    return (
      <Player />
    );
  const url = songUrl(s, S.src);
  if (S.play !== 'pc')
    return (
      <>
        <a href={url} target="_blank" rel="noopener" class="relative text-sm">Oder hier am PC abspielen</a>
        <p class={`${hint} not-wide:hidden`}>Scannen und das Handy sofort umgedreht hinlegen.</p>
      </>
    );
  const step = S.src === 'youtube' ? 'auf YouTube das passende Video anklicken' : 'in Spotify Play drücken';
  return (
    <>
      <a class={`${btn()} relative`} href={url} target="_blank" rel="noopener"><PlayIcon />Auf {appName()} abspielen</a>
      <p class={hint}>DJ ist {dj.name}: <span class="not-wide:hidden">auf Abspielen klicken, </span>{step}, dann dieses Fenster wieder nach vorne holen. {player.name} schaut weg.</p>
    </>
  );
}
