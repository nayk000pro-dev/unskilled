import { describe, expect, it } from 'vitest';
import { moodOf } from '../src/core/mood';
import { Character } from '../src/core/items';
import { BAR, chord, hertz, midi, unroll } from '../src/core/score';
import { generateLair } from '../src/core/zone';
import { World } from '../src/core/world';
import { DATA, MUSIC } from '../src/data';

describe('partitions', () => {
  it('lit notes et accords', () => {
    expect([midi('A4'), midi('C4'), midi('F#5')]).toEqual([69, 60, 78]);
    expect(hertz(69)).toBe(440);
    expect(chord('Em')).toEqual([40, 43, 47]);
    expect(chord('D')).toEqual([50, 54, 57]);
  });
  it('chaque mesure est pleine, et chaque note tenue appartient à son accord', () => {
    for (const [id, score] of Object.entries(MUSIC)) {
      const bars = unroll(score);
      expect(bars.length).toBeGreaterThanOrEqual(24);
      const wrong: string[] = [];
      bars.forEach((bar, i) => {
        for (const n of bar.melody) {
          const c = bar.chords[Math.floor((n.at * bar.chords.length) / BAR)]!;
          // Sur le premier temps, ou tenue longtemps, une note étrangère à l'accord sonnerait faux.
          if ((n.at === 0 || n.length >= 6) && !c.some((k) => (k - n.midi) % 12 === 0)) wrong.push(`${id}, mesure ${i + 1}, temps ${n.at}`);
        }
      });
      expect(wrong).toEqual([]);
    }
  });
});

describe('ambiance', () => {
  it('calme, puis combat quand un ennemi réveillé est proche', () => {
    const w = new World(DATA, 1, { character: new Character(DATA) });
    w.autoWaves = false;
    expect(moodOf(w)).toBe('calm');
    const e = w.spawn('navet', 200, 0);
    e.state = 'sleep';
    expect(moodOf(w)).toBe('calm');
    e.state = 'approach';
    expect(moodOf(w)).toBe('fight');
    e.x = 3000;
    expect(moodOf(w)).toBe('calm');
  });
  it('le boss a son thème, plus vif en dernière phase', () => {
    const w = new World(DATA, 1, { zone: generateLair(DATA, 'potager', 1), level: 3, character: new Character(DATA) });
    const boss = w.enemies.find((e) => e.boss)!;
    boss.state = 'sleep';
    expect(moodOf(w)).toBe('calm');
    boss.state = 'approach';
    expect(moodOf(w)).toBe('boss');
    boss.boss!.phase = 2;
    expect(moodOf(w)).toBe('rage');
    boss.alive = false;
    expect(moodOf(w)).toBe('calm');
  });
});
