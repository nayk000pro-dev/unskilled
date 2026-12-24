import { describe, expect, it } from 'vitest';
import { Character, computeStats, generateItem, generateUnique } from '../src/core/items';
import { connected } from '../src/core/passives';
import { Rng } from '../src/core/rng';
import { applySave, parseSave, toSave } from '../src/core/save';
import { IDLE, type Commands } from '../src/core/types';
import { STEP, World } from '../src/core/world';
import { DATA } from '../src/data';
import { KEYSTONES, type Keystone } from '../src/data/schemas';
import { T } from '../src/i18n';

/** Prend le plus court chemin jusqu'à un nœud, en donnant les niveaux nécessaires. */
export function reach(c: Character, target: string): void {
  const from = new Map<string, string>([[c.start, '']]);
  const queue = [c.start, ...c.passives];
  for (const id of c.passives) from.set(id, '');
  for (let i = 0; i < queue.length && !from.has(target); i++) {
    for (const l of c.tree.get(queue[i]!)!.links) {
      if (from.has(l) || c.tree.get(l)!.kind === 'start') continue;
      from.set(l, queue[i]!); queue.push(l);
    }
  }
  const path: string[] = [];
  for (let id = target; id && id !== c.start && !c.passives.has(id); id = from.get(id)!) path.unshift(id);
  c.level += path.length;
  for (const id of path) expect(c.take(id)).toBe(true);
}

function arena(c: Character, skill = 'fendoir'): World {
  c.assign(0, skill);
  const w = new World(DATA, 1, { character: c });
  w.autoWaves = false;
  w.obstacles.length = 0;
  return w;
}
function run(w: World, seconds: number, cmd: Partial<Commands> = {}): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) w.step({ ...IDLE, aimX: 500, ...cmd });
}
const press = (w: World) => { w.step({ ...IDLE, attack: true, aimX: 500 }); w.step({ ...IDLE, aimX: 500 }); };
/** Cible immobile et solide. */
function dummy(w: World, x: number, y = 0, kind = 'epouvantail') {
  const e = w.spawn(kind, x, y);
  e.life = 9000; e.def = { ...e.def, life: 9000 }; e.state = 'broken'; e.t = 99;
  return e;
}

describe('arbre passif', () => {
  const tree = new Character(DATA).tree;
  it('compte environ 200 nœuds reliés, 8 nœuds clés et 4 départs', () => {
    expect(tree.size).toBeGreaterThan(185);
    expect(tree.size).toBeLessThan(220);
    const kinds = (k: string) => [...tree.values()].filter((n) => n.kind === k);
    expect(kinds('keystone').map((n) => n.keystone).sort()).toEqual([...KEYSTONES].sort());
    expect(kinds('start')).toHaveLength(4);
    for (const s of kinds('start')) {
      const rest = new Set([...tree.values()].filter((n) => n.kind !== 'start').map((n) => n.id));
      expect(connected(tree, s.id, rest)).toBe(true);
    }
  });
  it('donne un nom à chaque nœud important, et ne superpose rien', () => {
    const nodes = [...tree.values()];
    for (const n of nodes) {
      if (n.kind === 'notable') expect(T.passives.notables[n.name as keyof typeof T.passives.notables], n.id).toBeTruthy();
      if (n.kind === 'keystone') expect(T.passives.keystones[n.keystone!].text).toBeTruthy();
      for (const o of nodes) if (o.id < n.id) expect(Math.hypot(o.x - n.x, o.y - n.y), `${n.id} et ${o.id}`).toBeGreaterThan(34);
    }
  });
  it('ne prend qu’un voisin, avec un point, et ne rend rien qui couperait le chemin', () => {
    const c = new Character(DATA);
    const first = tree.get(c.start)!.links[0]!;
    expect(c.take(first)).toBe(false);
    c.level = 3;
    expect(c.take('chene')).toBe(false);
    expect(c.take(first)).toBe(true);
    const second = tree.get(first)!.links.find((l) => c.canTake(l) && !tree.get(c.start)!.links.includes(l))!;
    expect(c.take(second)).toBe(true);
    expect(c.points).toBe(0);
    c.seeds = 1;
    expect(c.refund(first)).toBe(false);
    expect(c.refund(second)).toBe(true);
    expect(c.seeds).toBe(0);
    expect(c.refund(first)).toBe(false);
  });
  it('prend un chemin entier, ou rien s’il manque des points', () => {
    const c = new Character(DATA);
    const path = c.pathTo('bucheron');
    expect(path.at(-1)).toBe('bucheron');
    c.level = path.length;
    expect(c.takePath('bucheron')).toBe(false);
    expect(c.passives.size).toBe(0);
    c.level++;
    const expected = c.previewNodes(path);
    expect(c.takePath('bucheron')).toBe(true);
    expect([...c.passives]).toEqual(path);
    expect(c.stats).toEqual(expected);
    expect(c.pathTo('bucheron')).toEqual([]);
  });
  it('fait monter de niveau et ajoute vie et mana', () => {
    const c = new Character(DATA);
    expect(c.gainXp(c.xpNext)).toBe(1);
    expect(c.level).toBe(2);
    expect(c.stats.life).toBe(DATA.hero.life + DATA.hero.progress.life);
    c.gainXp(1e9);
    expect(c.level).toBe(40);
  });
});

describe('nœuds clés', () => {
  const withKey = (k: Keystone) => { const c = new Character(DATA); reach(c, k); return c; };
  /** Même personnage, sans le nœud clé lui-même. */
  const without = (k: Keystone) => { const c = withKey(k); c.passives.delete(k); c.refresh(); return c; };
  const pair = (k: Keystone, f: (w: World) => number, skill?: string) => [f(arena(without(k), skill)), f(arena(withKey(k), skill))] as const;

  it('main_sure, coeur_nu, dernier_souffle, pied_leger, racines, esprit_avant changent les statistiques', () => {
    const ratio = (k: Keystone, s: 'more' | 'life' | 'attackSpeed' | 'armour' | 'moveSpeed' | 'manaRegen') => withKey(k).stats[s] / without(k).stats[s];
    expect(ratio('main_sure', 'more')).toBeCloseTo(1.3);
    expect(withKey('main_sure').stats.critChance).toBe(0);
    expect(ratio('coeur_nu', 'more')).toBeCloseTo(1.4);
    expect(ratio('coeur_nu', 'life')).toBeCloseTo(0.7, 1);
    expect(ratio('dernier_souffle', 'attackSpeed')).toBeCloseTo(0.85);
    expect(ratio('pied_leger', 'armour')).toBeCloseTo(0.5);
    expect(ratio('racines', 'armour')).toBeCloseTo(2);
    expect(ratio('racines', 'moveSpeed')).toBeCloseTo(0.88);
    expect(ratio('esprit_avant', 'manaRegen')).toBeCloseTo(0.5);
  });
  it('gosier : fioles doublées, recharge moitié moindre', () => {
    const [a, b] = pair('gosier', (w) => { w.hero.life = 1; w.step({ ...IDLE, lifeFlask: true }); return w.hero.life; });
    expect(b / a).toBeGreaterThan(1.7);
    const [c, d] = pair('gosier', (w) => { w.hero.lifeCharges = 0; w.spawn('navet', 60, 0).life = 1; press(w); run(w, 0.5); return w.hero.lifeCharges; });
    expect([c, d]).toEqual([3, 1.5]);
  });
  it('pied_leger : roulade plus souvent', () => {
    const [a, b] = pair('pied_leger', (w) => { w.step({ ...IDLE, roll: true }); return w.hero.rollCooldown; });
    expect(b / a).toBeCloseTo(0.6);
  });
  it('dernier_souffle : achève sous 20 % de vie, sauf les élites', () => {
    const test = (elite: string[] | null) => pair('dernier_souffle', (w) => { const e = w.spawn('epouvantail', 60, 0, elite); e.def = { ...e.def, life: 9000 }; e.life = 1700; press(w); run(w, 0.6); return w.kills; });
    expect(test(null)).toEqual([0, 1]);
    expect(test(['vif'])).toEqual([0, 0]);
  });
  it('colere_noire : la Fureur pleine brûle sans tuer', () => {
    const [a, b] = pair('colere_noire', (w) => { w.hero.life = 20; w.hero.fury = 100; run(w, 5); return w.hero.life; });
    expect(a).toBeGreaterThanOrEqual(20);
    expect(b).toBeLessThan(20);
    expect(b).toBeGreaterThan(0);
  });
  it('esprit_avant : la mana prend 40 % des coups', () => {
    const [a, b] = pair('esprit_avant', (w) => { w.hurt(40, 'fire'); return w.stats.life - w.hero.life; });
    expect(b / a).toBeCloseTo(0.6, 1);
  });
});

describe('gemmes de soutien', () => {
  /** Compare une compétence sans puis avec la gemme. */
  function compare(gem: string, skill: string, f: (w: World) => number): readonly [number, number] {
    const make = (on: boolean) => {
      const c = new Character(DATA);
      c.gems[gem] = 1;
      if (on) expect(c.socket(skill, 0, gem)).toBe(true);
      const w = arena(c, skill);
      w.hero.fury = 100;
      return w;
    };
    return [f(make(false)), f(make(true))];
  }
  const damage = (w: World) => w.events.reduce((a, e) => a + (e.type === 'hit' && e.skill !== 'unique' ? e.amount : 0), 0);
  const def = (gem: string, skill: string) => {
    const c = new Character(DATA);
    const before = c.skill(skill).def;
    c.gems[gem] = 1; c.socket(skill, 0, gem);
    return [before, c.skill(skill).def] as const;
  };

  it('ont chacune un nom, un avantage et un coût', () => {
    expect(Object.keys(T.supports.list).sort()).toEqual(Object.keys(DATA.supports).sort());
    for (const [id, s] of Object.entries(DATA.supports)) {
      const bad = [s.damage, s.speed].some((v) => (v ?? 0) < 0) || [s.mana, s.fury].some((v) => (v ?? 0) > 0);
      expect(bad, id).toBe(true);
    }
  });
  it('ne se posent que sur une compétence adaptée, une fois, si on les possède', () => {
    const c = new Character(DATA);
    expect(c.socket('sillon', 0, 'rebond')).toBe(false);
    c.gems.rebond = 1;
    expect(c.socket('taillade', 0, 'rebond')).toBe(false);
    expect(c.socket('sillon', 0, 'rebond')).toBe(true);
    expect(c.freeGems('rebond')).toBe(0);
    c.gems.rebond = 2;
    expect(c.socket('sillon', 1, 'rebond')).toBe(false);
    expect(c.socket('sillon', 0, null)).toBe(true);
    expect(c.freeGems('rebond')).toBe(2);
  });
  it('dedoublement : trois vagues', () => {
    expect(compare('dedoublement', 'sillon', (w) => { press(w); run(w, 0.3); return w.projectiles.filter((p) => p.active).length; })).toEqual([1, 3]);
  });
  it('rebond : la vague repart du mur', () => {
    const [a, b] = compare('rebond', 'sillon', (w) => { w.hero.x = 450; dummy(w, 540); w.step({ ...IDLE, attack: true, aimX: 9999 }); run(w, 2, { aimX: 9999 }); return w.events.filter((e) => e.type === 'hit').length; });
    expect(a).toBe(1);
    expect(b).toBeGreaterThan(1);
  });
  it('fin_explosive : les vaincus explosent', () => {
    expect(compare('fin_explosive', 'fendoir', (w) => { w.spawn('navet', 60, 0).life = 1; press(w); run(w, 0.5); return w.events.filter((e) => e.type === 'blast').length; })).toEqual([0, 1]);
  });
  it('soif : rend de la vie', () => {
    const [a, b] = compare('soif', 'fendoir', (w) => { w.hero.life = 10; dummy(w, 60); press(w); run(w, 0.5); return w.hero.life; });
    expect(a).toBe(10);
    expect(b).toBeGreaterThan(10.5);
  });
  it('echo : frappe deux fois, avec les trois types de coups', () => {
    for (const skill of ['fendoir', 'enclume', 'gueulante']) {
      const [a, b] = compare('echo', skill, (w) => { w.hero.mana = 60; dummy(w, 60); w.step({ ...IDLE, attack: true, aimX: 60 }); run(w, 1.3, { aimX: 60 }); return w.events.filter((e) => e.type === 'hit').length; });
      expect([a, b], skill).toEqual([1, 2]);
    }
  });
  it('brise_garde : remplit mieux la jauge', () => {
    const [a, b] = compare('brise_garde', 'fendoir', (w) => { const e = dummy(w, 60); e.elite = { mods: [], rupture: 0, ruptureMax: 1e9 }; e.state = 'stagger'; press(w); run(w, 0.5); return e.elite.rupture / damage(w); });
    expect(b / a).toBeCloseTo(1.7);
  });
  it('les autres changent la zone, la force, la vitesse, le coût, la Fureur ou la recharge', () => {
    const strike = (gem: string) => def(gem, 'fendoir').map((s) => (s.kind === 'strike' ? s : null)!) as [Extract<ReturnType<typeof def>[0], { kind: 'strike' }>, Extract<ReturnType<typeof def>[0], { kind: 'strike' }>];
    let [a, b] = strike('envergure'); expect(b.swing.range / a.swing.range).toBeCloseTo(1.3);
    [a, b] = strike('brutalite'); expect(b.swing.damage / a.swing.damage).toBeCloseTo(1.35); expect(b.swing.windup / a.swing.windup).toBeCloseTo(1.25);
    [a, b] = strike('main_leste'); expect(b.swing.windup / a.swing.windup).toBeCloseTo(0.8);
    [a, b] = strike('frugalite'); expect(b.mana / a.mana).toBeCloseTo(0.5);
    [a, b] = strike('rancoeur'); expect(b.swing.fury / a.swing.fury).toBeCloseTo(1.7);
    [a, b] = strike('impatience'); expect(b.cooldown / a.cooldown).toBeCloseTo(0.65); expect(b.mana).toBeGreaterThan(a.mana);
  });
});

describe('sauvegarde', () => {
  function veteran(): Character {
    const c = new Character(DATA);
    const rng = new Rng(9);
    reach(c, 'bucheron');
    c.seeds = 7; c.xp = 12;
    for (let i = 0; i < 6; i++) c.add(generateItem(DATA, rng, 5, 'rare'));
    c.add(generateUnique(DATA, rng, 3, 'boomerang'));
    c.equip(6); c.equip(0);
    c.gems.echo = 2; c.socket('fendoir', 1, 'echo');
    c.found.add('boomerang');
    c.assign(0, 'dernier_mot');
    return c;
  }
  const progress = { stage: 5, filter: 'magic' as const };
  it('rend exactement le même personnage', () => {
    const a = veteran();
    const text = JSON.stringify(toSave(a, progress));
    const b = new Character(DATA);
    b.gems.soif = 3; b.level = 12;
    expect(applySave(parseSave(text)!, b, DATA)).toEqual(progress);
    expect(JSON.parse(JSON.stringify(toSave(b, progress)))).toEqual(JSON.parse(text));
    for (const [k, v] of Object.entries(a.stats)) expect(b.stats[k as keyof typeof b.stats], k).toBeCloseTo(v, 9);
    expect(b.skill('fendoir').echo).toBeGreaterThan(0);
    expect(b.has('waveReturn')).toBe(true);
  });
  it('refuse un texte abîmé, étranger ou d’une autre version', () => {
    const good = JSON.stringify(toSave(veteran(), progress));
    for (const bad of ['', '{}', 'null', good.slice(0, -20), good.replace('"version":1', '"version":99'), good.replace('"level":', '"level":-')]) expect(parseSave(bad)).toBeNull();
  });
  it('écarte ce que le jeu ne connaît plus et rend un arbre incohérent', () => {
    const s = parseSave(JSON.stringify(toSave(veteran(), progress)))!;
    s.character.bag[1]!.base = 'disparu';
    s.character.gems.inconnue = 4;
    s.character.supports.disparue = ['echo'];
    s.character.passives.push('racines');
    s.character.loadout[0] = 'fendoir';
    const c = new Character(DATA);
    applySave(s, c, DATA);
    expect(c.bag[1]).toBeNull();
    expect(c.gems.inconnue).toBeUndefined();
    expect(c.passives.size).toBe(0);
    expect(c.points).toBe(c.level - 1);
    expect(new Set(c.loadout).size).toBe(6);
    expect(computeStats(DATA, c.equipment, { level: c.level, mods: [], keystones: new Set() })).toEqual(c.stats);
  });
});
