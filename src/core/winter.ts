import * as exact from './exact';
import type { HitDef } from '../data/schemas';
import { call, prize, type Stand, WAGERED } from './events';
import { SLIDE, type World } from './world';
import type { Zone } from './zone';

/** Événements des Neiges : boule géante à faire rouler, feu de camp à défendre, course contre un pingouin. */
type Point = { x: number; y: number };

/** `r` grossit en roulant, `cracks` compte les murs heurtés, `eaten` les monstres emportés. */
export interface Snowball extends Point { px: number; py: number; vx: number; vy: number; r: number; turn: number; cracks: number; eaten: number; knocked: number; seen: Set<number> }
/** `heat` va de 1 à 0 et donne aussi le rayon du cercle de chaleur. */
export interface Camp extends Stand { heat: number; left: number; t: number; wave: number }
/** `count` : compte à rebours, `leg` : prochain point du tracé, `dizzy` et `wary` : bousculé, puis sur ses gardes. */
export interface Race extends Stand { track: Point[]; end: Point; runner: Point & { px: number; py: number; hop: number; face: number }; count: number; leg: number; dizzy: number; wary: number; tries: number; left: number }

/** Repères de la boule et du coureur dans les listes de cibles déjà touchées. */
export const BALL = -7;
const RUNNER = -8;

const stand = (at: Point): Stand => ({ x: at.x, y: at.y, state: 'open', held: 0, armed: false, swallow: false });
export const wakeBall = (at: Point, r: number): Snowball => ({ x: at.x, y: at.y, px: at.x, py: at.y, vx: 0, vy: 0, r, turn: 0, cracks: 0, eaten: 0, knocked: 0, seen: new Set([BALL]) });
export const wakeCamp = (at: Point): Camp => ({ ...stand(at), heat: 0, left: 0, t: 0, wave: 0 });
export const wakeRace = (track: Point[]): Race => {
  const at = track[0]!;
  return { ...stand(at), track, end: track[track.length - 1]!, runner: { ...at, px: at.x, py: at.y, hop: 0, face: 1 }, count: 0, leg: 1, dizzy: 0, wary: 0, tries: 0, left: 0 };
};

/** Tracé d'une course : le chemin le plus court vers une autre salle, réduit à ses virages. Rien si aucune salle ne convient. */
export function trackFrom(zone: Zone, from: Point, near: number, far: number): Point[] | null {
  const { map } = zone, half = zone.roomSize / 2;
  let best: Point[] | null = null, length = 0;
  for (const r of zone.rooms) {
    if (r.kind !== 'normal') continue;
    const end = { x: r.gx * zone.roomSize + half, y: r.gy * zone.roomSize + half };
    if (map.solidAt(end.x, end.y) || zone.obstacles.some((o) => exact.hypot(o.x - end.x, o.y - end.y) < o.r + 40)) continue;
    map.flowTo(end.x, end.y);
    if (!map.reachable(from.x, from.y)) continue;
    const steps: Point[] = [from];
    for (let p = map.next(from.x, from.y); p; p = map.next(p.x, p.y)) steps.push(p);
    steps[steps.length - 1] = end;
    const track = [from];
    let total = 0;
    for (let i = 0; i < steps.length - 1;) {
      let j = i + 1;
      while (j + 1 < steps.length && map.clear(steps[i]!.x, steps[i]!.y, steps[j + 1]!.x, steps[j + 1]!.y, 26)) j++;
      total += exact.hypot(steps[j]!.x - steps[i]!.x, steps[j]!.y - steps[i]!.y);
      track.push(steps[j]!);
      i = j;
    }
    if (total >= near && total <= far && total > length) { best = track; length = total; }
  }
  return best;
}

// --- Coups du héros ------------------------------------------------------------------------------

/** Un coup touche aussi la boule, qui part à l'opposé du héros, et le coureur, qui fait un tour sur lui-même. Rend vrai si la boule l'arrête. */
export function shove(w: World, x: number, y: number, range: number, hit: HitDef, seen: Set<number>, angle: number, half: number): boolean {
  const inside = (p: Point, r: number) => {
    const d = exact.hypot(p.x - x, p.y - y), turn = exact.atan2(p.y - y, p.x - x) - angle;
    return d <= range + r && (half >= Math.PI || d <= r || Math.abs(exact.atan2(exact.sin(turn), exact.cos(turn))) <= half) && w.zone!.map.clear(x, y, p.x, p.y);
  };
  const run = w.race, def = w.data.events.winter;
  if (run?.state === 'running' && run.count <= 0 && run.wary <= 0 && !seen.has(RUNNER) && inside(run.runner, 20)) {
    seen.add(RUNNER);
    run.dizzy = def.race.dizzy; run.wary = def.race.wary;
    w.events.push({ type: 'race', what: 'dizzy', x: run.runner.x, y: run.runner.y });
  }
  const b = w.ball, h = w.hero;
  if (!b || seen.has(BALL) || !inside(b, b.r)) return false;
  seen.add(BALL);
  const heavy = hit.hitstopMs > 0, a = exact.atan2(b.y - h.y, b.x - h.x), speed = heavy ? def.ball.heavy : def.ball.light;
  // Un petit coup ne freine pas une boule lancée.
  if (exact.hypot(b.vx, b.vy) < speed + 60 || exact.cos(a) * b.vx + exact.sin(a) * b.vy < 0) { b.vx = exact.cos(a) * speed; b.vy = exact.sin(a) * speed; b.seen = new Set([BALL]); }
  if (b.knocked <= 0) w.events.push({ type: 'ball', what: 'push', x: b.x, y: b.y });
  b.knocked = 0.12;
  return true;
}

/** Vitesse de la boule poussée en marchant, trop lente pour blesser. */
const NUDGE = 88;

// --- Boule géante --------------------------------------------------------------------------------

function stepBall(w: World, dt: number): void {
  const b = w.ball, def = w.data.events.winter.ball, h = w.hero;
  if (!b) return;
  b.px = b.x; b.py = b.y;
  b.knocked -= dt;
  const speed = exact.hypot(b.vx, b.vy);
  if (speed > 12) {
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.turn += (speed * dt) / b.r;
    b.r = Math.min(def.grown, b.r + def.growth * speed * dt);
    const drag = exact.exp(-(w.slippery(b.x, b.y) ? 0.15 : def.drag) * dt);
    b.vx *= drag; b.vy *= drag;
    if (speed > def.roll) {
      const source = w.source, size = (b.r - def.radius) / (def.grown - def.radius);
      w.source = 'boule_geante';
      const before = w.kills;
      if (w.strike(b.x, b.y, b.r, { damage: def.damage * (1 + size), knockback: 260, stagger: 1, fury: 0, hitstopMs: 1 }, b.seen)) w.events.push({ type: 'ball', what: 'crush', x: b.x, y: b.y });
      b.eaten += w.kills - before;
      w.source = source;
    }
  } else b.vx = b.vy = 0;
  // Murs et rochers : elle rebondit, et se fend si le choc est franc.
  const at = { x: b.x, y: b.y };
  w.collide(b, Math.min(b.r, 58));
  const nx = b.x - at.x, ny = b.y - at.y, n = exact.hypot(nx, ny);
  if (n > 0.01) {
    const into = -(b.vx * nx + b.vy * ny) / n;
    if (into > 0) {
      b.vx += (nx / n) * into * 1.6; b.vy += (ny / n) * into * 1.6;
      if (into > def.crash) {
        b.cracks++;
        w.events.push({ type: 'ball', what: 'bump', x: b.x, y: b.y });
        if (b.cracks >= def.cracks) { split(w, b); return; }
        b.seen = new Set([BALL]);
      }
    }
  }
  // À l'arrêt, on ne la traverse pas, mais on la pousse de l'épaule : elle ne bouche jamais un passage.
  if (h.dead || h.roll || speed > def.roll) return;
  const dx = h.x - b.x, dy = h.y - b.y, d = exact.hypot(dx, dy) || 1, min = b.r * 0.8 + 16;
  if (d >= min) return;
  if (h.moving && speed < NUDGE) { b.vx = (-dx / d) * NUDGE; b.vy = (-dy / d) * NUDGE; }
  h.x = b.x + (dx / d) * min; h.y = b.y + (dy / d) * min;
  w.collide(h, 16);
}

function split(w: World, b: Snowball): void {
  const def = w.data.events.winter.ball;
  w.ball = null;
  w.events.push({ type: 'ball', what: 'split', x: b.x, y: b.y });
  w.burst(b.x, b.y, def.blast.radius, def.blast.damage, 320, 'boule_geante', 1.2);
  prize(w, b, { ...def.prize, items: def.prize.items + Math.min(def.bonus, Math.floor(b.eaten / 2)) });
}

// --- Feu de camp ---------------------------------------------------------------------------------

export const warmth = (w: World, c: Camp) => { const { small, large } = w.data.events.winter.camp; return small + (large - small) * c.heat; };

export function light(w: World, c: Camp): void {
  const def = w.data.events.winter.camp;
  Object.assign(c, { state: 'running', heat: 1, left: def.seconds, t: 1.2, wave: 0 });
  w.events.push({ type: 'camp', what: 'lit', x: c.x, y: c.y });
}

/** Le feu baisse sans cesse et chaque monstre vaincu le ravive. Hors du cercle, le blizzard ralentit le héros. */
function stepCamp(w: World, dt: number): void {
  const c = w.camp, def = w.data.events.winter.camp, h = w.hero;
  if (!c) return;
  const inside = exact.hypot(h.x - c.x, h.y - c.y) < warmth(w, c);
  if (c.state === 'won' && inside) h.chilled = 0;
  if (c.state !== 'running') return;
  c.left -= dt;
  c.heat -= dt / def.burn;
  if (inside) {
    h.chilled = 0;
    h.life = Math.min(w.stats.life, h.life + w.stats.life * def.regen * dt);
  } else h.chilled = Math.max(h.chilled, 0.3);
  if (c.heat <= 0) { quench(w, c); return; }
  const foes = w.enemies.filter((e) => e.alive && e.pack === WAGERED).length;
  if (c.left <= 0) {
    c.state = 'won'; c.heat = 1;
    // Le blizzard emporte ceux qui restent.
    for (const e of w.enemies) if (e.pack === WAGERED && e.alive) { e.alive = false; w.events.push({ type: 'kill', id: e.id, kind: e.kind, vx: 0, vy: 0, x: e.x, y: e.y }); }
    h.lifeCharges = h.manaCharges = w.character.flaskMax;
    w.events.push({ type: 'camp', what: 'won', x: c.x, y: c.y });
    prize(w, c, def.prize);
    return;
  }
  c.t -= dt;
  // La vague suivante arrive à l'heure, ou plus tôt si le terrain est vide.
  const early = c.wave > 0 && foes === 0 && c.t < def.every - 2.5;
  if (c.left < def.last || foes >= def.crowd || (c.t > 0 && !early)) return;
  c.t = def.every;
  c.wave++;
  call(w, c, Array.from({ length: def.pack + Math.floor(w.level / def.more) }, () => w.rng.pick(def.kinds)), 0);
  w.events.push({ type: 'camp', what: 'wave', x: c.x, y: c.y });
}

/** Un monstre vaincu pendant le blizzard ravive le feu. */
export function stoke(w: World): void {
  const c = w.camp;
  if (c?.state !== 'running') return;
  c.heat = Math.min(1, c.heat + w.data.events.winter.camp.kill);
  w.events.push({ type: 'camp', what: 'stoked', x: c.x, y: c.y });
}

function quench(w: World, c: Camp): void {
  c.state = 'lost'; c.heat = 0;
  for (const e of w.enemies) if (e.pack === WAGERED && e.state === 'approach' && !w.hero.dead) e.cooldown = Math.max(e.cooldown, 0.6);
  w.events.push({ type: 'camp', what: 'lost', x: c.x, y: c.y });
}

// --- Course --------------------------------------------------------------------------------------

export function line(w: World, r: Race): void {
  Object.assign(r, { state: 'running', count: w.data.events.winter.race.count, leg: 1, dizzy: 0, wary: 0, left: 0 });
  r.tries++;
  w.events.push({ type: 'race', what: 'ready', x: r.x, y: r.y });
}

/** Le pingouin suit le tracé, un peu plus vite que le pas du héros : il faut rouler, glisser et couper les virages. */
function stepRace(w: World, dt: number): void {
  const r = w.race, def = w.data.events.winter.race, h = w.hero;
  if (!r) return;
  const p = r.runner;
  p.px = p.x; p.py = p.y;
  if (r.state !== 'running') return;
  if (r.count > 0) {
    // Pas de faux départ : le héros reste derrière la ligne.
    const dx = h.x - r.x, dy = h.y - r.y, d = exact.hypot(dx, dy) || 1;
    if (d > def.pen) { h.x = r.x + (dx / d) * def.pen; h.y = r.y + (dy / d) * def.pen; w.collide(h, 16); }
    const before = Math.ceil(r.count);
    r.count -= dt;
    if (r.count <= 0) w.events.push({ type: 'race', what: 'go', x: r.x, y: r.y });
    else if (Math.ceil(r.count) < before) w.events.push({ type: 'race', what: 'ready', x: r.x, y: r.y });
    return;
  }
  if (exact.hypot(h.x - r.end.x, h.y - r.end.y) < def.finish) {
    r.state = 'won';
    w.events.push({ type: 'race', what: 'won', x: r.end.x, y: r.end.y });
    prize(w, r.end, { ...def.prize, gem: r.tries === 1 ? 1 : def.prize.gem });
    return;
  }
  r.wary -= dt;
  if (r.dizzy > 0) { r.dizzy -= dt; return; }
  let go = w.character.hero.speed * w.stats.moveSpeed * def.pace * (w.slippery(p.x, p.y) ? SLIDE.speed : 1) * dt;
  r.left += dt;
  while (go > 0 && r.leg < r.track.length) {
    const to = r.track[r.leg]!, dx = to.x - p.x, dy = to.y - p.y, d = exact.hypot(dx, dy);
    if (Math.abs(dx - dy) > 4) p.face = dx - dy >= 0 ? 1 : -1;
    if (d <= go) { p.x = to.x; p.y = to.y; go -= d; r.leg++; continue; }
    p.x += (dx / d) * go; p.y += (dy / d) * go; go = 0;
  }
  // Il saute par-dessus les rochers.
  p.hop = Math.max(0, ...w.obstacles.map((o) => 1 - exact.hypot(o.x - p.x, o.y - p.y) / (o.r + 34)));
  if (r.leg >= r.track.length) beaten(w, r);
}

/** Course perdue : il retourne au départ et propose une revanche, tant qu'il en reste. */
function beaten(w: World, r: Race): void {
  w.events.push({ type: 'race', what: 'lost', x: r.runner.x, y: r.runner.y });
  if (r.tries >= w.data.events.winter.race.tries) { r.state = 'lost'; return; }
  r.state = 'open'; r.armed = false;
  Object.assign(r.runner, { x: r.x, y: r.y, px: r.x, py: r.y, hop: 0 });
}

export function stepWinter(w: World, dt: number): void {
  stepBall(w, dt);
  if (w.hero.dead) return;
  stepCamp(w, dt);
  stepRace(w, dt);
}

/** Une mort éteint le feu et perd la course. */
export function forfeitWinter(w: World): void {
  if (w.camp?.state === 'running') quench(w, w.camp);
  if (w.race?.state === 'running') beaten(w, w.race);
}
