import { describe, expect, it } from 'vitest';
import { Character } from '../src/core/items';
import { boost, catchUp, conquer, dismount, mountsOf, search, tame } from '../src/core/mounts';
import { accept, claim } from '../src/core/quests';
import { Rng } from '../src/core/rng';
import { applySave, parseSave, toSave } from '../src/core/save';
import { type Commands, IDLE } from '../src/core/types';
import { STEP, World } from '../src/core/world';
import { generateLair } from '../src/core/zone';
import { DATA } from '../src/data';
import { MOUNT_RARITIES } from '../src/data/schemas';
import { MOUNT_LOOKS } from '../src/game/mount-art';
import { T } from '../src/i18n';

const hero = (...ids: string[]) => { const c = new Character(DATA, DATA.powers.hero.id); for (const id of ids) tame(c, id); return c; };
function field(c = hero('cunegonde')): World {
  const w = new World(DATA, 1, { character: c });
  w.autoWaves = false;
  w.obstacles.length = 0;
  return w;
}
const run = (w: World, n: number, cmd: Partial<Commands> = {}) => { for (let i = 0; i < n; i++) w.step({ ...IDLE, aimX: w.hero.x + 100, aimY: w.hero.y, ...cmd }); };
const covered = (w: World) => { const x = (w.hero.x = -100); run(w, 30, { moveX: 1 }); return w.hero.x - x; };

describe('montures', () => {
  it('au moins une par rareté, chacune dessinée et racontée', () => {
    const rarities = mountsOf(DATA).map((id) => DATA.mounts.list[id]!.rarity);
    expect([...MOUNT_RARITIES].every((r) => rarities.includes(r))).toBe(true);
    expect(MOUNT_LOOKS.sort()).toEqual(mountsOf(DATA).sort());
    for (const id of mountsOf(DATA)) expect(T.mounts.list).toHaveProperty(id);
    expect(MOUNT_RARITIES.map((r) => DATA.mounts.speed[r])).toEqual([0.2, 0.35, 0.5, 0.7]);
  });
  it('la vitesse suit la rareté, remplace la précédente et disparaît en descendant', () => {
    const w = field(hero(...mountsOf(DATA))), c = w.character, foot = covered(w);
    for (const id of mountsOf(DATA)) {
      c.mount = id;
      run(w, 1, { mount: true });
      expect(w.hero.riding).toBe(id);
      expect(covered(w) / foot).toBeCloseTo(1 + boost(DATA, id), 3);
      run(w, 1, { mount: true });
      expect(w.hero.riding).toBe(null);
      expect(covered(w)).toBeCloseTo(foot, 3);
    }
  });
  it('attaquer, rouler ou prendre un coup fait descendre, puis il faut attendre un peu', () => {
    for (const fall of [(w: World) => run(w, 2, { attack: true }), (w: World) => run(w, 2, { roll: true }), (w: World) => w.hurt(5, 'physical')]) {
      const w = field();
      run(w, 1, { mount: true });
      fall(w);
      expect(w.hero.riding).toBe(null);
      expect(w.hero.saddleRest).toBeGreaterThan(1);
      run(w, 1, { mount: true });
      expect(w.hero.riding).toBe(null);
      run(w, Math.ceil(1.4 / STEP));
      run(w, 1, { mount: true });
      expect(w.hero.riding).toBe('cunegonde');
    }
  });
  it('on saute en selle, plus loin qu’à pied', () => {
    const far = (ride: boolean) => { const w = field(); if (ride) run(w, 1, { mount: true }); const x = w.hero.x; run(w, 1, { moveX: 1, jump: true }); while (w.hero.jump) run(w, 1, { moveX: 1 }); expect(!!w.hero.riding).toBe(ride); return w.hero.x - x; };
    expect(far(true)).toBeGreaterThan(far(false) * 1.15);
  });
  it('à pied dans l’antre d’un boss, et sans monture rien ne se passe', () => {
    const lair = new World(DATA, 3, { zone: generateLair(DATA, 'potager', 3, 5), level: 5, character: hero('cunegonde') });
    run(lair, 1, { mount: true });
    expect(lair.hero.riding).toBe(null);
    expect(lair.events.some((e) => e.type === 'noMount' && e.why === 'indoors')).toBe(true);
    const w = field(hero());
    run(w, 1, { mount: true });
    expect(w.hero.riding).toBe(null);
  });
  it('la première quête de Margote donne Cunégonde, une seule fois', () => {
    const c = hero();
    expect(accept(DATA, c, 'margote')).toBe(true);
    c.village.quests[0]!.n = 1;
    expect(claim(DATA, c, 'margote', new Rng(1))?.mount).toBe('cunegonde');
    expect(c.mount).toBe('cunegonde');
    expect(tame(c, 'cunegonde')).toBe(false);
  });
  it('coffres et élites finissent par en donner, jamais deux fois ; Maurice cède la sienne', () => {
    const w = field(hero()), won = () => w.events.filter((e) => e.type === 'tamed').length;
    let chests = 0;
    while (!w.character.mounts.has('fulgurant') && chests < 500) { search(w, 'chest'); chests++; }
    expect(chests).toBeLessThan(200);
    for (let i = 0; i < 2000; i++) { search(w, 'chest'); search(w, 'elite'); }
    conquer(w, 'maurice'); conquer(w, 'maurice'); conquer(w, 'odile');
    expect([...w.character.mounts].sort()).toEqual(['bicyclette', 'fulgurant', 'sire_roux']);
    expect(won()).toBe(3);
  });
  it('la sauvegarde garde les montures et le choix ; les anciennes parties récupèrent ce qu’elles ont mérité', () => {
    const c = hero('cunegonde', 'fulgurant');
    c.mount = 'fulgurant';
    const save = parseSave(JSON.stringify(toSave(c, { stage: 2, filter: 'normal' })))!, d = hero('bicyclette');
    applySave(save, d, DATA);
    expect([[...d.mounts], d.mount]).toEqual([['cunegonde', 'fulgurant'], 'fulgurant']);
    delete save.character.mounts; delete save.character.mount;
    save.character.village!.told = { margote: 2 };
    save.character.mounts = ['licorne'];
    const old = hero();
    applySave(save, old, DATA);
    expect([[...old.mounts], old.mount]).toEqual([['cunegonde'], 'cunegonde']);
    const veteran = new Character(DATA, 'briselame');
    veteran.village.best = 60;
    catchUp(DATA, veteran);
    expect(veteran.mounts.has('sire_roux')).toBe(true);
  });
  it('mourir laisse à pied, descendre deux fois ne fait rien', () => {
    const w = field();
    run(w, 1, { mount: true });
    w.hurt(99999, 'physical');
    expect([w.hero.dead, w.hero.riding]).toEqual([true, null]);
    const n = w.events.length;
    dismount(w, 'self');
    expect(w.events.length).toBe(n);
  });
});
