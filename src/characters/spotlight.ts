/* "Where am I?": makes everything marked with data-p={player} leap out of the character select. */
const LEAP: Keyframe[] = [
  { transform: 'none', filter: 'brightness(1)', zIndex: 6 },
  { transform: 'translateY(-7%) scale(1.2) rotate(-5deg)', filter: 'brightness(1.9)', zIndex: 6, offset: 0.15 },
  { transform: 'translateY(-4%) scale(1.16) rotate(5deg)', filter: 'brightness(1.1)', zIndex: 6, offset: 0.35 },
  { transform: 'translateY(-7%) scale(1.2) rotate(-4deg)', filter: 'brightness(1.6)', zIndex: 6, offset: 0.55 },
  { transform: 'translateY(-2%) scale(1.1) rotate(3deg)', filter: 'brightness(1.1)', zIndex: 6, offset: 0.75 },
  { transform: 'none', filter: 'brightness(1)', zIndex: 6 },
];
const TWIRL: Keyframe[] = [{ transform: 'rotateY(0)' }, { transform: 'rotateY(720deg)' }];
/* for people who asked for less motion: light up slowly, without moving */
const GLOW: Keyframe[] = [{ filter: 'brightness(1)' }, { filter: 'brightness(1.7)' }, { filter: 'brightness(1)' }];

function restart(el: Element, frames: Keyframe[], duration: number) {
  el.getAnimations().forEach((a) => a.id === 'spotlight' && a.cancel());
  el.animate(frames, { id: 'spotlight', duration, easing: 'ease-in-out' });
}

export function spotlight(player: number) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll(`[data-p="${player}"]`).forEach((el) => {
    restart(el, calm ? GLOW : LEAP, 1100);
    if (!calm) el.querySelectorAll('[data-twirl]').forEach((f) => restart(f, TWIRL, 1100));
  });
}
