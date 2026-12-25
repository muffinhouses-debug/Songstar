import type { ComponentChildren } from 'preact';
import { backdropOf, charImage, charName, charOf, type Character, type ImageKind, type Mood } from './chars';

const INK = '#10121a';

/* [behind the head, in front of the head] */
const ACCESSORIES: Record<string, [ComponentChildren, ComponentChildren]> = {
  afro: [<circle cx="0" cy="-6" r="25" fill={INK} />, null],
  phones: [null, <>
    <path d="M-20 -1 A20 20 0 0 1 20 -1" fill="none" stroke={INK} stroke-width="5" />
    <rect x="-25" y="-6" width="10" height="15" rx="4" fill={INK} />
    <rect x="15" y="-6" width="10" height="15" rx="4" fill={INK} />
  </>],
  mohawk: [<path d="M-7 -13 L-12 -31 L-3 -21 L0 -37 L3 -21 L12 -31 L7 -13 Z" fill={INK} />, null],
  crown: [null, <path d="M-14 -13 L-17 -31 L-7 -22 L0 -34 L7 -22 L17 -31 L14 -13 Z" fill="#ffd23f" stroke={INK} stroke-width="3" stroke-linejoin="round" />],
  cap: [null, <>
    <path d="M-17 -5 A17 17 0 0 1 17 -5 Z" fill={INK} />
    <path d="M6 -8 L31 -5 L29 0 L6 -3 Z" fill={INK} />
  </>],
  bow: [null, <>
    <path d="M5 -15 L20 -26 L19 -8 Z M5 -15 L-7 -28 L-9 -11 Z" fill={INK} />
    <circle cx="5" cy="-15" r="4" fill={INK} />
  </>],
  antenna: [null, <>
    <path d="M0 -17 L0 -32" stroke={INK} stroke-width="4" />
    <circle cx="0" cy="-35" r="5.5" fill="#ff6fae" stroke={INK} stroke-width="3" />
  </>],
  hat: [null, <>
    <ellipse cx="0" cy="-12" rx="31" ry="6" fill="#8a5424" stroke={INK} stroke-width="3" />
    <path d="M-13 -12 C-14 -35 14 -35 13 -12 Z" fill="#8a5424" stroke={INK} stroke-width="3" />
  </>],
  shades: [null, null],
};

const mouth = (d: string) => <path d={d} stroke={INK} stroke-width="2.6" fill="none" stroke-linecap="round" />;

function face(shades: boolean, sad: boolean) {
  if (shades)
    return <>
      <rect x="-15" y="-7" width="30" height="9" rx="3" fill={INK} />
      <rect x="-11" y="-5" width="8" height="4" rx="1" fill="#d7ff3c" />
      <rect x="3" y="-5" width="8" height="4" rx="1" fill="#d7ff3c" />
      {mouth(sad ? 'M-6 10 Q0 4 6 10' : 'M-6 7 Q0 11 6 7')}
    </>;
  return <>
    <circle cx="-6" cy="-2" r="2.7" fill={INK} />
    <circle cx="6" cy="-2" r="2.7" fill={INK} />
    {mouth(sad ? 'M-6 10 Q0 4 6 10' : 'M-6 6 Q0 11 6 6')}
  </>;
}

/* The limb coordinates are set every frame by the dancer loop, so they are not listed here. */
function Placeholder({ c, mode, cls, solo }: { c: Character; mode: Mood; cls: string; solo?: number }) {
  const [behind, front] = ACCESSORIES[c.acc] || [null, null];
  return (
    <svg class={`dancer ${cls}`} data-mode={mode} data-solo={solo} viewBox="0 0 200 220" role="img" aria-label={charName(c.id)}>
      <ellipse cx="100" cy="204" rx="44" ry="7" fill="rgba(16,18,26,.16)" />
      <g stroke-linecap="round" fill="none">
        <line stroke={INK} stroke-width="17" />
        <line stroke={c.color} stroke-width="9" />
        {Array.from({ length: 8 }, (_, i) => <line key={i} stroke={INK} stroke-width="8" />)}
      </g>
      <g class="hd">
        {behind}
        <circle r="17" fill={c.color} stroke={INK} stroke-width="6" />
        {face(c.acc === 'shades' || c.acc === 'phones', mode === 'sad')}
        {front}
      </g>
    </svg>
  );
}

const KIND_FOR_MOOD: Record<Mood, ImageKind> = {
  idle: 'pick', dance: 'dance', turn: 'dance', win: 'win', clap: 'podium', cheer: 'right', sad: 'wrong', pose: 'hitster',
};

/** A character in one mood, as artwork if there is some, otherwise as a placeholder figure.
    With bg, a drawn backdrop goes behind it on the same canvas, in place of the CSS circle. */
export function Figure({ id, mode, cls = '', solo, bg = false }: { id: string; mode: Mood; cls?: string; solo?: number; bg?: boolean }) {
  const back = bg ? backdropOf(id) : null;
  const url = charImage(id, KIND_FOR_MOOD[mode]);
  const still = url && mode === 'dance' ? charImage(id, 'pick') : null;
  const fig = !url ? <Placeholder c={charOf(id)} mode={mode} cls={cls} solo={solo} /> : (
    <div class={`cfig ${cls}`} data-mode={mode}>
      <img class="mv" src={url} alt={charName(id)} />
      {still && still !== url && <img class="still" src={still} alt="" />}
    </div>
  );
  return back ? <><img class="fbd" src={back} alt="" />{fig}</> : fig;
}

export const Avatar = ({ id, cls = '' }: { id: string; cls?: string }) => (
  <span class={`av ${cls}`}>
    <Figure id={id} mode="idle" />
  </span>
);
