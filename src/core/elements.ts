import * as exact from './exact';
import type { DamageType } from '../data/schemas';
import type { Enemy, Hero } from './types';
import { SNOW, type World } from './world';
import { untouchable } from './boss';

/** Éléments que le héros peut ajouter à ses coups. Le feu reste aux ennemis. */
export const ELEMENTS = ['cold', 'lightning', 'poison'] as const;
export type Element = (typeof ELEMENTS)[number];
export type Shares = Record<Element, number>;

/** Réglages des effets sur les ennemis. `frost` et les parts de dégâts sont comparés à la vie maximale. */
export const AILMENT = {
  /** Froid : ralentit, puis gèle quand le givre atteint cette part de la vie. Un coup lourd brise la glace, et ses éclats blessent les voisins. */
  cold: { seconds: 3, slow: 0.3, bossSlow: 0.15, frost: 0.055, frozen: 1.6, rest: 3.5, shatter: 0.8, rupture: 0.2, reach: 130, splinters: 0.35, stop: 0.09 },
  /** Foudre : l'ennemi encaisse plus. Un coup sur trois, ou sa mort, se décharge sur lui (`self`) et sur ses voisins, qui chancellent. */
  lightning: { seconds: 4, more: 0.12, bossMore: 0.08, every: 3, reach: 200, targets: 3, power: 1.5, self: 0.3, stagger: 0.35 },
  /** Poison : le coup se prolonge. Chaque nouveau coup s'ajoute à ce qui reste. */
  poison: { seconds: 4, power: 1.8, tick: 0.5, reach: 150, targets: 4 },
  /** Saignement, né des coups critiques : deux fois plus vif quand la victime se déplace. */
  bleed: { seconds: 4, tick: 0.5, moving: 2 },
};
/** Effets sur le héros. Le poison ne tue jamais, et une fiole de vie le soigne. */
export const AFFLICTION = { chill: 2.5, slow: 0.25, shock: 4, more: 0.2, poison: { seconds: 3, now: 0.6, later: 0.6 } };

export interface Ailments {
  /** Temps restants. `thaw` : répit avant de pouvoir geler de nouveau. */
  chill: number; frozen: number; thaw: number; shock: number; poisoned: number;
  /** Givre accumulé, dégâts de foudre et coups en attente de décharge, poison restant. */
  frost: number; charge: number; strikes: number; poison: number;
  next: number;
  /** Saignement restant, sa durée et sa prochaine perte. */
  blood: number; bleeding: number; drip: number;
}
export const healthy = (): Ailments => ({ chill: 0, frozen: 0, thaw: 0, shock: 0, poisoned: 0, frost: 0, charge: 0, strikes: 0, poison: 0, next: 0, blood: 0, bleeding: 0, drip: 0 });

/** Dégâts « davantage » que l'état de l'ennemi ajoute au coup. */
export function exposed(w: World, e: Enemy, heavy: boolean): number[] {
  const a = e.ail, k = 1 + w.stats.ailment;
  return [a.shock > 0 ? (e.elite ? AILMENT.lightning.bossMore : AILMENT.lightning.more) * k : 0, a.frozen > 0 && heavy ? AILMENT.cold.shatter * k : 0];
}

/** Vitesse qui reste à un ennemi refroidi. Ses annonces, elles, gardent toujours leur durée. */
export function tempo(e: Enemy): number {
  return e.ail.chill <= 0 ? 1 : 1 - (e.boss ? AILMENT.cold.bossSlow : AILMENT.cold.slow);
}

/** Applique les éléments d'un coup. `dealt` : dégâts de chaque élément, avant l'effet. */
export function afflict(w: World, e: Enemy, dealt: Shares): void {
  const a = e.ail, k = 1 + w.stats.ailment;
  if (dealt.cold > 0) chill(w, e, dealt.cold * k);
  if (dealt.lightning > 0) {
    a.shock = AILMENT.lightning.seconds;
    a.charge += dealt.lightning * k;
    if (++a.strikes >= (w.character.has('arcMore') ? 2 : AILMENT.lightning.every)) discharge(w, e);
  }
  if (dealt.poison > 0) envenom(e, dealt.poison * AILMENT.poison.power * k);
}

/** Un coup lourd brise la glace, même s'il achève : les éclats blessent et refroidissent les voisins. */
export function shatter(w: World, e: Enemy, amount: number): void {
  const c = AILMENT.cold;
  e.ail.frozen = 0;
  w.events.push({ type: 'shatter', x: e.x, y: e.y });
  w.pause(c.stop);
  for (const o of neighbours(w, e, c.reach, 6)) {
    chill(w, o, o.def.life * c.frost * 0.5);
    w.harm(o, amount * c.splinters, 'cold');
  }
}

export function chill(w: World, e: Enemy, cold: number): void {
  const a = e.ail, c = AILMENT.cold;
  if (a.chill <= 0) a.frost = 0;
  a.chill = c.seconds;
  if (a.thaw > 0 || a.frozen > 0) return;
  a.frost += cold;
  if (a.frost < e.def.life * c.frost) return;
  a.frost = 0;
  a.thaw = c.rest;
  w.events.push({ type: 'freeze', x: e.x, y: e.y });
  // Le gel venu d'une avalanche n'en appelle pas d'autre : sinon tout le groupe y passe en chaîne.
  if (w.character.has('avalanche') && w.source !== 'avalanche') { const { x, y } = e; w.delay(0.12, 'avalanche', () => w.burst(x, y, SNOW.avalanche.radius, SNOW.avalanche.damage, 60, 'avalanche')); }
  if (e.elite) {
    // Trop fort pour geler : le froid entame sa jauge de rupture.
    if (e.state !== 'broken') e.elite.rupture = Math.min(e.elite.ruptureMax - 1, e.elite.rupture + e.elite.ruptureMax * c.rupture);
    return;
  }
  a.frozen = c.frozen;
  e.state = 'stagger';
  e.t = 0.1;
  e.healTarget = null;
}

function envenom(e: Enemy, amount: number): void {
  const a = e.ail;
  if (a.poison <= 0) a.next = AILMENT.poison.tick;
  a.poison += amount;
  a.poisoned = AILMENT.poison.seconds;
}

export function wound(e: Enemy, amount: number): void {
  const a = e.ail;
  if (a.blood <= 0) a.drip = AILMENT.bleed.tick;
  a.blood += amount;
  a.bleeding = AILMENT.bleed.seconds;
}

/** Voisins réveillés les plus proches, dans l'ordre. */
function neighbours(w: World, e: Enemy, reach: number, count: number): Enemy[] {
  const far = (o: Enemy) => exact.hypot(o.x - e.x, o.y - e.y);
  return w.enemies.filter((o) => o !== e && o.alive && o.state !== 'sleep' && far(o) < reach + o.def.radius && (!w.zone || w.zone.map.sees(e.x, e.y, o.x, o.y)))
    .sort((p, q) => far(p) - far(q)).slice(0, count);
}

function discharge(w: World, e: Enemy): void {
  const a = e.ail, l = AILMENT.lightning;
  const amount = a.charge * l.power;
  a.charge = a.strikes = 0;
  w.events.push({ type: 'discharge', x: e.x, y: e.y });
  for (const o of neighbours(w, e, l.reach, w.character.has('arcMore') ? 5 : l.targets)) {
    w.events.push({ type: 'arc', x: e.x, y: e.y, toX: o.x, toY: o.y });
    o.ail.shock = l.seconds;
    // La décharge secoue, sans jamais couper une attaque annoncée.
    if (!o.elite && !o.def.steadfast && (o.state === 'approach' || o.state === 'stagger' || o.state === 'recover')) {
      o.t = o.state === 'stagger' ? Math.max(o.t, l.stagger) : l.stagger;
      o.state = 'stagger';
    }
    w.harm(o, amount, 'lightning');
  }
  w.harm(e, amount * l.self, 'lightning');
}

/** Un ennemi atteint d'un élément vient de mourir. */
export function lastBreath(w: World, e: Enemy): void {
  const a = e.ail;
  if (a.charge > 0) discharge(w, e);
  if (a.frozen > 0 && w.character.has('frostBurst')) {
    w.burst(e.x, e.y, 120, 24, 60, 'givre');
    for (const o of neighbours(w, e, 120, 12)) chill(w, o, o.def.life * AILMENT.cold.frost * 0.6);
  }
  if (a.poison > 0 && w.character.has('plague')) {
    const near = neighbours(w, e, AILMENT.poison.reach, AILMENT.poison.targets);
    for (const o of near) envenom(o, a.poison);
    if (near.length > 0) w.events.push({ type: 'plague', x: e.x, y: e.y });
  }
}

/** Fait passer le temps sur les effets d'un ennemi. Renvoie vrai s'il ne peut pas agir. */
export function stepAilments(w: World, e: Enemy, dt: number): boolean {
  const a = e.ail;
  if (a.chill > 0) a.chill -= dt;
  if (a.shock > 0) a.shock -= dt;
  if (a.thaw > 0) a.thaw -= dt;
  if (a.poison > 0 && !untouchable(e)) {
    a.next -= dt;
    if (a.next <= 0) {
      const tick = AILMENT.poison.tick;
      const part = a.poisoned <= tick ? a.poison : (a.poison * tick) / a.poisoned;
      a.next += tick;
      a.poisoned -= tick;
      a.poison = Math.max(0, a.poison - part);
      w.harm(e, part, 'poison');
      if (!e.alive) return true;
    }
  }
  if (a.blood > 0 && !untouchable(e)) {
    const b = AILMENT.bleed;
    a.drip -= dt;
    if (a.drip <= 0) {
      const moving = a.frozen <= 0 && (e.state === 'approach' || e.state === 'active');
      const part = a.bleeding <= b.tick ? a.blood : Math.min(a.blood, ((a.blood * b.tick) / a.bleeding) * (moving ? b.moving : 1));
      a.drip += b.tick;
      a.bleeding -= b.tick;
      a.blood = Math.max(0, a.blood - part);
      w.harm(e, part, 'bleed');
      if (!e.alive) return true;
    }
  }
  if (a.frozen <= 0) return false;
  a.frozen -= dt;
  return true;
}

/** Résistance du héros à un type de dégâts. */
export const RESIST = { fire: 'fireResist', cold: 'coldResist', lightning: 'lightningResist', poison: 'poisonResist' } as const;

/** Suite d'un coup élémentaire reçu par le héros. Renvoie la part qui blesse tout de suite. */
export function suffer(h: Hero, amount: number, type: DamageType): number {
  if (type === 'cold') h.chilled = AFFLICTION.chill;
  if (type === 'lightning') h.shocked = AFFLICTION.shock;
  if (type !== 'poison') return amount;
  const p = AFFLICTION.poison;
  h.poison += amount * p.later;
  h.poisoned = p.seconds;
  return amount * p.now;
}

export function stepAfflictions(h: Hero, dt: number): void {
  h.chilled = Math.max(0, h.chilled - dt);
  h.shocked = Math.max(0, h.shocked - dt);
  if (h.poison <= 0) return;
  const part = h.poisoned <= dt ? h.poison : (h.poison * dt) / h.poisoned;
  h.poison = Math.max(0, h.poison - part);
  h.poisoned = Math.max(0, h.poisoned - dt);
  if (h.life > 1) h.life = Math.max(1, h.life - part);
}
