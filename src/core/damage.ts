export const RESIST_CAP = 0.75;

export interface DamageInput {
  base: number;
  added?: number;
  increased?: number[];
  more?: number[];
  critMultiplier?: number;
}

/** (base + ajouts) × (1 + somme des augmentés) × produit des davantage × critique. */
export function outgoingDamage(d: DamageInput): number {
  const increased = 1 + (d.increased ?? []).reduce((a, b) => a + b, 0);
  const more = (d.more ?? []).reduce((a, b) => a * (1 + b), 1);
  return (d.base + (d.added ?? 0)) * increased * more * (d.critMultiplier ?? 1);
}

/** Armure / (armure + 10 × dégâts physiques reçus). */
export function armourReduction(armour: number, hit: number): number {
  if (armour <= 0 || hit <= 0) return 0;
  return armour / (armour + 10 * hit);
}

export function physicalTaken(hit: number, armour: number): number {
  return hit * (1 - armourReduction(armour, hit));
}

export function elementalTaken(hit: number, resist: number): number {
  return hit * (1 - Math.min(resist, RESIST_CAP));
}
