import * as exact from './exact';
import type { AttackDef, HitDef } from '../data/schemas';
import type { Bomb, Champion, Enemy } from './types';
import type { World } from './world';
import { tempo } from './elements';
import { scaling } from './zone';

/** Styles des élites : chaque pouvoir (`act` dans `elites.json`) est une manœuvre à lui, la même quel que soit le monstre qui le porte. */

const say = (w: World, what: 'dash' | 'winded' | 'plate' | 'bare' | 'plated' | 'throw' | 'bomb' | 'bombBack' | 'trail', x: number, y: number, id = -1) => w.events.push({ type: 'champion', what, x, y, id });

/** Remet son style à zéro, quand le héros est tombé. */
export function resetChampion(w: World, e: Enemy): void {
  const c = e.elite;
  if (!c) return;
  if (c.dash) e.def.attack = c.dash.main;
  Object.assign(c, { dash: undefined, trail: undefined, turn: 0, regrow: undefined, plates: platesOf(w, c.mods) });
}

export const platesOf = (w: World, mods: readonly string[]): number | undefined => {
  for (const id of mods) { const act = w.data.elites.modifiers[id]!.act; if (act?.kind === 'plates') return act.count; }
  return undefined;
};
const plating = (w: World, c: Champion) => { for (const id of c.mods) { const act = w.data.elites.modifiers[id]!.act; if (act?.kind === 'plates') return act; } return null; };

/** Vrai si sa manœuvre remplace tout ce qu'il ferait d'autre à cet instant. */
export function stepChampion(w: World, e: Enemy, d: number, dt: number): boolean {
  const c = e.elite!, h = w.hero;
  if (c.dash) return stepDash(w, e, dt);
  if (e.state === 'broken' || e.state === 'stagger') { c.trail = undefined; return false; }
  const plates = plating(w, c);
  if (plates && c.regrow !== undefined && (c.regrow -= dt) <= 0) { c.regrow = undefined; c.plates = plates.count; say(w, 'plated', e.x, e.y, e.id); }
  if (c.trail) stepTrail(w, e, dt);
  e.pulse -= dt * tempo(e);
  if (e.pulse > 0 || d > 460) return false;
  const acts = c.mods.flatMap((id) => { const m = w.data.elites.modifiers[id]!; return m.act && m.act.kind !== 'plates' ? [{ act: m.act, type: m.element ?? 'physical' as const }] : []; });
  if (acts.length === 0) return false;
  // Un pouvoir à la fois, chacun son tour.
  const { act, type } = acts[(c.turn ?? 0) % acts.length]!;
  c.turn = (c.turn ?? 0) + 1;
  e.pulse = act.every * (acts.length > 1 ? 0.8 : 1);
  const damage = act.damage * scaling((w.zone && w.data.zones[w.zone.id]) || undefined, w.level).damage;
  const circle = (x: number, y: number, radius: number, inner = 0, wait = 0) => w.hazards.push({ x, y, t: act.telegraph + wait, telegraph: act.telegraph, radius, inner, damage, type });
  const warn = (x: number, y: number) => w.events.push({ type: 'telegraph', x, y });
  switch (act.kind) {
    case 'zigzag': {
      if (e.state !== 'approach' || e.def.rooted) { e.pulse = 0.2; return false; }
      const path: { x: number; y: number }[] = [];
      let from = { x: e.x, y: e.y }, a = exact.atan2(h.y - e.y, h.x - e.x);
      for (let i = 0; i < act.legs; i++) {
        // Tout droit sur le héros, puis des zigzags qui repassent près de lui.
        if (i > 0) a = exact.atan2(h.y - from.y, h.x - from.x) + (i % 2 ? 0.5 : -0.5) * (e.id % 2 ? 1 : -1);
        let l = act.length;
        while (l > 60 && !free(w, from, a, l, e.def.radius)) l -= 30;
        if (!free(w, from, a, l, e.def.radius)) break;
        from = { x: from.x + exact.cos(a) * l, y: from.y + exact.sin(a) * l };
        path.push(from);
      }
      if (path.length === 0) { e.pulse = 0.5; return false; }
      const attack: AttackDef = { kind: 'charge', type, triggerRange: 1, telegraph: act.telegraph, recover: act.winded, cooldown: 1, damage, length: act.length, width: act.width, speed: act.speed, crashStagger: 1 };
      c.dash = { path, from: { x: e.x, y: e.y }, leg: 0, main: e.def.attack, hit: -1 };
      e.def = { ...e.def, attack };
      e.state = 'windup'; e.t = act.telegraph;
      e.angle = exact.atan2(path[0]!.y - e.y, path[0]!.x - e.x);
      warn(e.x, e.y);
      return true;
    }
    case 'bombs':
      for (let i = 0; i < act.count; i++) {
        // De part et d'autre du héros, jamais dans un mur.
        const a = exact.atan2(h.y - e.y, h.x - e.x) + (i - (act.count - 1) / 2) * 1.1, far = Math.max(90, Math.min(d, 260));
        const to = { x: e.x + exact.cos(a) * far, y: e.y + exact.sin(a) * far };
        if (!w.isFree(to.x, to.y, 16)) { to.x = e.x + exact.cos(a) * 60; to.y = e.y + exact.sin(a) * 60; }
        w.collide(to, 16);
        w.bombs.push({ id: w.newId(), x: e.x, y: e.y, px: e.x, py: e.y, toX: to.x, toY: to.y, air: BOMB.air, t: act.telegraph + BOMB.air, telegraph: act.telegraph, vx: 0, vy: 0, radius: act.radius, damage, share: act.share, sent: false, pushed: 0 });
      }
      say(w, 'throw', e.x, e.y, e.id);
      return false;
    case 'rings':
      // Dehors, puis dedans : l'anneau n'apparaît qu'au premier éclat, pour ne montrer qu'un danger à la fois.
      circle(e.x, e.y, act.radius);
      w.hazards.push({ x: e.x, y: e.y, t: act.telegraph + act.gap, telegraph: act.gap, radius: act.outer, inner: act.radius * 0.92, damage, type });
      warn(e.x, e.y);
      return false;
    case 'web': {
      const pals = w.enemies.filter((o) => o !== e && o.alive && !o.hidden && !o.way?.on && o.way?.under === undefined && o.state !== 'sleep' && o.state !== 'stagger' && exact.hypot(o.x - e.x, o.y - e.y) < act.reach && (!w.zone || w.zone.map.sees(e.x, e.y, o.x, o.y)))
        .sort((p, q) => exact.hypot(p.x - h.x, p.y - h.y) - exact.hypot(q.x - h.x, q.y - h.y)).slice(0, act.links);
      for (const to of pals) w.hazards.push({ x: e.x, y: e.y, t: act.telegraph, telegraph: act.telegraph, radius: 0, inner: 0, damage, type, arc: { x: to.x, y: to.y, width: act.width, left: act.live, from: e, to } });
      // Sans personne à qui se relier, il fait tomber la foudre.
      if (pals.length === 0) for (let i = 0; i < 3; i++) {
        const a = w.rng.range(0, Math.PI * 2), far = i === 0 ? 0 : w.rng.range(75, 150), x = h.x + exact.cos(a) * far, y = h.y + exact.sin(a) * far;
        if (i === 0 || w.isFree(x, y, 10)) circle(x, y, 62, 0, i * 0.12);
      }
      warn(e.x, e.y);
      return false;
    }
    case 'trail':
      if (e.def.rooted) { circle(e.x, e.y, act.radius * 2.4); return false; }
      c.trail = { left: act.seconds, next: 0, speed: act.speed, step: act.step, radius: act.radius, telegraph: act.telegraph, damage, type };
      say(w, 'trail', e.x, e.y, e.id);
      return false;
  }
}

const free = (w: World, from: { x: number; y: number }, a: number, l: number, r: number): boolean => {
  const x = from.x + exact.cos(a) * l, y = from.y + exact.sin(a) * l;
  return w.isFree(x, y, r) && (!w.zone || w.zone.map.clear(from.x, from.y, x, y, r));
};

/** Les traits annoncés d'un coup, parcourus d'un coup ; ensuite il n'a plus de souffle. */
function stepDash(w: World, e: Enemy, dt: number): boolean {
  const c = e.elite!, k = c.dash!, a = e.def.attack, h = w.hero;
  const end = () => { e.def = { ...e.def, attack: k.main }; c.dash = undefined; };
  if ((e.state !== 'windup' && e.state !== 'active') || a.kind !== 'charge') { end(); return false; }
  if (e.state === 'windup') {
    if ((e.t -= dt) > 0) return true;
    e.state = 'active';
    // Bousculé ou coincé contre un mur, il n'insiste pas.
    e.t = k.path.reduce((s, p, i) => s + exact.hypot(p.x - (k.path[i - 1] ?? e).x, p.y - (k.path[i - 1] ?? e).y), 0) / a.speed + 0.35;
    say(w, 'dash', e.x, e.y, e.id);
  }
  if ((e.t -= dt) <= 0) k.leg = k.path.length;
  let left = a.speed * dt;
  while (left > 0) {
    const to = k.path[k.leg];
    if (!to) {
      end();
      e.state = 'recover'; e.t = e.dazed = a.recover;
      say(w, 'winded', e.x, e.y, e.id);
      return true;
    }
    const l = exact.hypot(to.x - e.x, to.y - e.y), go = Math.min(l, left);
    if (l > 0.01) { e.angle = exact.atan2(to.y - e.y, to.x - e.x); e.x += ((to.x - e.x) / l) * go; e.y += ((to.y - e.y) / l) * go; }
    left -= Math.max(go, 0.01);
    if (k.hit !== k.leg && exact.hypot(h.x - e.x, h.y - e.y) <= a.width / 2) { k.hit = k.leg; w.hurt(a.damage, a.type); }
    if (l - go < 1) k.leg++;
  }
  return true;
}

/** Il court en laissant derrière lui des flaques qui éclatent. */
function stepTrail(w: World, e: Enemy, dt: number): void {
  const t = e.elite!.trail!;
  t.left -= dt; t.next -= dt;
  if (t.left <= 0) { e.elite!.trail = undefined; return; }
  if (t.next > 0) return;
  t.next = t.step;
  w.hazards.push({ x: e.x, y: e.y, t: t.telegraph, telegraph: t.telegraph, radius: t.radius, inner: 0, damage: t.damage, type: t.type });
}

/** Part des dégâts arrêtée par ses plaques. */
export function plated(w: World, e: Enemy): number {
  return e.elite?.plates ? plating(w, e.elite)?.guard ?? 0 : 0;
}

/** Un coup use une plaque, un coup lourd en casse une. La dernière tombée, il est rompu aussitôt. */
export function chip(w: World, e: Enemy, heavy: boolean): boolean {
  const c = e.elite, act = c?.plates && plating(w, c);
  if (!c || !act || !c.plates || e.state === 'broken') return false;
  const before = Math.ceil(c.plates);
  c.plates = Math.max(0, c.plates - (heavy ? 1 : act.wear));
  if (c.plates < 0.02) c.plates = 0;
  if (Math.ceil(c.plates) === before) return false;
  say(w, 'plate', e.x, e.y, e.id);
  if (c.plates > 0) return false;
  c.regrow = act.every;
  say(w, 'bare', e.x, e.y, e.id);
  return true;
}

// --- Bombes --------------------------------------------------------------------------------------

/** Temps en l'air, vitesse d'une bombe renvoyée et frottement. */
export const BOMB = { air: 0.45, light: 420, heavy: 640, drag: 1.5 };

/** Un coup du héros renvoie les bombes à sa portée. */
export function bat(w: World, x: number, y: number, range: number, hit: HitDef, angle: number, half: number): void {
  for (const b of w.bombs) {
    const dx = b.x - x, dy = b.y - y, d = exact.hypot(dx, dy);
    if (b.air > 0 || b.pushed > 0 || d > range + 20 || (half < Math.PI && d > 20 && Math.abs(exact.atan2(exact.sin(exact.atan2(dy, dx) - angle), exact.cos(exact.atan2(dy, dx) - angle))) > half)) continue;
    const a = exact.atan2(b.y - w.hero.y, b.x - w.hero.x), v = hit.hitstopMs > 0 ? BOMB.heavy : BOMB.light;
    b.vx = exact.cos(a) * v; b.vy = exact.sin(a) * v;
    b.sent = true; b.pushed = 0.2;
    say(w, 'bombBack', b.x, b.y);
  }
}

export function stepBombs(w: World, dt: number): void {
  if (w.bombs.length === 0) return;
  const h = w.hero;
  w.bombs = w.bombs.filter((b) => {
    b.px = b.x; b.py = b.y;
    b.t -= dt; b.pushed = Math.max(0, b.pushed - dt);
    if (b.air > 0) {
      const k = Math.min(1, dt / b.air);
      b.x += (b.toX - b.x) * k; b.y += (b.toY - b.y) * k; b.air -= dt;
    } else if (b.vx || b.vy) {
      const x = b.x + b.vx * dt, y = b.y + b.vy * dt, drag = exact.exp(-BOMB.drag * dt);
      b.x = x; b.y = y;
      w.collide(b, 14);
      if (Math.abs(b.x - x) > 1) b.vx = -b.vx * 0.7;
      if (Math.abs(b.y - y) > 1) b.vy = -b.vy * 0.7;
      b.vx *= drag; b.vy *= drag;
    }
    // Renvoyée, elle éclate sur le premier monstre touché.
    if (b.t > 0 && !(b.sent && w.enemies.some((e) => e.alive && !e.boss && e.state !== 'sleep' && e.way?.under === undefined && exact.hypot(e.x - b.x, e.y - b.y) < e.def.radius + 16))) return true;
    blow(w, b, h);
    return false;
  });
}

function blow(w: World, b: Bomb, h: World['hero']): void {
  say(w, 'bomb', b.x, b.y);
  w.events.push({ type: 'slam', x: b.x, y: b.y, radius: b.radius, element: 'fire' });
  // Qui la renvoie ne craint plus rien.
  if (!b.sent && exact.hypot(h.x - b.x, h.y - b.y) <= b.radius) w.hurt(b.damage, 'fire');
  if (!b.sent) return;
  for (const e of [...w.enemies]) {
    if (!e.alive || e.boss || e.treasure || e.state === 'sleep' || exact.hypot(e.x - b.x, e.y - b.y) > b.radius + e.def.radius) continue;
    if (e.elite) w.strain(e, e.elite.ruptureMax * 0.5);
    w.harm(e, e.def.life * (e.elite ? b.share * 0.3 : b.share), 'bleed');
  }
}
