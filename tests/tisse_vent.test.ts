import { describe, expect, it } from 'vitest';
import { Character } from '../src/core/items';
import { Rng } from '../src/core/rng';
import { applySave, parseSave, toSave } from '../src/core/save';
import { IDLE, type Commands } from '../src/core/types';
import { SNARE, STEP, World } from '../src/core/world';
import { DATA } from '../src/data';
import { speakAs, T } from '../src/i18n';
import { playZone } from './bot';

function archer(level = 1, voie: string | null = null): Character {
  const c = new Character(DATA, 'tisse_vent');
  c.level = level;
  if (voie) expect(c.specialize(voie)).toBe(true);
  c.refresh();
  return c;
}
function arena(c: Character, ...skills: string[]): World {
  skills.forEach((s, i) => c.assign(i, s));
  const w = new World(DATA, 1, { character: c });
  w.autoWaves = false;
  w.obstacles.length = 0;
  return w;
}
function run(w: World, seconds: number, cmd: Partial<Commands> = {}): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) w.step({ ...IDLE, aimX: 500, ...cmd });
}
const press = (w: World, slot = 0, cmd: Partial<Commands> = {}) => { w.step({ ...IDLE, attack: slot === 0, slots: [slot === 1], aimX: 500, ...cmd }); w.step({ ...IDLE, aimX: 500, ...cmd }); };
function dummy(w: World, x: number, y = 0) {
  const e = w.spawn('epouvantail', x, y);
  e.def = { ...e.def, life: 1e6 }; e.life = 1e6; e.state = 'broken'; e.t = 99;
  return e;
}
const hits = (w: World) => w.events.flatMap((e) => (e.type === 'hit' ? [e] : []));
const arrows = (w: World) => w.projectiles.filter((p) => p.active && p.owner === 'hero').length;

describe('Tisse-Vent', () => {
  it('a ses 8 compétences, nommées, et deux voies à elle', () => {
    const c = archer();
    expect(c.hero.skills).toHaveLength(8);
    for (const id of c.hero.skills) expect(T.skills.list[id as keyof typeof T.skills.list], id).toHaveLength(2);
    expect(c.hero.skills.some((s) => DATA.heroes.briselame!.skills.includes(s))).toBe(false);
    expect(c.paths).toEqual(['courant', 'braconniere']);
    expect(c.start).toBe('depart-tisse_vent');
  });
  it('gagne de l’Élan en courant et le perd à l’arrêt', () => {
    const w = arena(archer());
    run(w, 3, { moveX: 1 });
    const top = w.hero.fury;
    expect(top).toBeCloseTo(3 * DATA.heroes.tisse_vent!.furyMoving, 0);
    run(w, 1);
    expect(w.hero.fury).toBeLessThan(top - 10);
  });
  it('Tir Vif s’arrête au premier ennemi, Perce-Vent les traverse, Ricochet saute de l’un à l’autre', () => {
    const count = (skill: string) => {
      const w = arena(archer(), skill);
      w.hero.fury = 100;
      for (const x of [120, 190, 260]) dummy(w, x);
      press(w); run(w, 1.5);
      return new Set(hits(w).map((e) => e.id)).size;
    };
    expect([count('tir_vif'), count('perce_vent'), count('ricochet')]).toEqual([1, 3, 3]);
  });
  it('le piège attend d’être armé, éclate sous un ennemi, et il y en a trois au plus', () => {
    const w = arena(archer(), 'piege');
    w.hero.mana = 1000;
    for (let i = 0; i < 4; i++) { w.hero.cooldowns = {}; press(w, 0, { aimX: 100 + i * 20 }); run(w, 0.5); }
    expect(w.traps).toHaveLength(3);
    dummy(w, 160);
    w.step(IDLE);
    expect(w.traps.length).toBeLessThan(3);
    expect(hits(w).length).toBeGreaterThan(0);
    w.traps.length = 0;
    w.hero.cooldowns = {}; w.hero.mana = 1000;
    press(w, 0, { aimX: 160 }); run(w, 0.2, { aimX: 160 });
    expect(w.traps).toHaveLength(1);
  });
  it('Pas de Brise recule, protège et donne de l’Élan', () => {
    const w = arena(archer(), 'pas_de_brise');
    press(w);
    expect(arrows(w)).toBe(3);
    w.hurt(50, 'physical');
    expect(w.hero.life).toBe(w.stats.life);
    run(w, 0.5);
    expect(w.hero.x).toBeLessThan(-180);
    expect(w.hero.fury).toBeGreaterThan(5);
  });
  it('le Tourbillon avance et aspire, sans déplacer un boss', () => {
    const w = arena(archer(), 'tourbillon');
    w.hero.fury = 100;
    const e = dummy(w, 150, 90);
    press(w); run(w, 1.2);
    expect(w.storms[0]!.x).toBeGreaterThan(100);
    expect(Math.abs(e.y)).toBeLessThan(75);
  });
  it('la Pluie de Plumes dure plus longtemps avec plus d’Élan', () => {
    const time = (fury: number) => { const w = arena(archer(), 'pluie_plumes'); w.hero.fury = fury; press(w, 0, { aimX: 300 }); run(w, 0.4, { aimX: 300 }); expect(w.storms[0]!.x).toBeCloseTo(300, -1); return w.storms[0]!.t; };
    expect(time(100) - time(50)).toBeGreaterThan(0.9);
  });
  it('gemmes : flèches en plus, rebonds sur les murs, écho', () => {
    const w = (gem: string) => { const c = archer(); c.gems[gem] = 1; expect(c.socket('tir_vif', 0, gem)).toBe(true); return arena(c, 'tir_vif'); };
    const multi = w('dedoublement'); press(multi); run(multi, 0.2); expect(arrows(multi)).toBe(3);
    const wall = w('rebond'); wall.hero.x = 500; press(wall, 0, { aimX: 9999 }); run(wall, 0.5, { aimX: 9999 }); expect(wall.projectiles.some((p) => p.active && p.vx < 0)).toBe(true);
    const echo = w('echo'); dummy(echo, 100); press(echo); run(echo, 1); expect(hits(echo)).toHaveLength(2);
  });

  it('Courant d’Air : tirer en courant ne ralentit plus et ajoute une flèche', () => {
    const test = (voie: string | null) => { const w = arena(archer(15, voie), 'tir_vif'); press(w, 0, { moveY: 1 }); run(w, 0.15, { moveY: 1 }); return [arrows(w), Math.round(w.hero.y)]; };
    const [a, slow] = test(null), [b, fast] = test('courant');
    expect([a, b]).toEqual([1, 2]);
    expect(fast).toBeGreaterThan(slow! * 1.2);
  });
  it('Courant d’Air, niveau 20 : la roulade lâche huit flèches', () => {
    const test = (level: number) => { const w = arena(archer(level, 'courant')); w.step({ ...IDLE, roll: true }); return arrows(w); };
    expect([test(15), test(20)]).toEqual([0, 8]);
  });
  it('Courant d’Air, niveau 20 : toucher en roulant avance la roulade suivante', () => {
    const test = (near: boolean) => { const w = arena(archer(20, 'courant')); if (near) for (const y of [-60, 0, 60]) dummy(w, 100, y); w.step({ ...IDLE, roll: true }); run(w, 0.3); return w.hero.rollCooldown; };
    expect(test(false) - test(true)).toBeGreaterThan(0.15);
  });
  it('Braconnière : une explosion se propage aux pièges voisins', () => {
    const test = (voie: string | null) => {
      const w = arena(archer(15, voie), 'piege');
      for (const x of [150, 280, 410]) { w.hero.cooldowns = {}; w.hero.mana = 100; press(w, 0, { aimX: x }); run(w, 0.5, { aimX: x }); }
      const at = w.traps.map((t) => t.x);
      w.events.length = 0; dummy(w, at[0]!); run(w, 0.6);
      return w.events.filter((e) => e.type === 'blast').length;
    };
    expect(test(null)).toBeLessThan(3);
    expect(test('braconniere')).toBe(3);
  });
  it('Braconnière, niveau 20 : un ennemi marqué qui meurt laisse un piège', () => {
    const test = (level: number) => { const w = arena(archer(level, 'braconniere'), 'tir_vif'); const e = dummy(w, 120); e.life = 1; e.marked = 3; press(w); run(w, 0.5); expect(w.kills).toBe(1); return w.traps.length; };
    expect([test(15), test(20)]).toEqual([0, 1]);
  });
  it('Braconnière : six pièges, qu’une flèche fait éclater plus fort', () => {
    const test = (voie: string | null) => {
      const w = arena(archer(15, voie), 'piege', 'tir_vif');
      w.stats.critChance = 0;
      for (let i = 0; i < 7; i++) { w.hero.cooldowns = {}; w.hero.mana = 100; press(w, 0, { aimX: 150 }); run(w, 0.4, { aimX: 150 }); }
      const traps = w.traps.length;
      w.traps.length = 1;
      dummy(w, 230); w.events.length = 0;
      press(w, 1); run(w, 0.6);
      return [traps, hits(w).filter((e) => e.skill === 'piege').length] as const;
    };
    expect(test(null)).toEqual([3, 0]);
    expect(test('braconniere')).toEqual([6, 1]);
  });
  it('Braconnière, niveau 20 : un ennemi piégé subit 40 % de dégâts en plus', () => {
    const test = (level: number) => {
      const w = arena(archer(level, 'braconniere'), 'piege', 'tir_vif');
      w.stats.critChance = 0;
      press(w, 0, { aimX: 120 }); run(w, 0.6, { aimX: 120 });
      const e = dummy(w, 120);
      run(w, 0.1);
      return e.marked;
    };
    expect(test(15)).toBe(0);
    expect(test(20)).toBeGreaterThan(SNARE.mark - 0.2);
  });

  it('ne trouve que des objets et des gemmes de sa classe', () => {
    const rng = new Rng(5);
    for (const cls of ['briselame', 'tisse_vent']) {
      const c = new Character(DATA, cls);
      for (let i = 0; i < 400; i++) {
        const item = c.createItem(rng, 8, (['rare', 'unique', 'set'] as const)[i % 3]!);
        expect([undefined, cls]).toContain(DATA.bases[item.base]!.class);
        if (item.unique) expect([undefined, cls]).toContain(DATA.uniques[item.unique]!.class);
      }
      for (let i = 0; i < 40; i++) { const g = c.findGem(rng); expect(c.hero.skills.some((s) => c.fits(g, s))).toBe(true); }
    }
  });
  it('se sauvegarde avec sa classe', () => {
    const a = archer(16, 'courant');
    a.gems.echo = 1; a.socket('tir_vif', 1, 'echo');
    const save = parseSave(JSON.stringify(toSave(a, { stage: 3, filter: 'normal' })))!;
    expect(save.character.class).toBe('tisse_vent');
    const b = archer();
    applySave(save, b, DATA);
    expect([b.specialization, b.supports.tir_vif![1], b.loadout]).toEqual(['courant', 'echo', a.loadout]);
  });
  it('parle d’Élan, et le Briselame de Fureur', () => {
    speakAs('tisse_vent');
    const text = JSON.stringify([T.fury, T.denied, T.stats, T.supports, T.skills, T.items.uniques, T.passives.keystones]);
    expect(text).not.toMatch(/Fureur|[lL]a Élan|de Élan/);
    speakAs('briselame');
    expect(T.fury).toBe('Fureur');
    expect(JSON.stringify(T.skills)).not.toContain('Élan');
  });
  it('un joueur automatique finit une zone', () => {
    const r = playZone(3, 1, archer());
    expect(r.finished).toBe(true);
  });
});
