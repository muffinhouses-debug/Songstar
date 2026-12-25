import { describe, expect, it } from 'vitest';
import { musicLevel } from './level';

describe('musicLevel', () => {
  it('lowers the music only while the song is face up', () => {
    const set = { revealMusic: 0.25, flipped: false };
    expect(musicLevel({ ...set, phase: 'play' })).toBe(1);
    expect(musicLevel({ ...set, phase: 'reveal' })).toBe(0.25);
    expect(musicLevel({ ...set, phase: 'draw' })).toBe(1);
    expect(musicLevel({ ...set, phase: 'draw', flipped: true })).toBe(0.25);
  });
  it('resumes at full volume after a pause', () => {
    expect(musicLevel({ phase: 'reveal', flipped: false, revealMusic: 0 })).toBe(1);
  });
});
