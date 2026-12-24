import { describe, expect, it } from 'vitest';
import { addMinion, addPuddle, addRune, INK } from '../src/core/ink';
import { Character } from '../src/core/items';
import { applySave, parseSave, toSave } from '../src/core/save';
import { IDLE, type Commands } from '../src/core/types';
import { STEP, World } from '../src/core/world';
import { DATA } from '../src/data';
import { speakAs, T } from '../src/i18n';
import { playZone } from './bot';

function scribe(level = 1, voie: string | null = null): Character {
  const c = new Character(DATA, 'encriere');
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
  w.stats.critChance = 0;
  w.hero.fury = 100;
  return w;
}
function run(w: World, seconds: number, cmd: Partial<Commands> = {}): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) w.step({ ...IDLE, aimX: 500, ...cmd });
}
const press = (w: World, cmd: Partial<Commands> = {}) => { w.step({ ...IDLE, attack: true, aimX: 500, ...cmd }); w.step({ ...IDLE, aimX: 500, ...cmd }); };
function dummy(w: World, x: number, y = 0) {
  const e = w.spawn('epouvantail', x, y);
  e.def = { ...e.def, life: 1e6 }; e.life = 1e6; e.state = 'broken'; e.t = 99;
  return e;
}
const blasts = (w: World, skill: string) => w.events.filter((e) => e.type === 'blast' && e.skill === skill).length;
const best = (w: World) => Math.max(0, ...w.events.flatMap((e) => (e.type === 'combo' ? [e.n] : [])));
const hits = (w: World, skill: string) => w.events.flatMap((e) => (e.type === 'hit' && e.skill === skill ? [e.amount] : []));

describe('Encrière', () => {
  it('a ses 8 compétences, nommées, et deux voies à elle', () => {
    const c = scribe();
    expect(new Set(c.hero.skills).size).toBe(8);
    for (const id of c.hero.skills) expect(T.skills.list[id as keyof typeof T.skills.list], id).toHaveLength(2);
    expect(c.paths).toEqual(['calligraphe', 'menagerie']);
    expect(c.start).toBe('depart-encriere');
  });
  it('nomme sa ressource Encre, sans abîmer les autres classes', () => {
    speakAs('encriere');
    expect(T.fury).toBe('Encre');
    expect(T.denied.fury).toBe("Pas assez d'Encre");
    expect(JSON.stringify([T.stats, T.supports, T.items.uniques.ceinture_glouton, T.passives.keystones])).not.toMatch(/Fureur|(la|de|La) Encre/);
    speakAs('briselame');
    expect(T.fury).toBe('Fureur');
  });
  it('une rune éclate sous un ennemi, et il y en a quatre au plus', () => {
    const w = arena(scribe(), 'rune');
    for (let i = 0; i < 6; i++) { w.hero.mana = 90; press(w, { aimX: 60 + i * 60 }); run(w, 0.7, { aimX: 60 + i * 60 }); }
    expect(w.runes).toHaveLength(4);
    dummy(w, 360);
    run(w, 0.05);
    expect(blasts(w, 'rune')).toBe(1);
  });
  it('les runes voisines s’enchaînent de plus en plus fort, pas les lointaines', () => {
    const w = arena(scribe());
    for (const x of [100, 220, 340, 900]) addRune(w, x, 0);
    run(w, 0.4);
    const far = dummy(w, 340, 80);
    const near = dummy(w, 100);
    run(w, 1);
    expect(blasts(w, 'rune')).toBe(3);
    expect(w.runes).toHaveLength(1);
    expect(best(w)).toBe(3);
    expect(1e6 - far.life).toBeGreaterThan((1e6 - near.life) * 1.3);
  });
  it('une rune fait jaillir une flaque, qui disparaît et relance le combo', () => {
    const w = arena(scribe());
    addPuddle(w, 250, 0); w.storms[0]!.t = 6;
    addRune(w, 120, 0); addRune(w, 390, 0);
    run(w, 0.4);
    dummy(w, 120);
    run(w, 1);
    expect([blasts(w, 'rune'), blasts(w, 'flaque'), w.storms.length, best(w)]).toEqual([2, 1, 0, 3]);
  });
  it('la flaque ralentit et renforce le Trait de Plume', () => {
    const shot = (wet: boolean) => {
      const w = arena(scribe(), 'trait_plume');
      if (wet) { addPuddle(w, 120, 0); w.storms[0]!.next = 99; }
      for (const x of [250, 310, 370]) dummy(w, x);
      press(w); run(w, 1);
      return hits(w, 'trait_plume');
    };
    expect(shot(false)).toHaveLength(1);
    expect(shot(true)).toHaveLength(3);
    expect(shot(true)[0]!).toBeGreaterThan(shot(false)[0]! * 1.3);
    const w = arena(scribe());
    const e = dummy(w, 120);
    expect(w.grip(e)).toBe(1);
    addPuddle(w, 120, 0);
    expect(w.grip(e)).toBeCloseTo(0.6);
  });
  it('un Gribouillis chasse, mord plus vite dans une flaque, et ne vit qu’un temps', () => {
    const bites = (wet: boolean) => {
      const w = arena(scribe(), 'gribouillis');
      dummy(w, 200);
      press(w, { aimX: 100 });
      if (wet) { addPuddle(w, 200, 0); w.storms[0]!.t = 6; }
      run(w, 5);
      return { n: hits(w, 'gribouillis').length, w };
    };
    const dry = bites(false);
    expect(dry.n).toBeGreaterThan(3);
    expect(bites(true).n).toBeGreaterThan(dry.n * 1.5);
    run(dry.w, 10);
    expect(dry.w.minions).toHaveLength(0);
  });
  it('un Gribouillis sans proie revient, sans réveiller personne', () => {
    const w = arena(scribe());
    const e = w.spawn('navet', 450, 0); e.state = 'sleep';
    addMinion(w, 200, 0);
    run(w, 2);
    expect(Math.hypot(w.minions[0]!.x, w.minions[0]!.y)).toBeLessThan(80);
    expect(e.state).toBe('sleep');
    w.hero.x = -500;
    run(w, 0.1);
    expect(Math.abs(w.minions[0]!.x - w.hero.x)).toBeLessThan(80);
  });
  it('Rature raye les zones sur son passage, le Grand Paraphe les fait toutes éclater', () => {
    const w = arena(scribe(), 'rature');
    addRune(w, 200, 0); addRune(w, 200, 400);
    run(w, 0.4); press(w); run(w, 1.2);
    expect([blasts(w, 'rune'), w.runes.length]).toEqual([1, 1]);
    const z = arena(scribe(), 'paraphe');
    addRune(z, 200, 0); addRune(z, 200, 400); addPuddle(z, -300, 0);
    run(z, 0.4); press(z); run(z, 1);
    expect([blasts(z, 'rune'), blasts(z, 'flaque'), z.runes.length, z.hero.fury < 30]).toEqual([2, 1, 0, true]);
  });
  it('le Grand Paraphe frappe plus fort avec plus d’Encre', () => {
    const damage = (fury: number) => { const w = arena(scribe(), 'paraphe'); w.hero.fury = fury; dummy(w, 200); press(w, { aimX: 200 }); run(w, 0.8, { aimX: 200 }); return hits(w, 'paraphe')[0]!; };
    expect(damage(100)).toBeGreaterThan(damage(45) * 1.4);
  });
  it('Saut de Page protège et laisse une flaque ; le Siphon attire', () => {
    const w = arena(scribe(), 'saut_page');
    press(w);
    w.hurt(50, 'physical');
    expect(w.hero.life).toBe(w.stats.life);
    run(w, 0.3);
    expect(w.hero.x).toBeLessThan(-200);
    expect(w.storms).toHaveLength(1);
    const s = arena(scribe(), 'siphon');
    const e = dummy(s, 330);
    press(s, { aimX: 200 }); run(s, 1.5, { aimX: 200 });
    expect(e.x).toBeLessThan(260);
  });
  it('le Siphon traîne les zones à lui et les fait éclater en se refermant', () => {
    const w = arena(scribe(), 'siphon');
    addRune(w, 100, 0); addRune(w, 400, 0); addPuddle(w, 250, 170); w.storms[0]!.t = 9;
    run(w, 0.4);
    press(w, { aimX: 250 }); run(w, 1.5, { aimX: 250 });
    expect(w.runes).toHaveLength(2);
    for (const r of w.runes) expect(Math.abs(r.x - 250)).toBeLessThan(35);
    run(w, 1.6);
    expect([blasts(w, 'rune'), blasts(w, 'flaque'), best(w), w.runes.length]).toEqual([2, 1, 3, 0]);
  });
  it('une Rature rend un Gribouillis géant : il mord plus fort et plusieurs ennemis', () => {
    const w = arena(scribe(), 'rature');
    for (const y of [-25, 25]) dummy(w, 160, y);
    addMinion(w, 110, 0); run(w, 1);
    const small = hits(w, 'gribouillis');
    w.events.length = 0;
    press(w); run(w, 1);
    expect(w.minions[0]!.giant).toBeGreaterThan(2);
    const big = hits(w, 'gribouillis');
    expect(Math.max(...big)).toBeGreaterThan(Math.max(...small) * 1.15);
    expect(big.length).toBeGreaterThanOrEqual(2);
    run(w, 5);
    expect(w.minions[0]!.giant).toBe(0);
  });
  it('Calligraphe sème des runes en combat seulement, et finit ses longs combos par une explosion', () => {
    const w = arena(scribe(20, 'calligraphe'));
    run(w, 2, { moveX: -1 });
    expect(w.runes).toHaveLength(0);
    dummy(w, 550, 500);
    run(w, 2, { moveY: -1 });
    expect(w.runes.length).toBeGreaterThanOrEqual(2);
    expect(w.runes[0]!.power).toBe(INK.trail.power);
    const count = (n: number) => { const z = arena(scribe(20, 'calligraphe')); for (let i = 0; i < n; i++) addRune(z, 100 + i * 100, 0); run(z, 0.4); dummy(z, 100); run(z, 1.5); return blasts(z, 'encre'); };
    expect([count(3), count(4), count(8)]).toEqual([0, 1, 1]);
  });
  it('Ménagerie dessine deux créatures, qui éclatent en disparaissant', () => {
    const w = arena(scribe(20, 'menagerie'), 'gribouillis');
    for (let i = 0; i < 2; i++) { w.hero.mana = 90; press(w); run(w, 1.4); }
    expect(w.minions).toHaveLength(4);
    w.hero.mana = 90; press(w); run(w, 1.4);
    expect(w.minions).toHaveLength(4);
    expect(blasts(w, 'encre')).toBe(2);
    expect(w.storms).toHaveLength(2);
  });
  it('se sauvegarde et se relit', () => {
    const c = scribe(20, 'menagerie');
    c.assign(0, 'paraphe');
    const save = parseSave(JSON.stringify(toSave(c, { stage: 3, filter: 'normal' })))!;
    const d = new Character(DATA, save.character.class);
    applySave(save, d, DATA);
    expect([d.hero.id, d.specialization, d.loadout[0]]).toEqual(['encriere', 'menagerie', 'paraphe']);
  });
  it('finit une zone avec le joueur automatique', () => {
    const r = playZone(5, 1, scribe());
    expect(r.finished).toBe(true);
    expect(r.deaths).toBeLessThanOrEqual(1);
  }, 20000);
});
