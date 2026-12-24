import * as exact from './exact';
import type { HitDef, SkillDef } from '../data/schemas';
import { untouchable } from './boss';
import { AILMENT, chill } from './elements';
import type { Action, Enemy, Storm } from './types';
import type { World } from './world';

/**
 * La Faucheuse : elle se bat à mi-portée. Le bout de sa lame frappe plus fort et pose une ombre sur l'ennemi ;
 * la Récolte arrache ensuite toutes les ombres d'un coup.
 */
export const SHADE = {
  /** Ombres portées au plus, et leur durée. */
  max: 3, more: 5, seconds: 9,
  /** Bout de la lame : à partir de cette part de la portée, et dégâts en plus. */
  tip: { from: 0.52, damage: 0.35, skills: ['fauchage', 'derniere_heure'] as readonly string[] },
  /** Un ennemi blessé craint la Dernière Heure ; un ennemi marqué, la Ronde Macabre. */
  hour: { below: 0.35, more: 0.6 }, dance: 0.4,
  /** Récolte : part de vie rendue par ombre. */
  heal: 0.01,
  /** Main d'Outre-Ombre : durée de la traction, et part de la portée de la lame où elle dépose l'ennemi. */
  grab: { seconds: 0.2, gap: 104 },
  /** Fossoyeuse : âme libérée, et seconde récolte. */
  soul: { damage: 26, reach: 280, speed: 520, max: 24 }, again: { from: 6, delay: 0.4, power: 0.5 },
  /** Noctambule : l'ombre qui imite. */
  twin: { delay: 0.22, power: 0.4 },
  /** Uniques. */
  mana: 2, guard: 0.25, longer: { by: 1, max: 9 }, small: { radius: 84, seconds: 3 }, wave: { radius: 130, damage: 30 }, dodge: 190, frost: 3,
};

type Skill<K extends SkillDef['kind']> = Extract<SkillDef, { kind: K }>;

/** Faux lancée : elle part, s'attarde un instant, puis revient dans la main. */
export interface Scythe { x: number; y: number; px: number; py: number; angle: number; d: number; hang: number; home: boolean; again: number; power: number; seen: Set<number>; done?: boolean }
/** Double laissé par le Pas de l'Ombre, ou ombre qui imite un coup. `t` : temps avant qu'il frappe. */
export interface Double { x: number; y: number; angle: number; t: number; total: number; hits: number }
export interface Soul { x: number; y: number; px: number; py: number; target: Enemy; t: number }
interface Grab { e: Enemy; x: number; y: number; t: number }
export interface Shadows { scythes: Scythe[]; doubles: Double[]; souls: Soul[]; grabs: Grab[]; dance: { t: number; next: number; turn: number; age: number } | null }

export const shadows = (): Shadows => ({ scythes: [], doubles: [], souls: [], grabs: [], dance: null });

const reachable = (e: Enemy): boolean => e.alive && !untouchable(e) && !(e.hidden && e.state === 'sleep');
const seesIt = (w: World, x: number, y: number, e: Enemy): boolean => !w.zone || w.zone.map.sees(x, y, e.x, e.y);
const weak = (hit: HitDef, k: number): HitDef => ({ ...hit, damage: hit.damage * k });

// --- Ombres ----------------------------------------------------------------------------------

export const shadeMax = (w: World): number => (w.character.has('shadeMore') ? SHADE.more : SHADE.max);

/** Pose des ombres sur un ennemi. */
export function shade(w: World, e: Enemy, n = 1): void {
  if (!e.alive || untouchable(e)) return;
  const count = Math.min(shadeMax(w), (e.shade?.n ?? 0) + n);
  e.shade = { n: count, t: SHADE.seconds };
  w.events.push({ type: 'shade', id: e.id, n: count, x: e.x, y: e.y });
}

/** Coup de lame : au bout, il frappe plus fort. `d` va du héros au centre de l'ennemi. */
export const atTip = (source: string, d: number, range: number, half: number): boolean => half < Math.PI && SHADE.tip.skills.includes(source) && d >= range * SHADE.tip.from;

export function tipped(w: World, e: Enemy): void {
  shade(w, e, w.character.has('tipDouble') ? 2 : 1);
}

/** Majoration propre à la compétence en cours, selon l'état de l'ennemi. */
export function dread(source: string, e: Enemy): number {
  if (source === 'derniere_heure') return e.life < e.def.life * SHADE.hour.below ? SHADE.hour.more : 0;
  return source === 'ronde' && e.shade ? SHADE.dance : 0;
}

/** Ennemis à portée qui portent une ombre. */
const marked = (w: World, radius: number): Enemy[] =>
  w.enemies.filter((e) => e.shade && reachable(e) && exact.hypot(e.x - w.hero.x, e.y - w.hero.y) < radius + e.def.radius && seesIt(w, w.hero.x, w.hero.y, e));

/** Vrai s'il y a quelque chose à récolter. */
export const ripe = (w: World, radius: number): boolean => marked(w, radius).length > 0;

/** Arrache les ombres d'une liste d'ennemis : chacune est un coup de plus. */
function pluck(w: World, list: readonly Enemy[], hit: HitDef, skill: string): number {
  const h = w.hero, c = w.character;
  const taken: { e: Enemy; n: number }[] = [];
  for (const e of list) if (e.shade) { taken.push({ e, n: e.shade.n }); delete e.shade; }
  const total = taken.reduce((a, t) => a + t.n, 0);
  if (total === 0) return 0;
  const strike = (k: number): void => {
    w.source = skill;
    let landed = false;
    for (const { e, n } of taken) {
      if (!reachable(e)) continue;
      const dx = e.x - h.x, dy = e.y - h.y, d = exact.hypot(dx, dy) || 1;
      w.events.push({ type: 'reap', id: e.id, n, x: e.x, y: e.y });
      w.hitEnemy(e, weak(hit, n * k), dx / d, dy / d);
      if (e.alive && n >= SHADE.frost && c.has('reapFrost')) chill(w, e, e.def.life * AILMENT.cold.frost * 1.2 * (1 + w.stats.ailment));
      landed = true;
    }
    if (landed) w.reward(hit);
  };
  h.life = Math.min(w.stats.life, h.life + w.stats.life * SHADE.heal * total);
  if (c.has('reapMana')) h.mana = Math.min(w.stats.mana, h.mana + SHADE.mana * total);
  strike(1);
  if (total >= SHADE.again.from && c.has('doubleReap')) w.delay(SHADE.again.delay, skill, () => { w.events.push({ type: 'cast', skill: 'recolte', x: h.x, y: h.y }); strike(SHADE.again.power); });
  return total;
}

export function reap(w: World, a: Action, skill: Skill<'reap'>): void {
  w.events.push({ type: 'cast', skill: a.skill, x: w.hero.x, y: w.hero.y });
  const list = marked(w, skill.radius);
  // L'Écho reprend la récolte telle qu'elle vient d'être faite.
  const before = list.map((e) => ({ e, n: e.shade!.n }));
  pluck(w, list, skill.hit, a.skill);
  w.echo(a.skill, (power) => {
    for (const { e, n } of before) if (reachable(e)) { w.events.push({ type: 'reap', id: e.id, n, x: e.x, y: e.y }); w.hitEnemy(e, { ...weak(skill.hit, n * power), hitstopMs: 0 }, 0, 0); }
  });
}

/** Chapeau de Deuil : la Dernière Heure récolte les ombres de ceux qu'elle vient de toucher. */
export function harvestHour(w: World, seen: ReadonlySet<number>): void {
  const skill = w.skill('recolte');
  if (skill.kind === 'reap' && w.character.has('hourReap')) pluck(w, w.enemies.filter((e) => seen.has(e.id) && e.alive), skill.hit, 'recolte');
}

// --- Compétences -----------------------------------------------------------------------------

export function throwScythe(w: World, a: Action, skill: Skill<'scythe'>): void {
  const h = w.hero;
  const many = w.character.skill(a.skill).multi;
  const go = (x: number, y: number, power: number): void => {
    for (let i = 0; i < many; i++) w.shadow.scythes.push({ x, y, px: x, py: y, angle: a.angle + (i - (many - 1) / 2) * 0.36, d: 0, hang: skill.hang, home: false, again: w.character.has('scytheTwice') ? 1 : 0, power, seen: new Set() });
    w.events.push({ type: 'cast', skill: a.skill, x, y });
  };
  go(h.x, h.y, 1);
  w.echo(a.skill, (power) => go(h.x, h.y, power));
  if (!w.character.has('twinThrow')) return;
  imitate(w, h.x, h.y, a.angle);
  const { x, y } = h;
  w.delay(SHADE.twin.delay, a.skill, () => go(x, y, SHADE.twin.power));
}

/** Une ombre reprend la pose, pour l'affichage. Son coup est programmé à part. */
function imitate(w: World, x: number, y: number, angle: number): void {
  w.events.push({ type: 'twin', x, y, angle, t: SHADE.twin.delay });
}

/** Noctambule : l'ombre répète un coup de faux, un instant plus tard. */
export function twinSwing(w: World, a: Action, range: number, arcDeg: number, hit: HitDef): void {
  if (a.skill !== 'fauchage' || !w.character.has('nightTwin')) return;
  const { x, y } = w.hero;
  imitate(w, x, y, a.angle);
  w.delay(SHADE.twin.delay, a.skill, () => {
    w.events.push({ type: 'swing', skill: a.skill, power: 0, range, arcDeg, heavy: false, x, y, angle: a.angle });
    w.strike(x, y, range, { ...weak(hit, SHADE.twin.power), knockback: 0, hitstopMs: 0, fury: 0 }, new Set(), a.angle, (arcDeg * Math.PI) / 360);
  });
}

export function grasp(w: World, a: Action, skill: Skill<'grasp'>): void {
  const h = w.hero, all = w.character.has('graspAll');
  const cos = exact.cos(a.angle), sin = exact.sin(a.angle);
  const caught = w.enemies.filter((e) => {
    if (!reachable(e)) return false;
    const dx = e.x - h.x, dy = e.y - h.y, along = dx * cos + dy * sin;
    const within = all ? exact.hypot(dx, dy) < skill.distance + e.def.radius : along > 0 && along < skill.distance + e.def.radius && Math.abs(dy * cos - dx * sin) < skill.width / 2 + e.def.radius;
    return within && seesIt(w, h.x, h.y, e);
  }).sort((p, q) => exact.hypot(p.x - h.x, p.y - h.y) - exact.hypot(q.x - h.x, q.y - h.y)).slice(0, all ? skill.max * 2 : skill.max);
  w.events.push({ type: 'cast', skill: a.skill, x: h.x, y: h.y });
  if (caught.length === 0) { w.events.push({ type: 'grasp', id: 0, x: h.x + cos * skill.distance, y: h.y + sin * skill.distance }); return; }
  for (const e of caught) {
    const dx = e.x - h.x, dy = e.y - h.y, d = exact.hypot(dx, dy) || 1;
    w.events.push({ type: 'grasp', id: e.id, x: e.x, y: e.y });
    w.hitEnemy(e, skill.hit, -dx / d, -dy / d);
    if (!e.alive) continue;
    shade(w, e);
    // Un boss ne se laisse pas traîner.
    const gap = SHADE.grab.gap;
    if (!e.boss && d > gap) w.shadow.grabs.push({ e, x: h.x + (dx / d) * gap, y: h.y + (dy / d) * gap, t: SHADE.grab.seconds });
  }
  w.reward(skill.hit);
}

/** Pas de l'Ombre : le double reste sur place et fauche autour de lui. */
export function leaveDouble(w: World, x: number, y: number, skill: Skill<'fade'>): void {
  const twice = w.character.has('twinThrow');
  w.shadow.doubles.push({ x, y, angle: w.hero.aim, t: skill.delay, total: skill.delay, hits: twice ? 2 : 1 });
  if (w.character.has('stepVeil')) addVeil(w, x, y);
}

function addVeil(w: World, x: number, y: number): void {
  const { radius, seconds } = SHADE.small;
  w.storms.push({ x, y, px: x, py: y, vx: 0, vy: 0, t: seconds, next: 0.2, skill: 'voile', radius, since: w.time });
}

export const veiled = (w: World, x: number, y: number): boolean => w.storms.some((s) => s.skill === 'voile' && s.t > 0 && exact.hypot(s.x - x, s.y - y) < s.radius);

/** Le voile marque ceux qui y restent. */
export function stepVeil(w: World, s: Storm): void {
  for (const e of w.enemies) if (reachable(e) && e.state !== 'sleep' && exact.hypot(e.x - s.x, e.y - s.y) < s.radius + e.def.radius * 0.5) shade(w, e);
}

export function startDance(w: World, a: Action, skill: Skill<'orbit'>): void {
  w.shadow.dance = { t: skill.ttl, next: 0, turn: a.angle, age: 0 };
  w.events.push({ type: 'cast', skill: a.skill, x: w.hero.x, y: w.hero.y });
}

// --- Suites ----------------------------------------------------------------------------------

/** Un ennemi vient de tomber. */
export function mourn(w: World, e: Enemy): void {
  const { dance } = w.shadow, c = w.character;
  if (dance && c.has('danceLonger')) dance.t = Math.min(SHADE.longer.max, dance.t + SHADE.longer.by);
  if (!e.shade || !c.has('soulBurst') || w.shadow.souls.length >= SHADE.soul.max) return;
  let next: Enemy | null = null, best = SHADE.soul.reach;
  for (const o of w.enemies) {
    const d = exact.hypot(o.x - e.x, o.y - e.y);
    if (o === e || !reachable(o) || o.state === 'sleep' || d >= best || !seesIt(w, e.x, e.y, o)) continue;
    best = d; next = o;
  }
  if (next) w.shadow.souls.push({ x: e.x, y: e.y, px: e.x, py: e.y, target: next, t: 1.5 });
}

/** Une roulade vient d'éviter un coup (Ceinture de Fuite). */
export function sidestep(w: World): void {
  if (!w.character.has('dodgeShade')) return;
  const h = w.hero;
  for (const e of w.enemies) if (reachable(e) && e.state !== 'sleep' && exact.hypot(e.x - h.x, e.y - h.y) < SHADE.dodge) shade(w, e);
}

function stepScythes(w: World, dt: number): void {
  const list = w.shadow.scythes, skill = w.skill('faux_volante');
  if (list.length === 0 || skill.kind !== 'scythe') return;
  const h = w.hero;
  for (const s of list) {
    s.px = s.x; s.py = s.y;
    let go = skill.speed * dt;
    if (!s.home && s.d < skill.distance) {
      const x = s.x + exact.cos(s.angle) * go, y = s.y + exact.sin(s.angle) * go;
      // Un mur la renvoie plus tôt.
      if (w.isFree(x, y, 10)) { s.x = x; s.y = y; s.d += go; } else s.d = skill.distance;
    } else if (!s.home) {
      if ((s.hang -= dt) <= 0) { s.home = true; s.seen.clear(); }
    } else {
      const dx = h.x - s.x, dy = h.y - s.y, d = exact.hypot(dx, dy);
      go = Math.min(d, go * 1.15);
      if (d > 0.1) { s.x += (dx / d) * go; s.y += (dy / d) * go; }
      if (d - go < 22) {
        if (s.again-- > 0) { Object.assign(s, { home: false, d: 0, hang: skill.hang, angle: h.aim }); s.seen.clear(); }
        else {
          s.done = true;
          w.events.push({ type: 'catch', x: h.x, y: h.y });
          if (w.character.has('catchWave')) w.burst(h.x, h.y, SHADE.wave.radius, SHADE.wave.damage, 380, 'ombre');
        }
        continue;
      }
    }
    w.source = 'faux_volante';
    const before = s.home ? new Set(s.seen) : null;
    w.strike(s.x, s.y, skill.radius, weak(skill.hit, s.power), s.seen);
    // Au retour, elle marque.
    if (before) for (const id of s.seen) if (!before.has(id)) { const e = w.enemies.find((o) => o.id === id); if (e?.alive) shade(w, e); }
  }
  w.shadow.scythes = list.filter((s) => !s.done);
}

function stepDoubles(w: World, dt: number): void {
  const skill = w.skill('pas_ombre');
  if (w.shadow.doubles.length === 0 || skill.kind !== 'fade') return;
  for (const d of w.shadow.doubles) {
    if ((d.t -= dt) > 0) continue;
    d.hits--;
    d.t = d.total = 0.3;
    w.source = 'pas_ombre';
    const seen = new Set<number>();
    w.events.push({ type: 'blast', skill: 'pas_ombre', x: d.x, y: d.y, radius: skill.radius });
    w.strike(d.x, d.y, skill.radius, skill.hit, seen);
    for (const e of w.enemies) if (e.alive && seen.has(e.id)) shade(w, e);
  }
  w.shadow.doubles = w.shadow.doubles.filter((d) => d.hits > 0);
}

function stepDance(w: World, dt: number): void {
  const o = w.shadow.dance, skill = w.skill('ronde');
  if (!o || skill.kind !== 'orbit') return;
  const h = w.hero;
  o.t -= dt; o.age += dt; o.next -= dt; o.turn += dt * 5.2;
  if (o.t <= 0 || h.dead) { w.shadow.dance = null; return; }
  if (o.next > 0) return;
  o.next += skill.tick;
  w.source = 'ronde';
  // Les lames tournent à distance : tout contre elle, on est à l'abri.
  const near = new Set(w.enemies.filter((e) => exact.hypot(e.x - h.x, e.y - h.y) < skill.inner).map((e) => e.id));
  w.strike(h.x, h.y, skill.radius, skill.hit, near);
}

function stepSouls(w: World, dt: number): void {
  if (w.shadow.souls.length === 0) return;
  for (const s of w.shadow.souls) {
    s.px = s.x; s.py = s.y;
    s.t -= dt;
    const { target: e } = s, dx = e.x - s.x, dy = e.y - s.y, d = exact.hypot(dx, dy) || 1, go = SHADE.soul.speed * dt;
    if (!reachable(e)) { s.t = 0; continue; }
    if (d > go + e.def.radius) { s.x += (dx / d) * go; s.y += (dy / d) * go; continue; }
    s.t = 0;
    w.source = 'ombre';
    w.events.push({ type: 'soul', x: e.x, y: e.y });
    shade(w, e);
    w.hitEnemy(e, { damage: SHADE.soul.damage, knockback: 60, stagger: 0.2, fury: 0, hitstopMs: 0 }, dx / d, dy / d);
  }
  w.shadow.souls = w.shadow.souls.filter((s) => s.t > 0);
}

export function stepShadow(w: World, dt: number): void {
  if (w.character.hero.id !== 'faucheuse') return;
  for (const e of w.enemies) if (e.shade && (e.shade.t -= dt) <= 0) delete e.shade;
  for (const g of w.shadow.grabs) {
    const k = Math.min(1, dt / Math.max(dt, g.t));
    g.t -= dt;
    if (!g.e.alive || untouchable(g.e)) { g.t = 0; continue; }
    g.e.x += (g.x - g.e.x) * k; g.e.y += (g.y - g.e.y) * k;
    g.e.vx = g.e.vy = 0;
    w.collide(g.e, g.e.def.radius);
  }
  w.shadow.grabs = w.shadow.grabs.filter((g) => g.t > 0);
  stepScythes(w, dt);
  stepDoubles(w, dt);
  stepDance(w, dt);
  stepSouls(w, dt);
}
