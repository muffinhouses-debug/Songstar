import { expect, it } from 'vitest';
import { keep } from './keep';
import { readBuild } from './update';

it('hands state over and fills in fields that are new', () => {
  const store = {};
  const before = keep('game', () => ({ score: 0 }), store);
  before.score = 5;
  const after = keep('game', () => ({ score: 0, bonus: 1 }), store);
  expect(after).toBe(before);
  expect(after).toEqual({ score: 5, bonus: 1 });
});

it('keeps other values as they are', () => {
  const store = {};
  const pads = keep('pads', () => ['a'], store);
  expect(keep('pads', () => [], store)).toBe(pads);
});

it('reads script and stylesheets of a built page', () => {
  const html = `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?x">
    <script type="module" crossorigin src="/assets/index-a1.js"></script>
    <link rel="stylesheet" crossorigin href="/assets/index-b2.css">`;
  expect(readBuild(html, 'https://x.test')).toEqual({ js: 'https://x.test/assets/index-a1.js', css: ['https://x.test/assets/index-b2.css'] });
});

it('finds no build on the login page', () => {
  expect(readBuild('<form action="/login"></form>', 'https://x.test')).toBeNull();
});
