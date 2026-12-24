import { describe, expect, it } from 'vitest';
import { DATA } from '../src/data';
import { fairnessViolations, monsterSchema } from '../src/data/schemas';

describe('données', () => {
  it('sont valides et équitables', () => {
    expect(fairnessViolations(DATA.monsters, DATA.hero.life)).toEqual([]);
  });
  it('refuse un gros coup mal annoncé', () => {
    const bad = { ...DATA.monsters.navet!, attack: { ...DATA.monsters.navet!.attack, telegraph: 0.3 } };
    expect(fairnessViolations({ bad }, DATA.hero.life)).toHaveLength(1);
  });
  it('refuse un coup non annoncé trop fort', () => {
    const bad = { ...DATA.monsters.navet!, attack: { ...DATA.monsters.navet!.attack, telegraph: 0, damage: 10 } };
    expect(fairnessViolations({ bad }, DATA.hero.life)).toHaveLength(1);
  });
  it('refuse un champ inconnu', () => {
    expect(monsterSchema.safeParse({ ...DATA.monsters.navet, typo: 1 }).success).toBe(false);
  });
});
