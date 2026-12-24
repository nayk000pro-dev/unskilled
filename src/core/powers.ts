import * as exact from './exact';
import type { SkillDef } from '../data/schemas';
import type { Action, Enemy } from './types';
import { ADDS, untouchable } from './boss';
import type { World } from './world';
import type { GameData } from '../data';
import type { Character } from './items';
import { WAGERED } from './events';

/** Petits pouvoirs en cours. Ils servent avec tous les styles. */
export interface Sparks {
  /** Temps restant pour lancer une Riposte, renvoyer un tir, et avant le prochain renvoi. */
  riposte: number; parry: number; parryRest: number;
  /** Temps restant du ralenti de Dernière Seconde, et attente avant le suivant. */
  focus: number; focusRest: number;
  /** Pas Encore a déjà servi dans cette zone. */
  spared: boolean;
  /** Ennemis projetés qui peuvent en renverser d'autres. */
  flung: Map<number, number>;
}
export const sparks = (spared = false): Sparks => ({ riposte: 0, parry: 0, parryRest: 0, focus: 0, focusRest: 0, spared, flung: new Map() });

/** Part du temps qui s'écoule pour les ennemis. */
export const foeTime = (w: World): number => (w.gifts.focus > 0 ? w.data.powers.tuning.reflexe.slow : 1);

export function stepPowers(w: World, dt: number): void {
  const g = w.gifts, h = w.hero, t = w.data.powers.tuning;
  g.riposte = Math.max(0, g.riposte - dt); g.parryRest = Math.max(0, g.parryRest - dt); g.focus = Math.max(0, g.focus - dt); g.focusRest = Math.max(0, g.focusRest - dt);
  if (g.parry > 0 && !h.dead) {
    g.parry -= dt;
    let back = 0;
    for (const p of w.projectiles) {
      if (!p.active || p.owner !== 'enemy' || exact.hypot(p.x - h.x, p.y - h.y) > t.renvoi.reach) continue;
      const s = t.renvoi.speed;
      p.seen.clear();
      Object.assign(p, { owner: 'hero', skill: 'renvoi', vx: exact.cos(h.aim) * s, vy: exact.sin(h.aim) * s, ttl: 1, radius: Math.max(p.radius, 14), pierce: 1, hit: { damage: t.renvoi.damage, knockback: 180, stagger: 0.6, fury: 0, hitstopMs: 30 } });
      back++;
    }
    if (back > 0) { g.parry = 0; g.parryRest = t.renvoi.rest; w.events.push({ type: 'minor', id: 'renvoi', x: h.x, y: h.y }); }
  }
  for (const [id, left] of g.flung) {
    const e = w.enemies.find((q) => q.id === id);
    if (left <= dt || !e?.alive) { g.flung.delete(id); continue; }
    g.flung.set(id, left - dt);
    const o = w.enemies.find((q) => q !== e && q.alive && !untouchable(q) && q.state !== 'sleep' && exact.hypot(q.x - e.x, q.y - e.y) < q.def.radius + e.def.radius + 8);
    if (!o) continue;
    g.flung.delete(id);
    const d = exact.hypot(o.x - e.x, o.y - e.y) || 1, nx = (o.x - e.x) / d, ny = (o.y - e.y) / d, { damage, knockback, stagger } = t.quilles;
    const hit = { damage, knockback, stagger, fury: 0, hitstopMs: 0 };
    w.as('quilles', () => { w.hitEnemy(o, hit, nx, ny); if (e.alive) w.hitEnemy(e, hit, -nx, -ny); });
    w.events.push({ type: 'minor', id: 'quilles', x: (o.x + e.x) / 2, y: (o.y + e.y) / 2 });
  }
}

/** Fin d'une roulade : le prochain coup part en cercle. */
export function openRiposte(w: World): void {
  if (w.character.has('riposte')) w.gifts.riposte = w.data.powers.tuning.riposte.window;
}

/** Une attaque de base commence. */
export function onAttack(w: World): void {
  const g = w.gifts, h = w.hero, t = w.data.powers.tuning;
  if (g.riposte > 0) {
    g.riposte = 0;
    const { radius, damage, knockback, stagger } = t.riposte;
    w.events.push({ type: 'minor', id: 'riposte', x: h.x, y: h.y });
    w.burst(h.x, h.y, radius, damage, knockback, 'riposte', stagger);
  }
  if (g.parryRest <= 0 && w.character.has('renvoi')) g.parry = t.renvoi.window;
}

/** Un coup lourd envoie un petit ennemi dans les autres. */
export function fling(w: World, e: Enemy, heavy: boolean): void {
  if (heavy && !e.elite && !e.def.rooted && w.character.has('quilles')) w.gifts.flung.set(e.id, w.data.powers.tuning.quilles.seconds);
}

/** Un coup vient de passer à travers le héros. */
export function brushed(w: World): void {
  const g = w.gifts, h = w.hero;
  if (!h.roll || g.focusRest > 0 || !w.character.has('reflexe')) return;
  const t = w.data.powers.tuning.reflexe;
  g.focus = t.seconds; g.focusRest = t.rest;
  h.rollCooldown = 0;
  w.events.push({ type: 'minor', id: 'reflexe', x: h.x, y: h.y });
}

/** Le coup de trop : une fois par zone, il ne tue pas. Vrai si le héros est sauvé. */
export function spare(w: World): boolean {
  if (w.gifts.spared || !w.character.has('pas_encore')) return false;
  const h = w.hero, t = w.data.powers.tuning.pas_encore;
  w.gifts.spared = true;
  h.life = w.stats.life * t.life;
  h.invulnerable = t.invulnerable;
  w.events.push({ type: 'minor', id: 'pas_encore', x: h.x, y: h.y });
  w.burst(h.x, h.y, t.radius, t.damage, 420, 'riposte', 1.2);
  return true;
}

/** Étincelles d'un ennemi vaincu, et Don arraché à un boss. */
export function kindle(w: World, e: Enemy): void {
  const c = w.character, { enemy, elite } = w.data.powers.sparks;
  if (!c.adventure) return;
  if (e.boss) {
    if (!c.claim(e.kind)) return;
    const m = w.data.powers.majors.find((q) => q.boss === e.kind)!;
    if ('style' in m) c.arm(m.style, w.lootRng, w.level);
    w.events.push({ type: 'major', boss: e.kind, x: e.x, y: e.y });
    return;
  }
  if (e.pack === ADDS || e.pack === WAGERED || e.treasure || e.mother || !c.goal) return;
  const n = e.elite ? elite : enemy;
  w.events.push({ type: 'spark', count: n, x: e.x, y: e.y });
  for (const lesson of c.gather(n)) w.events.push({ type: 'lesson', ...lesson, x: w.hero.x, y: w.hero.y });
}

type Skill<K extends SkillDef['kind']> = Extract<SkillDef, { kind: K }>;

/** Dans sa carapace : intouchable, immobile. `spent` compte les coups encaissés. */
export function stepShell(w: World, a: Action, skill: Skill<'shell'>, dt: number): void {
  const h = w.hero;
  a.t += dt;
  if (a.phase === 'windup') {
    h.invulnerable = Math.max(h.invulnerable, 0.08);
    if (a.t < skill.duration) return;
    a.phase = 'recover'; a.t = 0;
    w.events.push({ type: 'blast', skill: a.skill, x: h.x, y: h.y, radius: skill.radius });
    w.strike(h.x, h.y, skill.radius, { ...skill.hit, damage: skill.hit.damage * (1 + skill.perHit * Math.min(skill.max, a.spent)) }, a.hit);
  } else if (a.t >= skill.recover) h.attack = null;
}

/** Tout le monde s'arrête, tirs compris. Un boss continue, mais encaisse un peu plus. */
export function blowWhistle(w: World, a: Action, skill: Skill<'whistle'>): void {
  const h = w.hero;
  for (const p of w.projectiles) if (p.active && p.owner === 'enemy' && exact.hypot(p.x - h.x, p.y - h.y) < skill.radius) p.ttl = 0;
  w.strike(h.x, h.y, skill.radius, skill.hit, a.hit);
  for (const e of w.enemies) {
    if (!e.alive || !a.hit.has(e.id)) continue;
    w.trip.stunned.set(e.id, skill.seconds);
    if (e.boss || e.state === 'broken') continue;
    e.t = e.state === 'stagger' ? Math.max(e.t, skill.seconds) : skill.seconds;
    e.state = 'stagger';
  }
  w.events.push({ type: 'trip', what: 'whistle', x: h.x, y: h.y });
}

/** Souverains dont le héros a gagné quelque chose. Les anciennes parties comptent ceux qu'elles ont dépassés sur la route. */
export function conquered(c: Character, data: GameData): string[] {
  const a = c.adventure;
  if (a) return data.powers.majors.filter((m) => ('style' in m ? a.styles.includes(m.style) : a.skills.has(m.skill))).map((m) => m.boss);
  const n = Math.floor(c.village.best / (Object.values(data.zones)[0]!.zonesPerBoss + 1));
  return data.route.start.slice(0, n).map((s) => s.boss);
}

/** Vrai dès le premier pouvoir, même mineur. */
export const gifted = (c: Character, data: GameData): boolean => !c.adventure || c.adventure.styles.length > 0 || c.adventure.minors.size > 0 || [...c.adventure.skills].some((s) => !data.powers.hero.skills.includes(s));
