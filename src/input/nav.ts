/* Moves through buttons on screens and dialogs that are made for the mouse, like a TV menu: the stick moves the
   frame, the right button presses, the bottom one goes back. */
import { settingsDialog } from '../components/Settings';
import { showEndTab, toSetup } from '../game/actions';
import { S } from '../store';
import type { Button } from './pads';

const MARK = 'data-nav';
type Dir = 'left' | 'right' | 'up' | 'down';
type Box = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>;

/** What the master controller moves through right now, or null while the game has its own controls. */
export function navRoot(): HTMLElement | null {
  const dialog = settingsDialog();
  if (dialog?.open) return dialog;
  return S.phase === 'end' || S.phase === 'lobby' || (S.phase === 'draw' && S.mystery === null) ? document.querySelector('main') : null;
}

const targets = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]')].filter((el) => el.getClientRects().length && (root.tagName === 'DIALOG' || !el.closest('dialog')));

const apart = (a1: number, a2: number, b1: number, b2: number) => Math.max(0, b1 - a2, a1 - b2);

/** Index of the closest box in this direction, -1 if there is none. Sideways stays in the same row. */
export function nearest(from: Box, boxes: Box[], dir: Dir) {
  const sideways = dir === 'left' || dir === 'right';
  let found = -1;
  let least = Infinity;
  boxes.forEach((b, i) => {
    const ahead = { left: from.left - b.right, right: b.left - from.right, up: from.top - b.bottom, down: b.top - from.bottom }[dir];
    const off = sideways ? apart(from.top, from.bottom, b.top, b.bottom) : apart(from.left, from.right, b.left, b.right);
    if (ahead < -2 || (sideways && off > 0)) return;
    const middle = sideways ? b.top + b.bottom - from.top - from.bottom : b.left + b.right - from.left - from.right;
    const score = ahead + 2 * off + Math.abs(middle) / 20;
    if (score < least) [found, least] = [i, score];
  });
  return found;
}

function focus(el: HTMLElement | undefined) {
  document.querySelectorAll(`[${MARK}]`).forEach((x) => x.removeAttribute(MARK));
  el?.setAttribute(MARK, '');
  el?.focus();
}

/** Where the frame starts: the main button, or what is currently selected. */
export function focusFirst(root: HTMLElement) {
  const all = targets(root);
  focus(all.find((el) => el.hasAttribute('data-first')) ?? all.find((el) => el.getAttribute('aria-pressed') === 'true') ?? all[0]);
}

/** 'done' if the rest of the press must not do anything else, 'more' if holding it still may, null if it is not for us. */
export function navPress(root: HTMLElement, button: Button, held: boolean): 'done' | 'more' | null {
  const inDialog = root instanceof HTMLDialogElement;
  const at = document.activeElement as HTMLElement | null;
  const all = targets(root);
  const here = at?.hasAttribute(MARK) && all.includes(at) ? at : null;
  if (button === 'left' || button === 'right' || button === 'up' || button === 'down') {
    if (!here) focusFirst(root);
    else {
      const i = nearest(here.getBoundingClientRect(), all.map((el) => el.getBoundingClientRect()), button);
      if (i >= 0) focus(all[i]);
    }
    return 'done';
  }
  if (button === 'east' && !held) {
    if (here) {
      here.click();
      return 'done';
    }
    focusFirst(root);
    return 'more';
  }
  if (inDialog && (button === 'south' || (button === 'start' && held))) root.close();
  else if (button === 'south' && !held && S.phase === 'end' && S.endTab === 'stats') showEndTab('podium');
  else if (button === 'south' && !held && S.phase === 'lobby') toSetup();
  return inDialog || button === 'south' ? 'done' : null;
}
