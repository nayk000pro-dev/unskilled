import * as exact from './exact';
import { untouchable } from './boss';
import { covered } from './holiday';
import { parasol } from './shore';
import type { World } from './world';

/** Soleil de la Plage : au-delà de `sweat`, se rafraîchir donne un coup de fouet (`fresh`). */
export const HEAT = { sweat: 0.5, fresh: { more: 0.2, seconds: 8 } };
/** Cœur de l'Été : un rayon de soleil toutes les `every` secondes sur l'ennemi le plus coriace. */
export const SUNRAY = { every: 4, reach: 430, damage: 95, radius: 105, stagger: 0.5 };

/** À l'ombre d'un parasol, du sien, ou du chariot de glaces, ou dans une flaque de glace fondue. */
export function shaded(w: Pick<World, 'zone' | 'slush' | 'cart' | 'trip'>, at: { x: number; y: number }): boolean {
  const over = (s: { x: number; y: number; r: number }) => exact.hypot(s.x - at.x, s.y - at.y) < s.r;
  return (w.zone?.shade?.some(over) ?? false) || w.slush.some(over) || parasol(w, at) || covered(w, at);
}

/** Avance la chaleur du héros. Le coup de chaud ronge la vie sans jamais achever. */
export function stepSun(w: World, dt: number): void {
  const h = w.hero, sun = w.zone && w.data.zones[w.zone.id]?.sun;
  w.slush = w.slush.filter((s) => (s.t -= dt) > 0);
  if (h.dead) return;
  if (w.character.has('sunray')) shine(w, dt);
  if (!sun || w.peaceful) return;
  if (w.character.has('sunray') || shaded(w, h)) {
    h.heat = Math.max(0, h.heat - dt / sun.cool);
    if (h.heat > 0 || !h.sweaty) return;
    h.sweaty = false;
    h.buff = { more: Math.max(h.buff?.more ?? 0, HEAT.fresh.more), t: Math.max(h.buff?.t ?? 0, HEAT.fresh.seconds) };
    w.events.push({ type: 'fresh', x: h.x, y: h.y });
    return;
  }
  const before = h.heat;
  h.heat = Math.min(1, h.heat + dt / sun.fill);
  if (h.heat >= HEAT.sweat) h.sweaty = true;
  if (h.heat < 1) return;
  if (before < 1) w.events.push({ type: 'sunstroke', x: h.x, y: h.y });
  h.life = Math.max(Math.min(h.life, w.stats.life * sun.floor), h.life - w.stats.life * sun.burn * dt);
}

function shine(w: World, dt: number): void {
  const h = w.hero;
  h.ray = Math.max(0, h.ray - dt);
  if (h.ray > 0) return;
  const foe = w.enemies.filter((e) => e.alive && e.state !== 'sleep' && !untouchable(e) && exact.hypot(e.x - h.x, e.y - h.y) < SUNRAY.reach && (!w.zone || w.zone.map.sees(h.x, h.y, e.x, e.y))).sort((a, b) => b.life - a.life)[0];
  if (!foe) return;
  h.ray = SUNRAY.every;
  w.burst(foe.x, foe.y, SUNRAY.radius, SUNRAY.damage, 120, 'rayon', SUNRAY.stagger);
}

/** Après la canicule, le parasol qui a servi s'envole et se replante le plus loin possible des autres. */
export function replant(w: World): void {
  const h = w.hero, zone = w.zone, all = zone?.shade;
  const used = all?.find((s) => exact.hypot(s.x - h.x, s.y - h.y) < s.r);
  if (!zone || !all || !used) return;
  const from = { x: used.x, y: used.y };
  let best = from, score = 0;
  for (let i = 0; i < 40; i++) {
    const x = w.rng.range(0, zone.roomSize), y = w.rng.range(0, zone.roomSize);
    if (zone.map.solidAt(x, y) || !w.isFree(x, y, 80) || zone.obstacles.some((o) => exact.hypot(o.x - x, o.y - y) < o.r + 50)) continue;
    const far = Math.min(...all.map((s) => exact.hypot(s.x - x, s.y - y)));
    if (far > score) { score = far; best = { x, y }; }
  }
  Object.assign(used, best);
  w.events.push({ type: 'parasol', x: best.x, y: best.y, fromX: from.x, fromY: from.y });
}
