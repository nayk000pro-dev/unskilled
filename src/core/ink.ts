import * as exact from './exact';
import { squirt } from './holiday';
import type { HitDef, SkillDef } from '../data/schemas';
import type { Action, Combo, Minion, Rune, Storm } from './types';
import type { World } from './world';
import { untouchable } from './boss';

/**
 * L'Encrière : runes, flaques et créatures d'encre. Une zone qui éclate déclenche celles qu'elle touche :
 * c'est un combo, et chaque réaction frappe plus fort que la précédente.
 */
export const INK = {
  /** Temps entre deux réactions, majoration par réaction, réactions comptées au plus. */
  delay: 0.14, step: 0.25, cap: 4, fury: 3,
  /** Poids des coups par réaction : arrêt sur image (ms) et recul. */
  weight: { stop: 12, push: 0.25 },
  /** Une flaque qui jaillit, en multiple de ses dégâts continus. */
  eruption: 5,
  /** Une flaque toute fraîche ne réagit pas encore. */
  settle: 0.3,
  /** Petite flaque : rayon et durée. */
  small: { radius: 78, seconds: 3.5 },
  /** Trait de Plume qui traverse une flaque. */
  charged: { damage: 1.5, pierce: 2, size: 1.4 },
  /** Calligraphe : distance entre deux runes semées, leur force, le nombre de runes, l'explosion finale. */
  /** Calligraphe : majoration par réaction, au lieu de `step`. */
  bold: 0.35,
  trail: { every: 105, power: 0.6, max: 8 },
  finale: { at: 4, radius: 165, damage: 60, fury: 20 },
  /** Créature rayée par une Rature : durée, force et portée. */
  giant: { seconds: 4, damage: 1.4, reach: 1.5 },
  /** Siphon : vitesse des runes et des flaques qu'il traîne. */
  drag: 120,
  /** Ménagerie. */
  pack: { more: 2, twice: 2, power: 0.65 },
  pop: { radius: 95, damage: 26 },
  /** Un boss reste au milieu de tout : zones, créatures et réactions le touchent à coup sûr. Il y résiste. */
  boss: { more: -0.35, sources: ['rune', 'flaque', 'gribouillis', 'rature', 'encre'] as readonly string[] },
  /** Uniques. */
  ripen: { perSecond: 0.1, max: 0.8 }, guard: 0.08, chainMana: 4, rest: 8, heal: 0.02, healMana: 3, siphon: { radius: 150, damage: 55 },
};

const SIGHT = 340;
const LEASH = 520;

type Skill<K extends SkillDef['kind']> = Extract<SkillDef, { kind: K }>;

const puddle = (s: Storm): boolean => s.skill === 'flaque' && s.t > 0;
const scaled = (hit: HitDef, k: number): HitDef => ({ ...hit, damage: hit.damage * k });

/** Coup d'une réaction : plus le combo est long, plus il fige l'image et repousse. */
const chained = (hit: HitDef, k: number, combo: Combo): HitDef => {
  const extra = Math.min(INK.cap, combo.n - 1);
  return { ...hit, damage: hit.damage * k, knockback: hit.knockback * (1 + INK.weight.push * extra), hitstopMs: Math.min(80, hit.hitstopMs + INK.weight.stop * extra) };
};

/** Vrai si le point est dans une flaque d'encre. */
export const inPuddle = (w: World, x: number, y: number): boolean => w.storms.some((s) => puddle(s) && exact.hypot(s.x - x, s.y - y) < s.radius);

// --- Pose ------------------------------------------------------------------------------------

export function addRune(w: World, x: number, y: number, power = 1): void {
  const skill = w.skill('rune');
  if (skill.kind !== 'rune') return;
  w.runes.push({ x, y, t: skill.ttl, arm: skill.arm, age: 0, power, keep: false });
  const max = w.character.has('runeTrail') ? INK.trail.max : skill.max;
  if (w.runes.length > max) w.runes.shift();
  w.events.push({ type: 'rune', x, y });
}

export function addPuddle(w: World, x: number, y: number): void {
  const skill = w.skill('flaque');
  if (skill.kind !== 'storm') return;
  const { radius, seconds } = INK.small;
  w.storms.push({ x, y, px: x, py: y, vx: 0, vy: 0, t: seconds, next: 0, skill: 'flaque', radius, since: w.time });
}

export function addMinion(w: World, x: number, y: number): void {
  const skill = w.skill('gribouillis');
  if (skill.kind !== 'summon') return;
  const max = skill.max + (w.character.has('inkPack') ? INK.pack.more : 0);
  while (w.minions.length >= max) pop(w, w.minions.shift()!);
  const p = { x, y };
  w.collide(p, 12);
  w.minions.push({ id: w.newId(), ...p, px: p.x, py: p.y, t: skill.ttl, next: 0.25, lunge: 0, angle: 0, giant: 0 });
  w.events.push({ type: 'summon', ...p });
}

export function summon(w: World, a: Action): void {
  const count = w.character.has('inkPack') ? INK.pack.twice : 1;
  for (let i = 0; i < count; i++) addMinion(w, a.toX + (i - (count - 1) / 2) * 34, a.toY + (i - (count - 1) / 2) * 34);
}

// --- Combos ----------------------------------------------------------------------------------

/** Compte une réaction et renvoie sa force. */
function react(w: World, x: number, y: number, combo: Combo): number {
  const h = w.hero;
  combo.n++;
  if (combo.n >= 2) {
    w.events.push({ type: 'combo', n: combo.n, x, y });
    h.fury = Math.min(w.character.hero.furyMax, h.fury + INK.fury * w.stats.furyGain);
    if (w.character.has('chainMana')) h.mana = Math.min(w.stats.mana, h.mana + INK.chainMana);
  }
  if (combo.n === INK.finale.at && w.character.has('chainFinish')) {
    w.burst(x, y, INK.finale.radius, INK.finale.damage, 260, 'encre');
    h.fury = Math.min(w.character.hero.furyMax, h.fury + INK.finale.fury);
  }
  return 1 + (w.character.has('runeTrail') ? INK.bold : INK.step) * Math.min(INK.cap, combo.n - 1);
}

/** Met le feu aux poudres : toute zone reconnue par `touches` éclate un instant plus tard. */
export function trigger(w: World, touches: (x: number, y: number, r: number) => boolean, combo: Combo, keep = false): void {
  const rune = w.skill('rune');
  for (const r of w.runes) {
    if (r.arm > 0 || r.fuse !== undefined || r.combo === combo || rune.kind !== 'rune' || !touches(r.x, r.y, rune.radius)) continue;
    r.fuse = INK.delay; r.combo = combo; r.keep = keep;
  }
  for (const s of w.storms) {
    if (!puddle(s) || s.combo === combo || w.time - s.since < INK.settle || !touches(s.x, s.y, s.radius)) continue;
    s.combo = combo;
    w.delay(INK.delay, 'flaque', () => erupt(w, s, combo, keep));
  }
}

const spread = (w: World, x: number, y: number, radius: number, combo: Combo, keep: boolean): void =>
  trigger(w, (zx, zy, r) => exact.hypot(zx - x, zy - y) < radius + r * 0.9, combo, keep);

function erupt(w: World, s: Storm, combo: Combo, keep: boolean): void {
  const skill = w.skill('flaque');
  if (skill.kind !== 'storm') return;
  const k = react(w, s.x, s.y, combo);
  w.source = 'flaque';
  w.events.push({ type: 'blast', skill: 'flaque', x: s.x, y: s.y, radius: s.radius, chain: combo.n });
  w.strike(s.x, s.y, s.radius, chained({ ...skill.hit, damage: skill.hit.damage * INK.eruption, knockback: 200, stagger: 0.6, hitstopMs: 40 }, k, combo), new Set());
  if (!keep) s.t = 0;
  else w.delay(0.5, 'flaque', () => { delete s.combo; });
  spread(w, s.x, s.y, s.radius, combo, keep);
}

function burstRune(w: World, r: Rune, skill: Skill<'rune'>, combo: Combo): void {
  const ripe = w.character.has('runeRipen') ? 1 + Math.min(INK.ripen.max, r.age * INK.ripen.perSecond) : 1;
  const k = react(w, r.x, r.y, combo) * r.power * ripe;
  w.source = 'rune';
  w.events.push({ type: 'blast', skill: 'rune', x: r.x, y: r.y, radius: skill.radius, chain: combo.n });
  w.strike(r.x, r.y, skill.radius, chained(skill.hit, k, combo), new Set());
  spread(w, r.x, r.y, skill.radius, combo, r.keep);
}

export function stepRunes(w: World, dt: number): void {
  if (w.runes.length === 0) return;
  const skill = w.skill('rune');
  if (skill.kind !== 'rune') return;
  // La liste peut grandir pendant la boucle : un ennemi abattu laisse parfois une rune.
  for (const r of [...w.runes]) {
    r.t -= dt; r.arm -= dt; r.age += dt;
    if (r.fuse !== undefined) r.fuse -= dt;
    const lit = r.fuse !== undefined && r.fuse <= 0;
    const stepped = r.fuse === undefined && r.arm <= 0 && w.enemies.some((e) => e.alive && !untouchable(e) && e.state !== 'sleep' && exact.hypot(e.x - r.x, e.y - r.y) < skill.trigger + e.def.radius);
    if (r.t <= 0 && r.fuse === undefined) r.done = true;
    if (!lit && !stepped) continue;
    const combo = (lit && r.combo) || { n: 0 };
    r.combo = combo;
    burstRune(w, r, skill, combo);
    if (r.keep) Object.assign(r, { fuse: undefined, keep: false, arm: skill.arm, age: 0 });
    else r.done = true;
  }
  for (let i = w.runes.length - 1; i >= 0; i--) if (w.runes[i]!.done) w.runes.splice(i, 1);
}

/** Rature : la vague fait éclater les zones qu'elle raye, et grandir les créatures. */
export function crossOut(w: World, x: number, y: number, radius: number, combo: Combo): void {
  trigger(w, (zx, zy, r) => exact.hypot(zx - x, zy - y) < radius + r * 0.6, combo);
  for (const m of w.minions) {
    if (m.giant > INK.giant.seconds - 0.5 || exact.hypot(m.x - x, m.y - y) > radius + 16) continue;
    if (m.giant <= 0) w.events.push({ type: 'grow', x: m.x, y: m.y });
    m.giant = INK.giant.seconds;
    m.next = Math.min(m.next, 0.1);
  }
}

/** Siphon : il traîne les autres zones vers son centre, puis les fait éclater en se refermant. */
export function stepSiphon(w: World, s: Storm, dt: number): void {
  const pull = (z: { x: number; y: number }): void => {
    const dx = s.x - z.x, dy = s.y - z.y, d = exact.hypot(dx, dy);
    if (d < 30 || d > s.radius * 1.7) return;
    const go = Math.min(d - 30, INK.drag * dt);
    z.x += (dx / d) * go; z.y += (dy / d) * go;
  };
  w.runes.forEach(pull);
  for (const o of w.storms) if (puddle(o)) { o.px = o.x; o.py = o.y; pull(o); }
  if (s.t <= 0) spread(w, s.x, s.y, s.radius, { n: 0 }, false);
}

/** Grand Paraphe : une énorme tache, puis toutes les zones éclatent. */
export function flourish(w: World, a: Action, skill: Skill<'blot'>): void {
  const x = a.toX, y = a.toY;
  const hit = scaled(skill.hit, (skill.hit.damage + a.spent * skill.damagePerFury) / skill.hit.damage);
  w.events.push({ type: 'blast', skill: a.skill, x, y, radius: skill.radius });
  w.strike(x, y, skill.radius, hit, new Set());
  w.echo(a.skill, (power) => {
    w.events.push({ type: 'blast', skill: 'encre', x, y, radius: skill.radius });
    w.strike(x, y, skill.radius, { ...scaled(hit, power), hitstopMs: 0 }, new Set());
  });
  const combo: Combo = { n: 0 };
  trigger(w, () => true, combo, w.character.has('parapheKeep'));
  if (w.character.has('inkBurst')) for (const m of w.minions.splice(0)) pop(w, m, combo);
}

// --- Créatures -------------------------------------------------------------------------------

/** Une créature disparaît. Avec la Ménagerie, elle éclate, laisse une flaque et déclenche les zones voisines. */
function pop(w: World, m: Minion, combo: Combo = { n: 0 }): void {
  w.events.push({ type: 'fade', x: m.x, y: m.y });
  squirt(w, m);
  if (!w.character.has('inkBurst')) return;
  react(w, m.x, m.y, combo);
  w.burst(m.x, m.y, INK.pop.radius, INK.pop.damage, 140, 'encre');
  spread(w, m.x, m.y, INK.pop.radius, combo, false);
  addPuddle(w, m.x, m.y);
}

export function stepMinions(w: World, dt: number): void {
  if (w.minions.length === 0) return;
  const skill = w.skill('gribouillis');
  if (skill.kind !== 'summon') return;
  const h = w.hero;
  w.minions.forEach((m, i) => {
    m.px = m.x; m.py = m.y;
    m.t -= dt;
    m.giant = Math.max(0, m.giant - dt);
    m.lunge = Math.max(0, m.lunge - dt);
    m.next -= dt * (inPuddle(w, m.x, m.y) ? 2 : 1);
    let best: { x: number; y: number; r: number } | null = null, near = SIGHT;
    for (const e of w.enemies) {
      const d = exact.hypot(e.x - m.x, e.y - m.y);
      if (!e.alive || untouchable(e) || e.state === 'sleep' || d >= near || (w.zone && !w.zone.map.clear(m.x, m.y, e.x, e.y, 10))) continue;
      near = d; best = { x: e.x, y: e.y, r: e.def.radius };
    }
    const far = exact.hypot(h.x - m.x, h.y - m.y);
    if (far > LEASH || (!best && far > 90 && w.zone && !w.zone.map.clear(m.x, m.y, h.x, h.y, 10))) {
      // Perdue en route, elle reparaît aux pieds de l'Encrière.
      Object.assign(m, { x: h.x, y: h.y, px: h.x, py: h.y });
      return;
    }
    // Sans proie, chacune garde sa place autour d'elle.
    const turn = (i / Math.max(1, w.minions.length)) * Math.PI * 2 + 0.6;
    const goal = best ?? { x: h.x + exact.cos(turn) * 55, y: h.y + exact.sin(turn) * 55, r: 0 };
    const dx = goal.x - m.x, dy = goal.y - m.y, d = exact.hypot(dx, dy) || 1;
    const stop = best ? goal.r + 14 : 8;
    if (d > stop) {
      m.angle = exact.atan2(dy, dx);
      const go = Math.min(d - stop, skill.speed * dt);
      m.x += (dx / d) * go; m.y += (dy / d) * go;
      w.collide(m, 10);
    }
    const big = m.giant > 0, reach = skill.reach * (big ? INK.giant.reach : 1);
    if (!best || m.next > 0 || d > goal.r + reach) return;
    m.next = skill.tick;
    m.lunge = 0.18;
    m.angle = exact.atan2(dy, dx);
    w.source = 'gribouillis';
    const power = (w.character.has('inkPack') ? INK.pack.power : 1) * (big ? INK.giant.damage : 1);
    // Une géante balaie tout ce qu'elle atteint.
    w.strike(m.x, m.y, reach, scaled(skill.hit, power), new Set(), 0, Math.PI, big ? Infinity : 1);
  });
  for (const m of w.minions.filter((q) => q.t <= 0)) { w.minions.splice(w.minions.indexOf(m), 1); pop(w, m); }
}

/** Ce que l'Encrière gagne ou sème en se déplaçant. `walked` est la distance depuis le pas précédent. */
export function stepScribe(w: World, walked: number, dt: number): void {
  const h = w.hero, c = w.character;
  if (c.has('inkRest') && !h.moving && !h.roll) h.fury = Math.min(c.hero.furyMax, h.fury + INK.rest * dt);
  if (c.has('puddleHeal') && inPuddle(w, h.x, h.y)) {
    h.life = Math.min(w.stats.life, h.life + w.stats.life * INK.heal * dt);
    h.mana = Math.min(w.stats.mana, h.mana + INK.healMana * dt);
  }
  if (!c.has('runeTrail')) return;
  // Rien au calme : les runes semées loin de tout n'auraient pas de sens.
  if (!w.enemies.some((e) => e.state !== 'sleep')) return;
  w.trailed += walked;
  if (w.trailed < INK.trail.every) return;
  w.trailed = 0;
  addRune(w, h.x, h.y, INK.trail.power);
}
