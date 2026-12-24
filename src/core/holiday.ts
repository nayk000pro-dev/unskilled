import * as exact from './exact';
import type { HitDef } from '../data/schemas';
import { untouchable } from './boss';
import { whistle } from './lifeguard';
import { TILE } from './map';
import type { Enemy, Projectile } from './types';
import type { World } from './world';

/** Butin de la Plage : parasol, tongs, ballon, geyser, flèches de palmier, poulpe, et la marée des Grandes Vacances. */
export const TRIP = {
  brolly: { seconds: 6, rest: 8, radius: 140, guard: 0.2, more: 0.3 },
  clap: { walk: 420, damage: 70, radius: 130, stagger: 1.1 },
  ball: { hops: 4, rest: 1, flight: 0.24, reach: 300, damage: 33, radius: 40 },
  geyser: { wait: 0.4, damage: 120, radius: 85, stagger: 0.7 },
  palm: { more: 0.4, reach: 420 },
  octopus: { jets: 8, damage: 30, speed: 430, seconds: 0.55 },
  tide: { skills: 3, gap: 0.35, speed: 640, reach: 470, half: 165, thick: 58, damage: 118, back: 0.5, life: 0.05 },
};

interface Point { x: number; y: number }
/** Ballon en vol d'un ennemi à l'autre. */
export interface Hop { from: Point; to: Point; id: number; t: number; left: number }
/** Front de vague : `d` avance jusqu'au bout, puis revient. */
export interface Tide extends Point { angle: number; d: number; home: boolean; seen: Set<number> }
export interface Trip { brolly: (Point & { t: number }) | null; brollyRest: number; walked: number; ballRest: number; hops: Hop[]; skills: number; skillRest: number; tides: Tide[]; /** Sifflet de Maurice : attente, puis ennemis figés. */ whistle: number; stunned: Map<number, number> }
export const pack = (): Trip => ({ brolly: null, brollyRest: 0, walked: 0, ballRest: 0, hops: [], skills: 0, skillRest: 0, tides: [], whistle: 0, stunned: new Map() });

/** Sous le parasol planté par le Bob. */
export const covered = (w: Pick<World, 'trip'>, at: Point): boolean => w.trip.brolly !== null && exact.hypot(w.trip.brolly.x - at.x, w.trip.brolly.y - at.y) < TRIP.brolly.radius;

export function rollEnds(w: World): void {
  const t = w.trip;
  if (!w.character.has('brolly') || t.brollyRest > 0) return;
  t.brollyRest = TRIP.brolly.rest;
  t.brolly = { x: w.hero.x, y: w.hero.y, t: TRIP.brolly.seconds };
  w.events.push({ type: 'trip', what: 'brolly', x: w.hero.x, y: w.hero.y });
}

/** Un coup de compétence vient de toucher. */
export function tripHit(w: World, e: Enemy, crit: boolean): void {
  const t = w.trip, c = w.character, { x, y } = e;
  if (c.has('clap') && t.walked >= TRIP.clap.walk) {
    t.walked = 0;
    w.delay(0, 'tongs', () => w.burst(x, y, TRIP.clap.radius, TRIP.clap.damage, 200, 'tongs', TRIP.clap.stagger));
  }
  if (crit && c.has('beachBall') && t.ballRest <= 0) {
    t.ballRest = TRIP.ball.rest;
    hop(w, w.hero, null, TRIP.ball.hops);
  }
  if (c.has('dashGeyser') && w.data.skills[w.source]?.kind === 'dash') w.delay(TRIP.geyser.wait, 'geyser', () => w.burst(x, y, TRIP.geyser.radius, TRIP.geyser.damage, 160, 'geyser', TRIP.geyser.stagger));
}

/** Le ballon part vers l'ennemi le plus proche, un autre si possible. */
function hop(w: World, from: Point, last: number | null, left: number): void {
  const far = (o: Enemy) => exact.hypot(o.x - from.x, o.y - from.y);
  const near = w.enemies.filter((o) => o.alive && o.state !== 'sleep' && !untouchable(o) && far(o) < TRIP.ball.reach && (!w.zone || w.zone.map.sees(from.x, from.y, o.x, o.y))).sort((a, b) => far(a) - far(b));
  const to = near.find((o) => o.id !== last) ?? near[0];
  if (to) w.trip.hops.push({ from: { x: from.x, y: from.y }, to: { x: to.x, y: to.y }, id: to.id, t: 0, left });
}

/** Une compétence, hors attaque de base : à la troisième, la mer se lève. */
export function tripSkill(w: World): void {
  const t = w.trip, h = w.hero;
  if (!w.character.has('tide') || t.skillRest > 0) return;
  t.skillRest = TRIP.tide.gap;
  if (++t.skills < TRIP.tide.skills) return;
  t.skills = 0;
  h.life = Math.min(w.stats.life, h.life + w.stats.life * TRIP.tide.life);
  t.tides.push({ x: h.x, y: h.y, angle: h.aim, d: 0, home: false, seen: new Set() });
  w.events.push({ type: 'trip', what: 'tide', x: h.x, y: h.y });
}

/** Le Poulpe en Peluche : une créature qui disparaît crache son encre tout autour. */
export function squirt(w: World, at: Point): void {
  if (!w.character.has('octopus')) return;
  const { jets, damage, speed, seconds } = TRIP.octopus;
  for (let i = 0; i < jets; i++) w.fireProjectile(at.x, at.y, (i / jets) * Math.PI * 2, speed, seconds, { owner: 'hero', skill: 'poulpe', radius: 13, pierce: 1, hit: { damage, knockback: 70, stagger: 0.3, fury: 0, hitstopMs: 0 } });
  w.events.push({ type: 'trip', what: 'squirt', x: at.x, y: at.y });
}

/** L'Arc-en-Palmier : une flèche perdue ricoche une fois vers l'ennemi le plus proche. */
export function skim(w: World, p: Projectile): boolean {
  if (p.skips <= 0 || p.pierce < 0) return false;
  const far = (o: Enemy) => exact.hypot(o.x - p.px, o.y - p.py);
  const to = w.enemies.filter((o) => o.alive && o.state !== 'sleep' && !untouchable(o) && far(o) < TRIP.palm.reach && (!w.zone || w.zone.map.sees(p.px, p.py, o.x, o.y))).sort((a, b) => far(a) - far(b))[0];
  if (!to) return false;
  p.skips--;
  const speed = exact.hypot(p.vx, p.vy), a = exact.atan2(to.y - p.py, to.x - p.px);
  Object.assign(p, { x: p.px, y: p.py, vx: exact.cos(a) * speed, vy: exact.sin(a) * speed, ttl: far(to) / speed + 0.12, hit: { ...p.hit!, damage: p.hit!.damage * (1 + TRIP.palm.more) } });
  p.seen.clear();
  w.events.push({ type: 'trip', what: 'skim', x: p.x, y: p.y });
  return true;
}

export function stepTrip(w: World, dt: number): void {
  const t = w.trip, h = w.hero;
  whistle(w, dt);
  t.brollyRest = Math.max(0, t.brollyRest - dt);
  t.ballRest = Math.max(0, t.ballRest - dt);
  t.skillRest = Math.max(0, t.skillRest - dt);
  if (t.brolly && (t.brolly.t -= dt) <= 0) t.brolly = null;
  if (w.character.has('clap')) {
    const before = t.walked;
    t.walked = Math.min(TRIP.clap.walk, t.walked + exact.hypot(h.x - h.px, h.y - h.py));
    if (before < TRIP.clap.walk && t.walked >= TRIP.clap.walk) w.events.push({ type: 'trip', what: 'ready', x: h.x, y: h.y });
  }
  for (const b of t.hops.splice(0)) {
    const e = w.enemies.find((o) => o.id === b.id && o.alive);
    if (e) { b.to.x = e.x; b.to.y = e.y; }
    b.t += dt;
    if (b.t < TRIP.ball.flight) { t.hops.push(b); continue; }
    w.burst(b.to.x, b.to.y, TRIP.ball.radius, TRIP.ball.damage, 90, 'ballon', 0.3);
    if (b.left > 1) hop(w, b.to, b.id, b.left - 1);
  }
  for (const s of t.tides) roll(w, s, dt);
  t.tides = t.tides.filter((s) => !s.home || s.d > 0);
}

/** La vague pousse à l'aller, puis ramène les ennemis en se retirant. */
function roll(w: World, s: Tide, dt: number): void {
  const def = TRIP.tide, cos = exact.cos(s.angle), sin = exact.sin(s.angle);
  s.d += def.speed * dt * (s.home ? -1 : 1);
  const blocked = w.zone?.map.solidAt(s.x + cos * (s.d + TILE / 2), s.y + sin * (s.d + TILE / 2)) ?? false;
  const hit: HitDef = { damage: def.damage * (s.home ? def.back : 1), knockback: s.home ? 120 : 230, stagger: 0.8, fury: 0, hitstopMs: 0 };
  const source = w.source;
  w.source = 'maree';
  for (const side of [-1, 0, 1]) {
    const off = side * (def.half - def.thick), x = s.x + cos * s.d - sin * off, y = s.y + sin * s.d + cos * off;
    if (w.zone && !w.zone.map.clear(s.x + cos * s.d, s.y + sin * s.d, x, y)) continue;
    // Le recul part du centre du coup : en revenant, il vient de l'arrière de la vague.
    w.strike(x, y, def.thick, hit, s.seen, 0, Math.PI, Infinity, s.home ? { x: x + cos * 200, y: y + sin * 200 } : undefined);
  }
  w.source = source;
  if (!s.home && (s.d >= def.reach || blocked)) { s.home = true; s.seen = new Set(); }
}
