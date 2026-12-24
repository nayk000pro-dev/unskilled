import { describe, expect, it } from 'vitest';
import { TILE, TileMap } from '../src/core/map';
import { flip, type HideoutKind, peeks, type RiddlePlan, type SecretsPlan, TABLE, tally } from '../src/core/secrets';
import { IDLE } from '../src/core/types';
import { World } from '../src/core/world';
import { generateZone, type Zone } from '../src/core/zone';
import { DATA } from '../src/data';

const D = DATA.secrets;
const place = (w: World, x: number, y: number) => Object.assign(w.hero, { x, y, px: x, py: y });
const run = (w: World, s: number, each?: () => void) => { for (let i = 0; i < s * 60; i++) { w.step(IDLE); each?.(); } };
const said = (w: World) => w.events.flatMap((e) => (e.type === 'secret' ? [e.what] : []));
const HIT = { damage: 1, knockback: 0, hitstopMs: 0, fury: 0, rupture: 0 } as never;
const hit = (w: World, x: number, y: number) => { w.source = w.character.loadout[0]!; w.strike(x, y, 50, HIT, new Set()); };

/** Salle vide de treize cases, avec un secret posé à la main. */
const room = (secrets: SecretsPlan, level = 3) => {
  const map = new TileMap(26, 26);
  for (let j = 1; j < 12; j++) for (let i = 1; i < 12; i++) map.set(i, j, false);
  const zone: Zone = { id: 'potager', map, roomSize: 13 * TILE, rooms: [{ gx: 0, gy: 0, kind: 'normal', links: [] }], start: { x: 200, y: 200 }, exit: { x: 90, y: 700 }, exitPack: -1, boss: null, chests: [], obstacles: [], spawns: [], secrets };
  const w = new World(DATA, 3, { zone, level });
  w.invincible = true;
  return w;
};
const cells = [{ tx: 12, ty: 6 }, { tx: 13, ty: 6 }, ...Array.from({ length: 49 }, (_, i) => ({ tx: 14 + (i % 7), ty: 3 + Math.floor(i / 7) }))];
const cave = (kind: HideoutKind) => room({ hideout: { kind, gx: 1, gy: 0, door: { tx: 12, ty: 6, x: 12.5 * TILE, y: 6.5 * TILE }, cells, x: 17.5 * TILE, y: 6.5 * TILE } });
const crack = (w: World) => { for (let i = 0; i < D.hits; i++) hit(w, 11.5 * TILE, 6.5 * TILE); };
const c = 6.5 * TILE;
const bells = () => room({ riddle: { kind: 'carillon', room: 0, x: c, y: c, odd: 0, spots: [0, 1, 2, 3].map((k) => ({ x: c + Math.cos((k * Math.PI) / 2) * 150, y: c + Math.sin((k * Math.PI) / 2) * 150 })) } satisfies RiddlePlan });
const gnomes = () => room({ riddle: { kind: 'intrus', room: 0, x: c, y: c, odd: 2, spots: [0, 1, 2, 3, 4].map((k) => ({ x: c + (k - 2) * 105, y: c })) } });

describe('placement des secrets', () => {
  it('la salle cachée est invisible et murée, puis tout y est accessible ; l\'énigme garde sa salle libre', () => {
    let caves = 0, riddles = 0;
    const kinds = new Set<string>();
    for (const id of ['potager', 'neiges', 'plage']) for (let seed = 0; seed < 100; seed++) {
      const z = generateZone(DATA, id, seed, 1 + (seed % 12)), { hideout: h, riddle: r } = z.secrets ?? {};
      if (h) {
        caves++; kinds.add(h.kind);
        for (const k of h.cells) expect(z.map.isSolid(k.tx, k.ty)).toBe(true);
        expect(z.rooms.some((o) => o.gx === h.gx && o.gy === h.gy)).toBe(false);
        // Rien d'autre ne s'ouvre que par la fente : une seule case touche le sol déjà libre.
        const leaks = h.cells.filter((k) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !z.map.isSolid(k.tx + a!, k.ty + b!)));
        expect(leaks, `${id} ${seed}`).toEqual([{ tx: h.door.tx, ty: h.door.ty }]);
        for (const k of h.cells) z.map.set(k.tx, k.ty, false);
        z.map.refresh(); z.map.flowTo(z.start.x, z.start.y);
        expect(z.map.reachable(h.x, h.y), `${id} ${seed}`).toBe(true);
      }
      if (r) {
        riddles++; kinds.add(r.kind);
        if (r.kind === 'bonneteau' || r.kind === 'lanternes' || r.kind === 'paires') expect(D.riddles[r.kind].region).toBe(id);
        z.map.refresh(); z.map.flowTo(z.start.x, z.start.y);
        for (const s of r.spots) expect(z.map.reachable(s.x, s.y)).toBe(true);
        expect(z.gadgets?.some((g) => g.room === r.room) ?? false).toBe(false);
      }
    }
    expect([...kinds].sort()).toEqual(['bibliotheque', 'bonneteau', 'carillon', 'gouter', 'intrus', 'lanternes', 'magot', 'paires', 'pinata', 'source', 'tresor', 'vitrine']);
    expect(caves).toBeGreaterThan(120); expect(caves).toBeLessThan(230);
    expect(riddles).toBeGreaterThan(80);
  });
});

describe('salles cachées', () => {
  it('la haie cède au troisième coup, et le coffre donne son butin une seule fois', () => {
    const w = cave('tresor');
    hit(w, 11.5 * TILE, 6.5 * TILE);
    expect([w.hideout!.open, w.zone!.map.isSolid(12, 6), tally(w)]).toEqual([false, true, { found: 0, total: 1 }]);
    crack(w);
    expect([w.hideout!.open, w.zone!.map.isSolid(12, 6), tally(w).found]).toEqual([true, false, 1]);
    place(w, w.hideout!.x, w.hideout!.y);
    run(w, 1);
    expect(said(w)).toEqual(['crack', 'crack', 'open', 'chest']);
    expect(w.events.filter((e) => e.type === 'drop').length).toBe(D.kinds.tresor.prize.items + D.kinds.tresor.prize.rare);
  });
  it('une flèche fend aussi la haie', () => {
    const w = cave('tresor');
    place(w, 10.5 * TILE, 6.5 * TILE);
    for (let i = 0; i < 3; i++) { const p = w.projectiles.find((q) => !q.active)!; Object.assign(p, { active: true, owner: 'hero', x: 11 * TILE, y: 6.5 * TILE, px: 0, py: 0, vx: 900, vy: 0, ttl: 1, radius: 8, hit: HIT, skill: 'tir_vif', seen: new Set() }); run(w, 0.4); }
    expect(w.hideout!.open).toBe(true);
  });
  it('la source soigne, remplit les fioles et renforce', () => {
    const w = cave('source');
    crack(w);
    Object.assign(w.hero, { life: 5, lifeCharges: 0, manaCharges: 0 });
    place(w, w.hideout!.x, w.hideout!.y); run(w, 0.1);
    expect([w.hero.life, w.hero.lifeCharges, w.hero.buff?.more]).toEqual([w.stats.life, w.character.flaskMax, D.kinds.source.more]);
  });
  it('le navet cousu d\'or dort au fond', () => {
    const w = cave('magot');
    crack(w);
    expect(w.enemies.filter((e) => e.treasure && e.state === 'sleep').length).toBe(1);
  });
  it('au goûter, on peut s\'asseoir : personne n\'attaque, et on reçoit sa part', () => {
    const w = cave('gouter');
    crack(w);
    expect(w.enemies.filter((e) => e.guest).length).toBe(D.kinds.gouter.guests);
    place(w, w.hideout!.x, w.hideout!.y); run(w, D.kinds.gouter.wait + 0.2);
    expect(said(w)).toContain('served');
    expect(w.enemies.every((e) => e.state === 'sleep')).toBe(true);
  });
  it('frapper un invité lève toute la table et perd le cadeau', () => {
    const w = cave('gouter');
    crack(w);
    run(w, 0.05);
    const e = w.enemies[0]!;
    hit(w, e.x, e.y);
    expect(w.enemies.filter((o) => o.pack === TABLE).every((o) => o.state !== 'sleep' && !o.guest)).toBe(true);
    place(w, w.hideout!.x, w.hideout!.y); run(w, 4);
    expect(said(w)).toContain('spoiled'); expect(said(w)).not.toContain('served');
  });
});

describe('carillon', () => {
  const listen = (w: World) => { for (let i = 0; i < 900 && w.riddle!.state !== 'listen'; i++) w.step(IDLE); expect(w.riddle!.state).toBe('listen'); };
  const ringBell = (w: World, k: number) => { const s = w.riddle!.spots[k]!; hit(w, s.x, s.y); run(w, 0.3); };
  it('rejouer trois mélodies de plus en plus longues donne le butin', () => {
    const w = bells();
    place(w, c, c);
    D.riddles.carillon.rounds.forEach((n) => { listen(w); expect(w.riddle!.melody.length).toBe(n); for (const k of [...w.riddle!.melody]) ringBell(w, k); });
    expect([w.riddle!.state, tally(w).found]).toEqual(['won', 1]);
    expect(w.events.filter((e) => e.type === 'drop').length).toBe(3);
  });
  it('une fausse note relance une autre mélodie de même longueur, sans autre peine', () => {
    const w = bells();
    place(w, c, c); listen(w);
    ringBell(w, (w.riddle!.melody[0]! + 1) % 4);
    expect([w.riddle!.state, said(w).includes('wrong'), w.riddle!.round]).toEqual(['play', true, 0]);
  });
  it('il se tait quand on s\'éloigne ou qu\'un monstre approche', () => {
    const w = bells();
    place(w, c, c); listen(w);
    w.spawn('escargot', c + 100, c);
    run(w, 0.1);
    expect(w.riddle!.state).toBe('idle');
  });
});

describe('nain de trop', () => {
  it('lui seul suit le héros des yeux, et il fait semblant de près', () => {
    const w = gnomes();
    place(w, c, c + 250);
    expect([0, 1, 2, 3, 4].map((i) => peeks(w, w.riddle!, i))).toEqual([false, false, true, false, false]);
    place(w, c, c + 60);
    expect(peeks(w, w.riddle!, 2)).toBe(false);
  });
  it('le démasquer donne le butin', () => {
    const w = gnomes();
    hit(w, w.riddle!.spots[2]!.x, w.riddle!.spots[2]!.y);
    expect([w.riddle!.state, tally(w).found]).toEqual(['won', 1]);
  });
  it('chaque erreur réveille des monstres ; à la dernière, il s\'enfuit', () => {
    const w = gnomes();
    [0, 1, 3].forEach((k) => {
      hit(w, w.riddle!.spots[k]!.x, w.riddle!.spots[k]!.y);
      expect(w.enemies.length).toBe(D.riddles.intrus.guards);
      w.enemies.length = 0; run(w, 0.4);
    });
    expect([w.riddle!.state, tally(w).found, said(w).filter((s) => s === 'smashed').length]).toEqual(['lost', 0, 3]);
  });
  it('tant que des monstres dorment dans la salle, l\'énigme attend et le dit', () => {
    const w = gnomes();
    w.spawn('escargot', 90, 90).state = 'sleep';
    hit(w, w.riddle!.spots[2]!.x, w.riddle!.spots[2]!.y);
    expect([w.riddle!.state, said(w)]).toEqual(['idle', ['busy']]);
  });
  it('une compétence de zone n\'abîme pas les nains', () => {
    const w = gnomes();
    w.source = w.character.loadout[2]!;
    w.strike(c, c, 300, HIT, new Set());
    expect(w.riddle!.broken.some(Boolean)).toBe(false);
  });
});

describe('vitrine', () => {
  const open = () => { const w = cave('vitrine'); crack(w); run(w, 0.05); return w; };
  it('trois objets sont exposés ; en choisir un fait disparaître les autres', () => {
    const w = open(), [a, b] = w.hideout!.wares;
    expect(w.hideout!.wares.length).toBe(3);
    for (const o of w.hideout!.wares) expect([w.zone!.map.isSolid(Math.floor(o.x / TILE), Math.floor(o.y / TILE)), ['rare', 'unique', 'set'].includes(o.item.rarity)]).toEqual([false, true]);
    place(w, b!.x, b!.y); run(w, 0.1);
    expect(said(w)).not.toContain('chosen');
    for (let i = 0; i < 180 && !w.hideout!.taken; i++) w.step({ ...IDLE, attack: true });
    expect([w.hideout!.taken, a!.state, b!.state]).toEqual([true, 'lost', 'won']);
    expect([w.events.filter((e) => e.type === 'drop').length, [...w.items.map((i) => i.item), ...w.character.bag].includes(b!.item)]).toEqual([1, true]);
  });
  it('s\'en approcher sans rien tenir ne prend rien', () => {
    const w = open();
    for (const o of w.hideout!.wares) { place(w, o.x, o.y); run(w, 1.5); }
    expect(w.hideout!.taken).toBe(false);
  });
});

describe('bibliothèque et piñata', () => {
  it('le livre donne de l\'expérience, une seule fois', () => {
    const w = cave('bibliotheque'), before = w.character.xp;
    crack(w);
    place(w, w.hideout!.x, w.hideout!.y); run(w, 1);
    expect(said(w).filter((s) => s === 'read').length).toBe(1);
    expect(w.character.level > 1 || w.character.xp > before).toBe(true);
  });
  const beat = (w: World, n: number) => { for (let i = 0; i < n; i++) { hit(w, w.hideout!.x, w.hideout!.y); run(w, 0.3); } };
  it('assez de coups à temps la font éclater', () => {
    const w = cave('pinata'); crack(w); beat(w, D.kinds.pinata.goal);
    expect(said(w)).toContain('candy'); expect(w.hideout!.taken).toBe(true);
  });
  it('trop lent, elle s\'en va, mais les coups ont rapporté des épluchures', () => {
    const w = cave('pinata'), had = w.character.materials.epluchure; crack(w); beat(w, 3); run(w, D.kinds.pinata.seconds);
    expect(said(w)).toContain('gone'); expect(said(w)).not.toContain('candy');
    expect(w.character.materials.epluchure).toBe(had + 3);
  });
  it('elle attend le premier coup pour compter', () => {
    const w = cave('pinata'); crack(w); run(w, 15);
    expect(w.hideout!.taken).toBe(false);
  });
});

const row = (kind: 'bonneteau' | 'lanternes', n: number, code?: number[]) => room({ riddle: { kind, room: 0, x: c, y: c, odd: 1, spots: Array.from({ length: n }, (_, k) => ({ x: c + (k - (n - 1) / 2) * 110, y: c })), ...(code && { code }) } });
const strike = (w: World, k: number) => { const s = w.riddle!.spots[k]!; hit(w, s.x, s.y); run(w, 0.35); };

describe('jeu des pots', () => {
  const wait = (w: World) => { for (let i = 0; i < 1200 && w.riddle!.state !== 'listen'; i++) w.step(IDLE); expect(w.riddle!.state).toBe('listen'); };
  it('suivre le navet trois fois de suite donne le butin', () => {
    const w = row('bonneteau', 3); place(w, c, c + 90);
    for (let k = 0; k < D.riddles.bonneteau.rounds.length; k++) { wait(w); expect([...w.riddle!.pots].sort()).toEqual([0, 1, 2]); strike(w, w.riddle!.pots[1]!); }
    expect([w.riddle!.state, said(w).filter((s) => s === 'swap').length]).toEqual(['won', D.riddles.bonneteau.rounds.reduce((n, r) => n + r.swaps, 0)]);
  });
  it('se tromper montre où on a frappé et recommence la même manche', () => {
    const w = row('bonneteau', 3); place(w, c, c + 90); wait(w);
    run(w, 0.7); strike(w, w.riddle!.pots[0]!);
    expect([w.riddle!.state, w.riddle!.round, said(w).includes('empty')]).toEqual(['play', 0, true]);
    wait(w);
  });
  it('frapper pendant le mélange ne compte pas', () => {
    const w = row('bonneteau', 3); place(w, c, c + 90); run(w, 1); strike(w, 1);
    expect([w.riddle!.round, w.riddle!.state]).toEqual([0, 'play']);
  });
});

describe('lanternes', () => {
  it('chaque coup change la lanterne et ses voisines ; tout allumer donne le butin', () => {
    const w = row('lanternes', 5, flip(flip([1, 1, 1, 1, 1], 0), 3));
    strike(w, 0); expect(w.riddle!.lit).toEqual([1, 1, 0, 0, 0]);
    strike(w, 3); expect(w.riddle!.state).toBe('won');
  });
  it('un double coup au même endroit ne défait rien, mais on peut y revenir ensuite', () => {
    const w = row('lanternes', 5, [0, 0, 0, 0, 0]);
    strike(w, 2); strike(w, 2); expect(w.riddle!.lit).toEqual([0, 1, 1, 1, 0]);
    run(w, 0.5); strike(w, 2); expect(w.riddle!.lit).toEqual([0, 0, 0, 0, 0]);
  });
  it('la disposition de départ n\'est jamais gagnée et a toujours une solution', () => {
    let seen = 0;
    for (let seed = 0; seed < 150; seed++) {
      const r = generateZone(DATA, 'neiges', seed, 5).secrets?.riddle;
      if (r?.kind !== 'lanternes') continue;
      seen++;
      expect(r.code!.includes(0)).toBe(true);
      const solved = Array.from({ length: 32 }, (_, m) => [0, 1, 2, 3, 4].filter((k) => m & (1 << k)).reduce(flip, r.code!)).some((l) => l.every((v) => v === 1));
      expect(solved).toBe(true);
    }
    expect(seen).toBeGreaterThan(15);
  });
});

describe('paires de seaux', () => {
  const pails = () => room({ riddle: { kind: 'paires', room: 0, x: c, y: c, odd: 0, code: [0, 1, 2, 0, 1, 2], spots: Array.from({ length: 6 }, (_, k) => ({ x: c + ((k % 3) - 1) * 115, y: c + (k < 3 ? -58 : 58) })) } });
  it('trouver les trois paires donne le butin', () => {
    const w = pails();
    for (const k of [0, 3, 1, 4, 2, 5]) strike(w, k);
    expect([w.riddle!.state, said(w).filter((s) => s === 'pair').length]).toEqual(['won', 3]);
  });
  it('deux seaux différents se referment, et la troisième erreur dérange un crabe', () => {
    const w = pails();
    for (let n = 0; n < 3; n++) { strike(w, 0); strike(w, 1); expect(w.riddle!.up.filter(Boolean).length).toBe(2); expect(w.enemies.length).toBe(n === 2 ? 1 : 0); run(w, D.riddles.paires.show); expect(w.riddle!.up.some(Boolean)).toBe(false); }
  });
});
