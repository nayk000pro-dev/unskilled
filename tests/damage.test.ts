import { describe, expect, it } from 'vitest';
import { armourReduction, elementalTaken, outgoingDamage } from '../src/core/damage';

describe('formules de dégâts', () => {
  it('applique ajouts, augmentés, davantage puis critique', () => {
    const d = outgoingDamage({ base: 10, added: 5, increased: [0.2, 0.3], more: [0.1, 0.5], critMultiplier: 2 });
    expect(d).toBeCloseTo(15 * 1.5 * 1.1 * 1.5 * 2);
  });
  it("réduit moins les gros coups avec l'armure", () => {
    expect(armourReduction(100, 10)).toBeCloseTo(0.5);
    expect(armourReduction(100, 100)).toBeLessThan(armourReduction(100, 10));
    expect(armourReduction(0, 10)).toBe(0);
  });
  it('plafonne les résistances à 75 %', () => {
    expect(elementalTaken(100, 0.95)).toBeCloseTo(25);
  });
});
