import { describe, expect, it } from 'vitest';
import { unroll } from '../src/core/score';
import { MUSIC } from '../src/data';
import { Settings } from '../src/game/settings';
import { held, Repeater } from '../src/ui/pad';

const pad = (pressed: number[], axes: number[] = [0, 0]) => ({ connected: true, axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i), touched: false, value: 0 })) }) as unknown as Gamepad;

describe('menu de démarrage', () => {
  it('lit la croix, les boutons et le stick d’une manette', () => {
    expect([...held([null, pad([0, 13])])].sort()).toEqual(['ArrowDown', 'Enter']);
    expect([...held([pad([1])])]).toEqual(['Escape']);
    expect([...held([pad([], [0.3, -0.9])])]).toEqual(['ArrowUp']);
    expect([...held([pad([], [0.2, 0.3])])]).toEqual([]);
    expect([...held([{ ...pad([0]), connected: false }])]).toEqual([]);
  });
  it('répète une direction tenue, mais jamais un bouton', () => {
    const r = new Repeater(), down = new Set(['ArrowDown']), ok = new Set(['Enter']);
    expect([0, 100, 379, 380, 450, 500].map((t) => r.step(down, t).length)).toEqual([1, 0, 0, 1, 0, 1]);
    expect([600, 1200, 5000].map((t) => r.step(ok, t).length)).toEqual([1, 0, 0]);
    r.step(new Set(), 5100);
    expect(r.step(ok, 5110)).toEqual(['Enter']);
  });
  it('garde les réglages du menu, plein écran compris', () => {
    const m = new Map<string, string>(), store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } };
    const a = new Settings(store);
    expect(a.full).toBe(false);
    Object.assign(a, { full: true, music: 0.2, sfx: 0.9 });
    a.save();
    const b = new Settings(store);
    expect([b.full, b.music, b.sfx]).toEqual([true, 0.2, 0.9]);
  });
  it('a son propre morceau, lent et long', () => {
    expect(MUSIC.titre!.bpm).toBeLessThan(80);
    expect((unroll(MUSIC.titre!).length * 240) / MUSIC.titre!.bpm).toBeGreaterThan(150);
  });
});
