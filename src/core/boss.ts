import * as exact from './exact';
import { type BossAttack, type DamageType, FAIRNESS } from '../data/schemas';
import { stepBuoys, throwBuoys, watch, whirls } from './lifeguard';
import type { Rng } from './rng';
import type { BossState, Enemy, GameEvent, Hazard, Hero, Obstacle, Projectile } from './types';

/** Groupe des monstres appelés par un boss : ils disparaissent avec lui. */
export const ADDS = -2;
/** Au-delà de ce temps passé à poursuivre le héros, le boss passe à l'attaque suivante. */
const PATIENCE = 2.2;
/** Marge pour qu'il se cogne au rocher près duquel il sort. */
const BUMP = 14;
/** Vitesse à laquelle un boss à coquille se tourne vers le héros, en radians par seconde. */
const PIVOT = 1.9;
/** Un rocher abrite un peu plus large que lui. */
export const COVER = 1.3;

/** Ce que le boss utilise du monde. */
export interface BossArena {
  readonly hero: Hero;
  readonly rng: Rng;
  readonly enemies: Enemy[];
  readonly hazards: Hazard[];
  readonly obstacles: Obstacle[];
  readonly events: GameEvent[];
  grip(e: Enemy): number;
  hurt(damage: number, type: DamageType): void;
  collide(body: { x: number; y: number }, radius: number): void;
  /** Le héros est-il emporté par une compétence de déplacement ? */
  darting(): boolean;
  isFree(x: number, y: number, radius: number): boolean;
  fireProjectile(x: number, y: number, angle: number, speed: number, ttl: number, extra?: Partial<Projectile>): boolean;
  summon(kind: string, x: number, y: number): void;
}

export const currentAttack = (b: BossState): BossAttack | null => (b.attack === null ? null : b.def.attacks[b.attack]!);

/** Colère entre deux phases, ou sous terre : ni coups, ni effets. */
export const untouchable = (e: Enemy): boolean => (e.boss !== null && (e.boss.transition > 0 || e.boss.buried)) || e.way?.under !== undefined;

/** Part du coup qu'encaisse la coquille, pour un coup qui pousse vers (nx, ny). Renversé ou sonné, il ne se protège plus. */
export function shielded(e: Enemy, nx: number, ny: number): number {
  const b = e.boss, shell = b?.def.phases[b.phase]!.shell ?? 0;
  if (!b || shell === 0 || e.state === 'stagger' || e.state === 'broken') return 0;
  return nx * exact.cos(b.face) + ny * exact.sin(b.face) > 0.25 ? shell : 0;
}

/** Vrai si un rocher cache ce point à qui souffle depuis (x, y). L'abri s'élargit derrière le rocher. */
export function sheltered(obstacles: readonly Obstacle[], x: number, y: number, at: { x: number; y: number }): boolean {
  const dx = at.x - x, dy = at.y - y, d = exact.hypot(dx, dy) || 1;
  return obstacles.some((o) => {
    const ox = o.x - x, oy = o.y - y, far = exact.hypot(ox, oy);
    if (far >= d || far < 1) return false;
    const along = (ox * dx + oy * dy) / d;
    return along > 0 && Math.abs(ox * dy - oy * dx) / d < o.r * COVER;
  });
}

/** Avance un boss d'un pas. `damage` majore ses coups selon le niveau de la zone. */
export function stepBoss(w: BossArena, e: Enemy, damage: number, dt: number): void {
  const b = e.boss!;
  const h = w.hero;
  const phase = b.def.phases[b.phase]!;
  if (b.transition > 0) {
    b.transition -= dt;
    if (b.transition <= 0) { b.transition = 0; e.state = 'approach'; b.pause = 0.4; }
    return;
  }
  const dx = h.x - e.x, dy = h.y - e.y;
  const d = exact.hypot(dx, dy) || 1;
  switch (e.state) {
    case 'approach': {
      if (h.dead) return;
      b.pause -= dt;
      const turn = exact.atan2(dy, dx) - b.face, off = exact.atan2(exact.sin(turn), exact.cos(turn));
      b.face += Math.sign(off) * Math.min(Math.abs(off), PIVOT * dt);
      const name = phase.pattern[b.step % phase.pattern.length]!;
      const next = b.def.attacks[name]!;
      const reach = next.kind === 'slam' ? next.offset + next.radius * 0.8 : Infinity;
      if (d > e.def.radius + 70) {
        e.x += (dx / d) * e.def.speed * w.grip(e) * dt;
        e.y += (dy / d) * e.def.speed * w.grip(e) * dt;
      }
      if (b.pause > 0) break;
      const crowded = next.kind === 'summon' && w.enemies.filter((o) => o.alive && o.pack === ADDS).length + next.monsters.length > next.limit;
      if (crowded || (d > reach && b.pause < -PATIENCE)) { b.step++; b.pause = 0; break; }
      if (d > reach) break;
      b.step++;
      announce(w, e, name, damage, false);
      break;
    }
    case 'windup':
      e.t -= dt;
      if (e.t <= 0) release(w, e, damage);
      break;
    case 'active': {
      if (b.buried) { tunnel(w, e, damage, dt); return; }
      const now = currentAttack(b);
      switch (now?.kind) {
        case 'statue': watch(w, e, now, damage, dt); break;
        case 'boomerang': stepBuoys(w, e, now, damage, dt); break;
        case 'skate': case 'ricochet': skate(w, e, damage, dt); break;
        case 'spin': spin(w, e, damage, dt); break;
        case 'spotlight': pose(w, e, dt); break;
        default: charge(w, e, damage, dt);
      }
      break;
    }
    default:
      e.t -= dt;
      if (e.t <= 0) { e.state = 'approach'; b.attack = null; b.pause = phase.pause; }
  }
  if (!b.buried) w.collide(e, e.def.radius);
}

/** Début d'une attaque : tout ce qui fera mal est dessiné au sol à partir de maintenant. */
function announce(w: BossArena, e: Enemy, name: string, damage: number, again: boolean): void {
  const b = e.boss!;
  const h = w.hero;
  const a = b.def.attacks[name]!;
  const angle = exact.atan2(h.y - e.y, h.x - e.x);
  // La seconde charge d'une série part plus vite, sans jamais passer sous le minimum lisible.
  b.telegraph = again ? Math.max(FAIRNESS.minTelegraph, a.telegraph * 0.75) : a.telegraph;
  b.attack = name;
  e.state = 'windup';
  e.t = b.telegraph;
  e.angle = b.face = angle;
  b.lanes = [angle];
  const zone = (x: number, y: number, radius: number, delay = 0, inner = 0, telegraph = a.telegraph) => {
    if (a.kind === 'summon') return;
    w.hazards.push({ x, y, t: delay + telegraph, telegraph, radius, inner, damage: a.damage * damage, type: a.type });
  };
  switch (a.kind) {
    case 'skate': figure(w, e, a, angle); break;
    case 'ricochet': bounces(w, e, a, angle); w.events.push({ type: 'roll_up', x: e.x, y: e.y }); break;
    case 'blaze':
      w.events.push({ type: 'glare', x: e.x, y: e.y });
      w.hazards.push({ x: e.x, y: e.y, t: a.telegraph, telegraph: a.telegraph, radius: a.radius, inner: 0, blaze: true, damage: a.damage * damage, type: a.type });
      break;
    case 'spin': b.lanes = Array.from({ length: a.arms }, (_, i) => angle + ((i + 0.5) / a.arms) * Math.PI * 2); break;
    case 'spotlight': {
      let at = { x: h.x, y: h.y };
      for (let tries = 0; tries < 24; tries++) {
        const turn = w.rng.range(0, Math.PI * 2), x = h.x + exact.cos(turn) * a.distance, y = h.y + exact.sin(turn) * a.distance;
        if (w.isFree(x, y, 60)) { at = { x, y }; break; }
      }
      w.hazards.push({ ...at, t: a.telegraph, telegraph: a.telegraph, radius: a.outer, inner: a.inner, damage: a.damage * damage, type: a.type, light: { left: a.hold, every: a.every, speed: a.speed, toX: at.x, toY: at.y } });
      w.events.push({ type: 'spotlight', ...at });
      break;
    }
    case 'slam': zone(e.x + exact.cos(angle) * a.offset, e.y + exact.sin(angle) * a.offset, a.radius); break;
    case 'statue':
      w.hazards.push({ x: e.x, y: e.y, t: a.telegraph, telegraph: a.telegraph, radius: a.radius, inner: 0, still: { hold: a.hold }, damage: 0, type: a.type });
      break;
    case 'whirl': whirls(w, a, damage); w.events.push({ type: 'whirl', x: e.x, y: e.y }); break;
    case 'boomerang': b.lanes = Array.from({ length: a.count }, (_, i) => angle + (a.count > 1 ? (i / (a.count - 1) - 0.5) * a.spread : 0)); break;
    case 'fan': b.lanes = Array.from({ length: a.count }, (_, i) => angle + (i / (a.count - 1) - 0.5) * a.spread); break;
    case 'charge': case 'burrow': if (!again) b.charges = a.repeat; break;
    case 'rift':
      for (let i = 0; i < a.arms; i++) {
        const turn = angle + (a.arms > 1 ? (i / (a.arms - 1) - 0.5) * a.spread : 0);
        for (let far = e.def.radius + a.radius * 0.6, k = 0; far < a.length; far += a.step, k++) {
          const x = e.x + exact.cos(turn) * far, y = e.y + exact.sin(turn) * far;
          if (!w.isFree(x, y, 6)) break;
          zone(x, y, a.radius, k * a.interval);
        }
      }
      break;
    case 'sneeze':
      w.events.push({ type: 'inhale', x: e.x, y: e.y });
      w.hazards.push({ x: e.x, y: e.y, t: a.telegraph, telegraph: a.telegraph, radius: a.radius, inner: 0, screened: true, damage: a.damage * damage, type: a.type });
      break;
    case 'shelter': {
      let from = { x: h.x, y: h.y };
      for (let i = 0; i < a.count; i++) {
        let at = from;
        for (let tries = 0; tries < 24; tries++) {
          const turn = w.rng.range(0, Math.PI * 2);
          const x = from.x + exact.cos(turn) * a.distance, y = from.y + exact.sin(turn) * a.distance;
          if (w.isFree(x, y, 40)) { at = { x, y }; break; }
        }
        zone(at.x, at.y, a.outer, i * a.telegraph, a.inner);
        from = at;
      }
      break;
    }
    case 'crown':
      // D'abord l'anneau, puis le centre : le refuge change de côté.
      zone(e.x, e.y, a.outer, 0, a.inner);
      zone(e.x, e.y, a.inner, a.telegraph, 0, a.gap);
      break;
    case 'rain':
      for (let i = 0; i < a.count; i++) {
        let x = h.x, y = h.y;
        for (let tries = 0; i > 0 && tries < 12; tries++) {
          const turn = w.rng.range(0, Math.PI * 2), far = w.rng.range(60, a.spread);
          x = h.x + exact.cos(turn) * far; y = h.y + exact.sin(turn) * far;
          if (w.isFree(x, y, 10)) break;
        }
        zone(x, y, a.radius, i * a.interval);
      }
      break;
    case 'summon': break;
  }
  w.events.push({ type: 'telegraph', x: e.x, y: e.y });
}

function release(w: BossArena, e: Enemy, damage: number): void {
  const b = e.boss!;
  const a = currentAttack(b)!;
  if (a.kind === 'burrow') { if (b.buried) emerge(w, e, damage); else dive(w, e); return; }
  e.state = 'recover';
  e.t = a.recover;
  if (a.kind === 'fan') {
    for (const angle of b.lanes) w.fireProjectile(e.x, e.y, angle, a.speed, a.range / a.speed, { owner: 'enemy', radius: a.radius, damage: a.damage * damage, type: a.type });
    w.events.push({ type: 'shoot', x: e.x, y: e.y });
  } else if (a.kind === 'charge') {
    e.state = 'active';
    e.t = a.length / a.speed;
    e.struck = false;
    b.charges--;
    w.events.push({ type: 'rush', x: e.x, y: e.y });
  } else if (a.kind === 'skate' || a.kind === 'ricochet') {
    e.state = 'active';
    e.struck = false;
    w.events.push({ type: 'skate', x: e.x, y: e.y });
  } else if (a.kind === 'statue') {
    e.state = 'active';
    e.t = a.hold;
    w.events.push({ type: 'freeze_now', x: e.x, y: e.y });
  } else if (a.kind === 'boomerang') {
    e.state = 'active';
    b.tick = 0;
    b.buoys = throwBuoys(e, b.lanes);
    w.events.push({ type: 'buoys', x: e.x, y: e.y });
  } else if (a.kind === 'spin' || a.kind === 'spotlight') {
    e.state = 'active';
    e.t = a.kind === 'spin' ? a.duration : a.hold;
    b.tick = 0;
    if (a.kind === 'spin') w.events.push({ type: 'pirouette', x: e.x, y: e.y });
  } else if (a.kind === 'crown') e.t += a.gap;
  else if (a.kind === 'shelter') e.t += (a.count - 1) * a.telegraph;
  else if (a.kind === 'blaze') {
    // Il a oublié sa crème solaire.
    e.state = 'stagger';
    e.t = a.dazed + a.recover;
  } else if (a.kind === 'sneeze') {
    // Il a tout donné : c'est l'ouverture.
    e.state = 'stagger';
    e.t = a.dazed + a.recover;
    w.events.push({ type: 'sneeze', x: e.x, y: e.y });
  } else if (a.kind === 'rift') e.t += Math.floor(a.length / a.step) * a.interval * 0.5;
  else if (a.kind === 'summon') {
    a.monsters.forEach((kind, i) => {
      const turn = e.angle + ((i + 1) / (a.monsters.length + 1) - 0.5) * 3 + Math.PI;
      const p = { x: e.x + exact.cos(turn) * 120, y: e.y + exact.sin(turn) * 120 };
      w.collide(p, 20);
      w.summon(kind, p.x, p.y);
    });
    w.events.push({ type: 'roar', x: e.x, y: e.y });
  }
}

function charge(w: BossArena, e: Enemy, damage: number, dt: number): void {
  const b = e.boss!;
  const a = currentAttack(b)!;
  if (a.kind !== 'charge') return;
  const h = w.hero;
  const cos = exact.cos(e.angle), sin = exact.sin(e.angle);
  e.t -= dt;
  e.x += cos * a.speed * dt;
  e.y += sin * a.speed * dt;
  if (!e.struck && exact.hypot(h.x - e.x, h.y - e.y) <= a.width / 2) {
    e.struck = true;
    w.hurt(a.damage * damage, a.type);
  }
  const before = { x: e.x, y: e.y };
  w.collide(e, e.def.radius);
  if ((before.x - e.x) * cos + (before.y - e.y) * sin > a.speed * dt * 0.5) {
    // Elle s'assomme contre un mur ou un rocher : c'est l'ouverture à provoquer.
    e.state = 'stagger';
    e.t = a.crashStagger;
    b.charges = 0;
    w.events.push({ type: 'crash', x: e.x, y: e.y });
  } else if (e.t <= 0) {
    if (b.charges > 0 && !h.dead) announce(w, e, b.attack!, damage, true);
    else { e.state = 'recover'; e.t = a.recover; }
  }
}

/** Trace la figure : chaque trait repasse par le héros, tel qu'il est placé à l'annonce. Un mur la fait tourner, un rocher l'arrête net. */
function figure(w: BossArena, e: Enemy, a: Extract<BossAttack, { kind: 'skate' }>, angle: number): void {
  const b = e.boss!, h = w.hero;
  b.path = [];
  b.trip = false;
  let from = { x: e.x, y: e.y };
  for (let i = 0; i < a.legs && !b.trip; i++) {
    let best = from, far = 0, trip = false;
    const straight = i === 0 ? angle : exact.atan2(h.y - from.y, h.x - from.x);
    // Un trait sur deux passe par le héros ; l'autre la replace de côté. Collée à un mur, elle cherche un autre élan.
    const side = w.rng.next() < 0.5 ? 1 : -1;
    for (const turn of i === 0 ? [0] : i % 2 ? [1, -1, 1.35, -1.35, 0.7, -0.7] : [0, 0.25, -0.25, 0.6, -0.6]) {
      const run = glide(w, from, straight + turn * side, a.length, e.def.radius);
      if (run.far > far) { best = run.at; far = run.far; trip = run.trip; }
      if (far > a.length * 0.45 || trip) break;
    }
    if (far < 60 && !trip) break;
    b.path.push(best);
    b.trip = trip;
    from = best;
  }
  if (b.path.length === 0) b.path.push({ x: e.x, y: e.y });
}

/** Trajet d'une roulade en coquille : droit sur le héros, puis d'un mur à l'autre. */
function bounces(w: BossArena, e: Enemy, a: Extract<BossAttack, { kind: 'ricochet' }>, angle: number): void {
  const b = e.boss!, r = e.def.radius;
  b.path = [];
  b.trip = false;
  let from = { x: e.x, y: e.y }, left = a.length, cos = exact.cos(angle), sin = exact.sin(angle);
  for (let i = 0; i < a.legs && left > 40 && !b.trip; i++) {
    const run = glide(w, from, exact.atan2(sin, cos), left, r);
    if (run.far > 0) b.path.push(run.at);
    b.trip = run.trip;
    left -= run.far;
    from = run.at;
    // Il repart comme une bille : seul le côté qui a heurté le mur s'inverse.
    const wallX = !w.isFree(from.x + cos * 12, from.y, r), wallY = !w.isFree(from.x, from.y + sin * 12, r);
    if (wallX || !wallY) cos = -cos;
    if (wallY || !wallX) sin = -sin;
  }
  if (b.path.length === 0) b.path.push({ x: e.x, y: e.y });
}

/** Jusqu'où elle glisse tout droit, et si c'est un rocher qui l'arrête. */
function glide(w: BossArena, from: { x: number; y: number }, angle: number, length: number, radius: number): { at: { x: number; y: number }; far: number; trip: boolean } {
  const cos = exact.cos(angle), sin = exact.sin(angle);
  let at = from, far = 0;
  while (far < length) {
    const next = { x: from.x + cos * (far + 8), y: from.y + sin * (far + 8) };
    // Un rocher qu'elle touche déjà ne compte que si elle fonce dedans.
    if (w.obstacles.some((o) => { const d = exact.hypot(o.x - next.x, o.y - next.y); return d < o.r + radius * 0.75 && d < exact.hypot(o.x - at.x, o.y - at.y); })) return { at, far, trip: far > 40 };
    if (!w.isFree(next.x, next.y, radius)) break;
    at = next;
    far += 8;
  }
  return { at, far, trip: false };
}

function skate(w: BossArena, e: Enemy, damage: number, dt: number): void {
  const b = e.boss!, h = w.hero;
  const a = currentAttack(b)!;
  if (a.kind !== 'skate' && a.kind !== 'ricochet') return;
  let left = a.speed * dt;
  while (left > 0 && b.path.length > 0) {
    const to = b.path[0]!, dx = to.x - e.x, dy = to.y - e.y, d = exact.hypot(dx, dy);
    const step = Math.min(left, d);
    if (d > 0) { e.angle = b.face = exact.atan2(dy, dx); e.x += (dx / d) * step; e.y += (dy / d) * step; }
    left -= step;
    if (!e.struck && exact.hypot(h.x - e.x, h.y - e.y) <= a.width / 2) { e.struck = true; w.hurt(a.damage * damage, a.type); }
    if (step >= d - 0.01) { b.path.shift(); e.struck = false; if (b.path.length > 0) w.events.push({ type: a.kind === 'skate' ? 'skate' : 'bounce', x: e.x, y: e.y }); }
  }
  if (b.path.length > 0) return;
  if (b.trip) {
    // Les patins en l'air : c'est l'ouverture à provoquer.
    e.state = 'stagger';
    e.t = a.crashStagger;
    b.trip = false;
    w.events.push({ type: 'crash', x: e.x, y: e.y });
  } else { e.state = 'recover'; e.t = a.recover; }
}

function spin(w: BossArena, e: Enemy, damage: number, dt: number): void {
  const b = e.boss!;
  const a = currentAttack(b)!;
  if (a.kind !== 'spin') return;
  e.t -= dt;
  b.tick -= dt;
  const way = a.flip && e.t < a.duration / 2 ? -1 : 1;
  b.lanes = b.lanes.map((angle) => angle + way * a.turn * Math.PI * 2 * dt);
  if (b.tick <= 0) {
    b.tick += a.every;
    for (const angle of b.lanes) w.fireProjectile(e.x + exact.cos(angle) * e.def.radius, e.y + exact.sin(angle) * e.def.radius, angle, a.speed, a.range / a.speed, { owner: 'enemy', radius: a.radius, damage: a.damage * damage, type: a.type });
  }
  if (e.t <= 0) { e.state = 'stagger'; e.t = a.dizzy; }
}

/** Elle ne résiste pas au projecteur : elle va poser dessous, et y laisse sa garde. */
function pose(w: BossArena, e: Enemy, dt: number): void {
  const b = e.boss!, light = w.hazards.find((z) => z.light);
  e.t -= dt;
  if (light) {
    const dx = light.x - e.x, dy = light.y - e.y, d = exact.hypot(dx, dy), near = exact.hypot(w.hero.x - e.x, w.hero.y - e.y) < e.def.radius + 40;
    if (d > light.inner * 0.55 && !(near && d < light.inner)) { const step = Math.min(d, e.def.speed * 2.2 * w.grip(e) * dt); e.x += (dx / d) * step; e.y += (dy / d) * step; }
  }
  if (e.t <= 0) { e.state = 'recover'; e.t = currentAttack(b)!.recover; }
}

/** Promène le projecteur d'un point libre à l'autre. */
export function stepLight(w: Pick<BossArena, 'rng' | 'isFree'>, z: Hazard, dt: number): void {
  const l = z.light!;
  l.left -= dt;
  const dx = l.toX - z.x, dy = l.toY - z.y, d = exact.hypot(dx, dy), step = Math.min(d, l.speed * dt);
  if (d > 1) { z.x += (dx / d) * step; z.y += (dy / d) * step; return; }
  for (let tries = 0; tries < 20; tries++) {
    const turn = w.rng.range(0, Math.PI * 2), far = w.rng.range(140, 240), x = z.x + exact.cos(turn) * far, y = z.y + exact.sin(turn) * far;
    if (w.isFree(x, y, 60)) { l.toX = x; l.toY = y; return; }
  }
}

/** Il disparaît sous terre et file vers le héros. */
function dive(w: BossArena, e: Enemy): void {
  const b = e.boss!;
  const a = currentAttack(b)!;
  if (a.kind !== 'burrow') return;
  b.buried = true;
  b.charges--;
  e.state = 'active';
  e.t = a.travel;
  e.vx = e.vy = 0;
  w.events.push({ type: 'dig', x: e.x, y: e.y });
}

/** Sa motte rattrape le héros, puis s'arrête : la sortie est annoncée à cet endroit. */
function tunnel(w: BossArena, e: Enemy, damage: number, dt: number): void {
  const b = e.boss!;
  const a = currentAttack(b)!;
  if (a.kind !== 'burrow') return;
  const dx = w.hero.x - e.x, dy = w.hero.y - e.y, d = exact.hypot(dx, dy) || 1;
  const step = Math.min(d, a.speed * dt);
  e.x += (dx / d) * step;
  e.y += (dy / d) * step;
  e.t -= dt;
  if (e.t > 0 && d > 24) return;
  e.state = 'windup';
  e.t = b.telegraph = a.rise;
  w.hazards.push({ x: e.x, y: e.y, t: a.rise, telegraph: a.rise, radius: a.radius, inner: 0, damage: a.damage * damage, type: a.type });
  if (a.splash) { const n = a.splash.count, turn = w.rng.range(0, Math.PI * 2); b.lanes = Array.from({ length: n }, (_, i) => turn + (i / n) * Math.PI * 2); }
  w.events.push({ type: 'telegraph', x: e.x, y: e.y });
}

function emerge(w: BossArena, e: Enemy, damage: number): void {
  const b = e.boss!;
  const a = currentAttack(b)!;
  if (a.kind !== 'burrow') return;
  b.buried = false;
  w.events.push({ type: 'emerge', x: e.x, y: e.y });
  if (a.splash) for (const angle of b.lanes) w.fireProjectile(e.x, e.y, angle, a.splash.speed, a.splash.range / a.splash.speed, { owner: 'enemy', radius: a.splash.radius, damage: a.splash.damage * damage, type: a.type });
  // Un rocher juste au-dessus de sa tête : c'est l'ouverture à provoquer.
  if (w.obstacles.some((o) => exact.hypot(o.x - e.x, o.y - e.y) < o.r + e.def.radius + BUMP)) {
    e.state = 'stagger';
    e.t = a.crashStagger;
    b.charges = 0;
    w.events.push({ type: 'crash', x: e.x, y: e.y });
  } else if (b.charges > 0 && !w.hero.dead) announce(w, e, b.attack!, damage, true);
  else { e.state = 'recover'; e.t = a.recover; }
}
