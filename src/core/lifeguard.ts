import * as exact from './exact';
import type { BossAttack } from '../data/schemas';
import { type BossArena, untouchable } from './boss';
import type { Buoy, Enemy, Hazard, Hero } from './types';
import type { World } from './world';

/** Sifflet de Maurice : attente, portée, durée de l'arrêt, dégâts en plus pendant ce temps. */
export const WHISTLE = { every: 8, reach: 300, seconds: 1.5, more: 0.3 };
/** Entre deux bouées, le héros ne peut pas être touché deux fois de suite. */
const MERCY = 0.45;

type Of<K extends BossAttack['kind']> = Extract<BossAttack, { kind: K }>;

/** Vrai si le héros se déplace de lui-même. Le petit pas d'un coup et le courant ne comptent pas. */
const restless = (w: BossArena, h: Hero): boolean => h.roll !== null || h.jump !== null || w.darting() || (h.moving && exact.hypot(h.x - h.px, h.y - h.py) > 0.5);

/** « Soleil ! » : il se retourne et sanctionne le premier qui bouge. Si personne ne bouge, il en reste tout bête. */
export function watch(w: BossArena, e: Enemy, a: Of<'statue'>, damage: number, dt: number): void {
  const h = w.hero;
  e.t -= dt;
  if (!h.dead && e.t < a.hold - a.grace && h.invulnerable <= 0 && restless(w, h)) {
    w.hurt(a.damage * damage, a.type);
    w.events.push({ type: 'caught', x: h.x, y: h.y });
    e.state = 'recover';
    e.t = a.recover;
  } else if (e.t <= 0) {
    e.state = 'stagger';
    e.t = a.dazed;
    w.events.push({ type: 'unmoved', x: e.x, y: e.y });
  }
}

export function throwBuoys(e: Enemy, lanes: readonly number[]): Buoy[] {
  return lanes.map((angle) => ({ fromX: e.x, fromY: e.y, x: e.x, y: e.y, angle, d: 0, home: false }));
}

/** Les bouées filent le long de leur couloir, puis le remontent. Un mur ou un rocher les renvoie plus tôt. */
export function stepBuoys(w: BossArena, e: Enemy, a: Of<'boomerang'>, damage: number, dt: number): void {
  const b = e.boss!, h = w.hero;
  b.tick -= dt;
  b.buoys = b.buoys.filter((o) => {
    o.d += a.speed * dt * (o.home ? -1 : 1);
    o.x = o.fromX + exact.cos(o.angle) * o.d;
    o.y = o.fromY + exact.sin(o.angle) * o.d;
    if (!o.home && (o.d >= a.length || (o.d > e.def.radius && !w.isFree(o.x, o.y, 14)))) {
      o.home = true;
      w.events.push({ type: 'buoy_turn', x: o.x, y: o.y });
    }
    if (b.tick <= 0 && exact.hypot(h.x - o.x, h.y - o.y) <= a.width / 2) { b.tick = MERCY; w.hurt(a.damage * damage, a.type); }
    return !o.home || o.d > 0;
  });
  if (b.buoys.length > 0) return;
  // Trop de bouées à rattraper d'un coup : il s'emmêle.
  e.state = a.tangled > 0 ? 'stagger' : 'recover';
  e.t = a.tangled > 0 ? a.tangled : a.recover;
  if (a.tangled > 0) w.events.push({ type: 'tangled', x: e.x, y: e.y });
}

/** Pose les tourbillons autour du héros, chacun d'un côté. */
export function whirls(w: BossArena, a: Of<'whirl'>, damage: number): void {
  const h = w.hero, first = w.rng.range(0, Math.PI * 2);
  for (let i = 0; i < a.count; i++) {
    let at = { x: h.x, y: h.y };
    for (let tries = 0; tries < 24; tries++) {
      const turn = first + (i / a.count) * Math.PI * 2 + tries * 0.26, x = h.x + exact.cos(turn) * a.distance, y = h.y + exact.sin(turn) * a.distance;
      if (w.isFree(x, y, 50)) { at = { x, y }; break; }
    }
    w.hazards.push({ ...at, t: a.telegraph, telegraph: a.telegraph, radius: a.radius, inner: 0, damage: a.damage * damage, type: a.type, pull: { reach: a.reach, speed: a.pull } });
  }
}

/** Le courant entraîne le héros vers le centre. Une roulade s'en arrache. */
export function drag(w: Pick<BossArena, 'hero' | 'collide'>, z: Hazard, radius: number, dt: number): void {
  const h = w.hero, dx = z.x - h.x, dy = z.y - h.y, d = exact.hypot(dx, dy);
  if (!z.pull || h.dead || h.roll || d > z.pull.reach || d < 4) return;
  const step = Math.min(d, z.pull.speed * dt);
  h.x += (dx / d) * step;
  h.y += (dy / d) * step;
  w.collide(h, radius);
}

/** Sifflet de Maurice : le premier monstre qui prépare un coup fige tout le monde autour du héros. */
export function whistle(w: World, dt: number): void {
  const t = w.trip, h = w.hero;
  for (const [id, left] of t.stunned) { if (left - dt > 0) t.stunned.set(id, left - dt); else t.stunned.delete(id); }
  t.whistle = Math.max(0, t.whistle - dt);
  if (t.whistle > 0 || h.dead || !w.character.has('whistle')) return;
  const near = w.enemies.filter((e) => e.alive && e.state !== 'sleep' && !untouchable(e) && !e.treasure && exact.hypot(e.x - h.x, e.y - h.y) < WHISTLE.reach);
  if (!near.some((e) => e.state === 'windup')) return;
  t.whistle = WHISTLE.every;
  for (const e of near) {
    t.stunned.set(e.id, WHISTLE.seconds);
    if (e.boss || e.state === 'broken') continue;
    e.t = e.state === 'stagger' ? Math.max(e.t, WHISTLE.seconds) : WHISTLE.seconds;
    e.state = 'stagger';
  }
  w.events.push({ type: 'trip', what: 'whistle', x: h.x, y: h.y });
}
