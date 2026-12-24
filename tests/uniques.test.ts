import { covered } from '../src/core/holiday';
import { describe, expect, it } from 'vitest';
import { Character, generateUnique } from '../src/core/items';
import { Rng } from '../src/core/rng';
import { chill } from '../src/core/elements';
import { addRune } from '../src/core/ink';
import { IDLE, type Commands } from '../src/core/types';
import { STEP, World } from '../src/core/world';
import { DATA } from '../src/data';
import type { Power } from '../src/data/schemas';
import { T } from '../src/i18n';

/** Arène vide avec une compétence en premier emplacement, et l'unique voulu si `on`. */
function setup(power: Power, skill: string, on: boolean): World {
  const id = Object.keys(DATA.uniques).find((k) => DATA.uniques[k]!.power === power)!;
  const c = new Character(DATA, DATA.uniques[id]!.class);
  c.assign(0, skill);
  if (on) { c.add(generateUnique(DATA, new Rng(1), 1, id)); c.equip(0); }
  const w = new World(DATA, 1, { character: c });
  w.autoWaves = false;
  w.obstacles.length = 0;
  w.hero.fury = 100;
  return w;
}
function run(w: World, seconds: number, cmd: Partial<Commands> = {}): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) w.step({ ...IDLE, aimX: 500, ...cmd });
}
const press = (w: World) => { w.step({ ...IDLE, attack: true, aimX: 500 }); w.step({ ...IDLE, aimX: 500 }); };
const blasts = (w: World) => w.events.filter((e) => e.type === 'blast' && e.skill === 'unique').length;
const cause = (w: World, skill: string) => w.events.filter((e) => e.type === 'blast' && e.skill === skill).length;
/** Un épouvantail increvable et immobile. */
const tough = (w: World, x: number, y: number) => { const e = w.spawn('epouvantail', x, y); e.def = { ...e.def, life: 90000, weight: 1e9 }; return Object.assign(e, { life: 90000, state: 'stagger', t: 99 }); };

/** Mesure un même scénario sans puis avec l'objet. */
const cases: Record<Power, { skill: string; measure: (w: World) => number; without: number | null; with: (v: number, base: number) => boolean }> = {
  splitWave: { skill: 'fendoir', without: 0, with: (v) => v === 1, measure: (w) => { press(w); run(w, 0.5); return w.projectiles.filter((p) => p.active && p.owner === 'hero').length; } },
  finisherBlast: { skill: 'taillade', without: 0, with: (v) => v === 1, measure: (w) => { run(w, 1, { attack: true }); return blasts(w); } },
  dodgeFury: {
    skill: 'taillade', without: 0, with: (v) => v === 1,
    measure: (w) => { const e = w.spawn('navet', 20, 0); e.state = 'windup'; e.t = 0.1; e.targetX = e.targetY = 0; w.step({ ...IDLE, roll: true }); run(w, 0.2); expect(w.hero.life).toBe(w.stats.life); return blasts(w); },
  },
  shoutReset: { skill: 'gueulante', without: 3, with: (v) => v === 0, measure: (w) => { w.hero.cooldowns.ruade = 4; press(w); run(w, 0.3); return Math.floor(w.hero.cooldowns.ruade!); } },
  furyHold: { skill: 'taillade', without: 88, with: (v) => v === 100, measure: (w) => { run(w, 2); return Math.round(w.hero.fury); } },
  dashReset: { skill: 'ruade', without: 3, with: (v) => v === 0, measure: (w) => { w.spawn('navet', 90, 0).life = 1; press(w); run(w, 0.6); expect(w.kills).toBe(1); return Math.floor(w.hero.cooldowns.ruade!); } },
  rollBlast: { skill: 'taillade', without: 0, with: (v) => v === 1, measure: (w) => { w.step({ ...IDLE, roll: true }); return blasts(w); } },
  spinPull: {
    skill: 'toupie', without: null, with: (v, base) => v < 85 && base > 85,
    measure: (w) => { const e = w.spawn('epouvantail', 85, 0); e.state = 'stagger'; e.t = 9; run(w, 0.6, { attack: true }); return e.x; },
  },
  bloodMagic: { skill: 'fendoir', without: 0, with: (v) => v === 1, measure: (w) => { w.hero.mana = 0; press(w); const paid = w.hero.life < w.stats.life; expect(w.hero.attack !== null).toBe(paid); return Number(paid); } },
  waveReturn: { skill: 'sillon', without: 1, with: (v) => v === 2, measure: (w) => { const e = w.spawn('epouvantail', 200, 0); e.life = e.def.life = 9999; e.state = 'stagger'; e.t = 9; press(w); run(w, 2.5); return w.events.filter((x) => x.type === 'hit').length; } },
  corpseBlast: {
    skill: 'ruade', without: 0, with: (v) => v >= 1,
    measure: (w) => { for (let i = 0; i < 12; i++) w.spawn('navet', 60 + i * 15, (i % 3) * 8).life = 1; press(w); run(w, 0.6); return blasts(w); },
  },
  wordRefund: { skill: 'dernier_mot', without: 0, with: (v) => v > 40, measure: (w) => { for (const y of [-20, 0, 20]) w.spawn('navet', 60, y).life = 1; press(w); run(w, 0.45); expect(w.kills).toBe(3); return Math.round(w.hero.fury); } },
  dashGuard: {
    skill: 'ruade', without: 2, with: (v) => v === 0,
    measure: (w) => {
      w.fireProjectile(150, 0, Math.PI, 200, 3, { owner: 'enemy', radius: 8, damage: 20 });
      press(w); run(w, 0.2); w.hurt(20, 'physical'); run(w, 1);
      return w.events.filter((e) => e.type === 'hurt').length;
    },
  },
  firstCrit: {
    skill: 'fendoir', without: 0, with: (v) => v === 1,
    measure: (w) => { w.stats.critChance = 0; const e = w.spawn('epouvantail', 60, 0); e.def = { ...e.def, life: 9000 }; e.life = 9000; press(w); run(w, 0.6); w.hero.cooldowns = {}; press(w); run(w, 0.6); const hits = w.events.filter((x) => x.type === 'hit'); expect(hits).toHaveLength(2); return hits.filter((x) => x.type === 'hit' && x.crit).length; },
  },
  barkBlast: { skill: 'taillade', without: 0, with: (v) => v === 1, measure: (w) => { w.hurt(10, 'physical'); run(w, 1); w.hurt(10, 'physical'); return blasts(w); } },
  critHaste: { skill: 'fendoir', without: null, with: (v, base) => Math.abs(base - v - 0.3) < 0.01, measure: (w) => { w.stats.critChance = 1; w.hero.cooldowns.enclume = 6; w.spawn('epouvantail', 60, 0).def.life; press(w); run(w, 0.6); return w.hero.cooldowns.enclume!; } },
  rollStun: { skill: 'taillade', without: 0, with: (v) => v === 1, measure: (w) => { const e = w.spawn('epouvantail', 60, 0); Object.assign(e, { state: 'windup', t: 9 }); w.step({ ...IDLE, roll: true, aimX: 500 }); run(w, 0.4); return Number(e.state === 'stagger'); } },
  flaskFury: { skill: 'taillade', without: 10, with: (v) => v === 100, measure: (w) => { w.hero.fury = 10; w.step({ ...IDLE, lifeFlask: true }); return Math.round(w.hero.fury); } },
  ruptureReset: {
    skill: 'fendoir', without: 5, with: (v) => v === 0,
    measure: (w) => { w.hero.cooldowns.enclume = 6; const e = w.spawn('epouvantail', 60, 0, ['vif']); e.life = e.def.life = 9000; e.elite!.ruptureMax = 1; press(w); run(w, 0.5); expect(e.state).toBe('broken'); return Math.floor(w.hero.cooldowns.enclume ?? 0); },
  },
  fifthVolley: { skill: 'tir_vif', without: 5, with: (v) => v === 9, measure: (w) => { let n = 0; const fire = w.fireProjectile.bind(w); w.fireProjectile = (...a) => { n++; return fire(...a); }; for (let i = 0; i < 5; i++) { press(w); run(w, 0.5); } return n; } },
  trapRearm: { skill: 'piege', without: 0, with: (v) => v === 1, measure: (w) => { w.step({ ...IDLE, attack: true, aimX: 100 }); run(w, 0.3); const t = w.traps[0]!; w.spawn('epouvantail', t.x, t.y); run(w, 0.6); expect(w.events.filter((e) => e.type === 'blast')).toHaveLength(1); return w.traps.length; } },
  chainMore: {
    skill: 'ricochet', without: null, with: (v, base) => v > base * 1.3,
    measure: (w) => { w.stats.critChance = 0; for (let i = 0; i < 4; i++) { const e = w.spawn('epouvantail', 120 + i * 90, 0); e.def = { ...e.def, life: 9000 }; e.life = 9000; } press(w); run(w, 1.5); const hits = w.events.flatMap((e) => (e.type === 'hit' ? [e.amount] : [])); expect(hits).toHaveLength(4); return hits.at(-1)!; },
  },
  stormFollow: { skill: 'tourbillon', without: null, with: (v, base) => v < 60 && base > 200, measure: (w) => { press(w); run(w, 2, { moveX: -1 }); const s = w.storms[0]!; return Math.hypot(s.x - w.hero.x, s.y - w.hero.y); } },
  pierceMore: {
    skill: 'perce_vent', without: null, with: (v, base) => v > base * 1.3,
    measure: (w) => { w.stats.critChance = 0; for (let i = 0; i < 4; i++) { const e = w.spawn('epouvantail', 120 + i * 80, 0); e.def = { ...e.def, life: 9000 }; e.life = 9000; } press(w); run(w, 1.5); const hits = w.events.flatMap((e) => (e.type === 'hit' ? [e.amount] : [])); expect(hits).toHaveLength(4); return hits[3]!; },
  },
  vaultTrap: { skill: 'pas_de_brise', without: 0, with: (v) => v === 1, measure: (w) => { press(w); run(w, 0.4); return w.traps.length; } },
  rainAim: { skill: 'pluie_plumes', without: null, with: (v, base) => v < 160 && base > 280, measure: (w) => { w.step({ ...IDLE, attack: true, aimX: 300 }); run(w, 0.4, { aimX: 300 }); expect(w.storms).toHaveLength(1); run(w, 0.6, { aimX: 100 }); return Math.round(w.storms[0]!.x); } },
  fullTriple: { skill: 'perce_vent', without: 1, with: (v) => v === 3, measure: (w) => { w.hero.fury = 100; press(w); run(w, 0.5); return w.projectiles.filter((p) => p.active).length; } },
  killChain: { skill: 'tir_vif', without: 1, with: (v) => v === 3, measure: (w) => { for (const x of [100, 180, 260]) w.spawn('navet', x, 0).life = 1; press(w); run(w, 0.8); return w.kills; } },
  volleyReset: { skill: 'volee', without: 1, with: (v) => v === 0, measure: (w) => { for (const y of [-40, 0, 40]) { const e = w.spawn('epouvantail', 90, y); e.def = { ...e.def, life: 9000 }; e.life = 9000; } press(w); run(w, 0.7); return Math.floor(w.hero.cooldowns.volee!); } },
  boltPuddle: { skill: 'trait_plume', without: 0, with: (v) => v === 1, measure: (w) => { w.spawn('navet', 120, 0).life = 1; press(w); run(w, 0.6); expect(w.kills).toBe(1); return w.storms.length; } },
  puddleHeal: { skill: 'flaque', without: null, with: (v, base) => v > base + 4, measure: (w) => { w.step({ ...IDLE, attack: true, aimX: 5 }); run(w, 0.5, { aimX: 5 }); expect(w.storms).toHaveLength(1); w.hero.life = 20; run(w, 3); return w.hero.life; } },
  creatureGuard: { skill: 'gribouillis', without: 40, with: (v) => v === 34, measure: (w) => { w.stats.armour = 0; w.hero.mana = 90; for (let i = 0; i < 2; i++) { press(w); run(w, 1.4); } expect(w.minions).toHaveLength(2); const before = w.stats.life; w.hero.life = before; w.hurt(40, 'physical'); return before - w.hero.life; } },
  chainMana: { skill: 'rature', without: null, with: (v, base) => Math.abs(v - base - 4) < 0.1, measure: (w) => { for (const x of [150, 230]) addRune(w, x, 0); run(w, 0.4); w.hero.mana = 0; press(w); run(w, 1); expect(w.runes).toHaveLength(0); return w.hero.mana; } },
  siphonBurst: { skill: 'siphon', without: 0, with: (v) => v === 1, measure: (w) => { press(w); run(w, 3); return w.events.filter((e) => e.type === 'blast').length; } },
  pageCreature: { skill: 'saut_page', without: 0, with: (v) => v === 1, measure: (w) => { press(w); return w.minions.length; } },
  parapheKeep: { skill: 'paraphe', without: 0, with: (v) => v === 2, measure: (w) => { for (const x of [150, 300]) addRune(w, x, 0); run(w, 0.4); press(w); run(w, 1.2); expect(w.events.filter((e) => e.type === 'blast' && e.skill === 'rune')).toHaveLength(2); return w.runes.length; } },
  runeRipen: { skill: 'rune', without: null, with: (v, base) => v > base * 1.3, measure: (w) => { w.stats.critChance = 0; addRune(w, 200, 0); run(w, 5); const e = w.spawn('epouvantail', 200, 0); e.def = { ...e.def, life: 9000 }; e.life = 9000; run(w, 0.2); return 9000 - e.life; } },
  killRune: { skill: 'gribouillis', without: 0, with: (v) => v === 1, measure: (w) => { w.spawn('navet', 120, 0).life = 1; press(w); run(w, 1.5); expect(w.kills).toBe(1); return w.runes.length; } },
  inkRest: { skill: 'trait_plume', without: 4, with: (v) => v > 15, measure: (w) => { w.hero.fury = 10; run(w, 2); return Math.round(w.hero.fury); } },
  frostBurst: { skill: 'taillade', without: 0, with: (v) => v === 1, measure: (w) => { const e = w.spawn('navet', 50, 0); Object.assign(e, { life: 1, state: 'stagger', t: 9 }); e.ail.frozen = 9; w.spawn('epouvantail', 120, 0); press(w); run(w, 0.4); expect(w.kills).toBe(1); return w.events.filter((x) => x.type === 'blast' && x.skill === 'givre').length; } },
  arcMore: { skill: 'taillade', without: null, with: (v, base) => base <= 3 && v === 5, measure: (w) => { w.stats.lightning = 0.2; for (let i = 0; i < 7; i++) { const e = w.spawn('epouvantail', i === 0 ? 60 : 170, i === 0 ? 0 : i * 24 - 84); e.def = { ...e.def, life: 9000 }; e.life = 9000; e.state = 'stagger'; e.t = 99; } const arcs = () => w.events.filter((x) => x.type === 'arc').length; for (let i = 0; i < 90 && arcs() === 0; i++) w.step({ ...IDLE, attack: true, aimX: 500 }); return arcs(); } },
  plague: { skill: 'taillade', without: 0, with: (v) => v > 0, measure: (w) => { const e = w.spawn('navet', 50, 0); Object.assign(e, { life: 1, state: 'stagger', t: 9 }); Object.assign(e.ail, { poison: 40, poisoned: 4, next: 9 }); const o = w.spawn('epouvantail', 170, 0); o.state = 'stagger'; o.t = 9; w.stats.poison = 0; press(w); run(w, 0.4); expect(w.kills).toBe(1); return o.ail.poison; } },
  rollSlide: { skill: 'taillade', without: 0, with: (v) => v === 1, measure: (w) => { const e = w.spawn('epouvantail', 230, 0); Object.assign(e, { state: 'stagger', t: 99 }); w.step({ ...IDLE, roll: true, moveX: 1 }); run(w, 1.4, { moveX: 1 }); return w.events.filter((x) => x.type === 'hit' && x.skill === 'luge').length; } },
  snowKill: { skill: 'taillade', without: 0, with: (v) => v === 2, measure: (w) => { Object.assign(w.spawn('navet', 50, 0), { life: 1, state: 'stagger', t: 9 }); for (const y of [-60, 60]) { const e = w.spawn('epouvantail', 220, y); e.def = { ...e.def, life: 9000 }; Object.assign(e, { life: 9000, state: 'stagger', t: 99 }); } press(w); run(w, 1); expect(w.kills).toBe(1); return w.events.filter((x) => x.type === 'hit' && x.skill === 'boule_neige').length; } },
  flaskFreeze: { skill: 'taillade', without: 0, with: (v) => v === 1, measure: (w) => { const e = w.spawn('epouvantail', 120, 0); w.hero.life = 20; w.step(IDLE); w.step({ ...IDLE, lifeFlask: true }); return Number(e.ail.frozen > 0); } },
  avalanche: { skill: 'taillade', without: 0, with: (v) => v === 1, measure: (w) => { w.stats.critChance = 0; w.stats.cold = 0; const e = w.spawn('epouvantail', 50, 0); e.def = { ...e.def, life: 9000 }; Object.assign(e, { life: 9000, state: 'stagger', t: 99 }); chill(w, e, 9000); run(w, 0.4); return w.events.filter((x) => x.type === 'blast' && x.skill === 'avalanche').length; } },
  heavyFrost: { skill: 'fendoir', without: 0, with: (v) => v === 1, measure: (w) => { const e = w.spawn('epouvantail', 60, 0); e.def = { ...e.def, life: 9000 }; e.life = 9000; w.stats.cold = 0; press(w); run(w, 0.6); return w.events.filter((x) => x.type === 'freeze').length; } },
  trapFrost: { skill: 'piege', without: 0, with: (v) => v === 1, measure: (w) => { w.step({ ...IDLE, attack: true, aimX: 100 }); run(w, 0.3); const t = w.traps[0]!, e = w.spawn('epouvantail', t.x, t.y); e.def = { ...e.def, life: 9000 }; e.life = 9000; run(w, 0.6); return w.events.filter((x) => x.type === 'freeze').length; } },
  puddleFrost: { skill: 'flaque', without: 0, with: (v) => v >= 1, measure: (w) => { const e = w.spawn('epouvantail', 120, 0); e.def = { ...e.def, life: 9000 }; Object.assign(e, { life: 9000, state: 'stagger', t: 99 }); w.step({ ...IDLE, attack: true, aimX: 120 }); run(w, 3.5, { aimX: 120 }); return w.events.filter((x) => x.type === 'freeze').length; } },
  sunray: { skill: 'taillade', without: 0, with: (v) => v === 2, measure: (w) => { const e = w.spawn('epouvantail', 300, 0); e.def = { ...e.def, life: 9000 }; Object.assign(e, { life: 9000, state: 'stagger', t: 99 }); run(w, 5); return w.events.filter((x) => x.type === 'blast' && x.skill === 'rayon').length; } },
  brolly: { skill: 'taillade', without: 0, with: (v) => v === 1, measure: (w) => { w.step({ ...IDLE, roll: true, moveX: 1 }); run(w, 0.5); return Number(covered(w, w.hero)); } },
  clap: { skill: 'taillade', without: 0, with: (v) => v === 1, measure: (w) => { tough(w, 470, 0); run(w, 2.1, { moveX: 1 }); for (let i = 0; i < 3; i++) { press(w); run(w, 0.5); } expect(w.events.some((x) => x.type === 'hit')).toBe(true); return cause(w, 'tongs'); } },
  beachBall: { skill: 'taillade', without: 0, with: (v) => v === 4, measure: (w) => { w.stats.critChance = 1; tough(w, 50, 0); tough(w, 200, 60); press(w); run(w, 1.4); return cause(w, 'ballon'); } },
  dashGeyser: { skill: 'ruade', without: 0, with: (v) => v === 2, measure: (w) => { tough(w, 90, 0); tough(w, 160, 0); press(w); run(w, 1.2); return cause(w, 'geyser'); } },
  palm: { skill: 'tir_vif', without: 0, with: (v) => v === 1, measure: (w) => { w.stats.critChance = 0; tough(w, 200, 220); press(w); run(w, 2.5); return w.events.filter((x) => x.type === 'hit').length; } },
  octopus: { skill: 'gribouillis', without: 0, with: (v) => v === 8, measure: (w) => { w.step({ ...IDLE, attack: true, aimX: 100 }); run(w, 0.5); w.minions[0]!.t = 0.01; run(w, 0.05); return w.projectiles.filter((p) => p.active && p.skill === 'poulpe').length; } },
  whistle: { skill: 'taillade', without: 0, with: (v) => v === 2, measure: (w) => { for (const y of [0, 40]) { const e = w.spawn('epouvantail', 120, y); e.def = { ...e.def, life: 9000 }; Object.assign(e, { life: 9000, state: y ? 'approach' : 'windup', t: 0.8 }); } run(w, 0.3); return w.enemies.filter((e) => e.state === 'stagger').length; } },
  encore: { skill: 'ruade', without: 1, with: (v) => v === 2, measure: (w) => { for (let i = 0; i < 4; i++) { press(w); run(w, 0.6); } return w.events.filter((e) => e.type === 'cast' || e.type === 'swing').length; } },
  tipDouble: { skill: 'fauchage', without: 1, with: (v) => v === 2, measure: (w) => { const e = tough(w, 120, 0); press(w); run(w, 0.4); return e.shade?.n ?? 0; } },
  reapMana: { skill: 'recolte', without: 0, with: (v) => v === 6, measure: (w) => { w.stats.manaRegen = 0; tough(w, 120, 0).shade = { n: 3, t: 9 }; w.hero.mana = 20; press(w); run(w, 0.4); return Math.round(w.hero.mana - 20); } },
  veilGuard: { skill: 'voile', without: null, with: (v, base) => v < base * 0.85, measure: (w) => { w.stats.armour = 0; w.step({ ...IDLE, attack: true, aimX: 20 }); run(w, 0.4); w.hurt(40, 'physical'); return w.stats.life - w.hero.life; } },
  scytheTwice: { skill: 'faux_volante', without: 2, with: (v) => v === 4, measure: (w) => { tough(w, 150, 0); press(w); run(w, 3); return w.events.filter((x) => x.type === 'hit').length; } },
  graspAll: { skill: 'main_ombre', without: 1, with: (v) => v === 3, measure: (w) => { for (const [x, y] of [[200, 0], [-200, 0], [0, 200]] as const) tough(w, x, y); press(w); run(w, 0.5); return w.events.filter((x) => x.type === 'hit').length; } },
  stepVeil: { skill: 'pas_ombre', without: 0, with: (v) => v === 1, measure: (w) => { press(w); return w.storms.length; } },
  shadeMore: { skill: 'fauchage', without: 3, with: (v) => v === 5, measure: (w) => { const e = tough(w, 120, 0); run(w, 5, { attack: true }); return e.shade?.n ?? 0; } },
  danceLonger: { skill: 'ronde', without: 0, with: (v) => v === 1, measure: (w) => { press(w); run(w, 0.4); for (let i = 0; i < 3; i++) w.spawn('navet', 110, i * 15).life = 1; run(w, 4.4); expect(w.kills).toBe(3); return Number(w.shadow.dance !== null); } },
  hourReap: { skill: 'derniere_heure', without: 0, with: (v) => v === 1, measure: (w) => { tough(w, 150, 0).shade = { n: 2, t: 9 }; press(w); run(w, 0.8); return w.events.filter((x) => x.type === 'reap').length; } },
  dodgeShade: { skill: 'fauchage', without: 0, with: (v) => v === 1, measure: (w) => { const e = tough(w, 150, 0); w.step({ ...IDLE, roll: true, moveX: 1 }); w.hurt(20, 'physical'); return e.shade?.n ?? 0; } },
  reapFrost: { skill: 'recolte', without: 0, with: (v) => v === 1, measure: (w) => { const e = tough(w, 120, 0); e.shade = { n: 3, t: 9 }; press(w); run(w, 0.4); return Number(e.ail.chill > 0 || e.ail.frozen > 0 || e.ail.frost > 0); } },
  catchWave: { skill: 'faux_volante', without: 0, with: (v) => v === 1, measure: (w) => { press(w); run(w, 2); return cause(w, 'ombre'); } },
  leapTwice: { skill: 'enclume', without: 1, with: (v) => v === 2, measure: (w) => { for (let i = 0; i < 4; i++) { press(w); run(w, 0.8); } return w.events.filter((e) => e.type === 'cast').length; } },
};

describe('objets uniques', () => {
  it.each(Object.keys(cases) as Power[])('%s change bien la règle', (power) => {
    const c = cases[power];
    const base = c.measure(setup(power, c.skill, false));
    const value = c.measure(setup(power, c.skill, true));
    if (c.without !== null) expect(base).toBe(c.without);
    expect(c.with(value, base), `sans : ${base}, avec : ${value}`).toBe(true);
  });
  it('sont 35 pour chaque classe, avec un nom et un texte', () => {
    const pool = (cls: string) => Object.values(DATA.uniques).filter((u) => !u.class || u.class === cls).length;
    expect(Object.keys(DATA.heroes).map(pool)).toEqual([35, 35, 35, 35]);
    expect(Object.keys(T.items.uniques).sort()).toEqual(Object.keys(DATA.uniques).sort());
  });
  it('tombent tous une fois avant de se répéter', () => {
    const c = new Character(DATA);
    const rng = new Rng(4);
    const ids = Object.keys(DATA.uniques).filter((id) => !DATA.uniques[id]!.from && [undefined, 'briselame'].includes(DATA.uniques[id]!.class)).map(() => c.createItem(rng, 1, 'unique').unique);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
