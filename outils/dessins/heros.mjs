// Héros, tenues, armes en main et montures : `node outils/dessins/heros.mjs` refait src/dragon/images/heros.png, armes.png, montures.png et src/dragon/heros.json.
// Le corps et l'arme sont deux dessins faits avec les mêmes gestes : l'arme est déjà découpée là où le corps la cache, le jeu n'a qu'à la poser par-dessus.
// Essai : `node outils/dessins/heros.mjs <tenues|armes|montures> <dossier> [noms,séparés]` écrit une planche agrandie.
import fs from 'node:fs';
import os from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { add, hash, hex, Img, lerp, M, Model, mul, norm, render, S2 } from './px.mjs';
import { human } from './modeles.mjs';

const { sin, cos, PI, abs, min, max, floor } = Math, TAU = PI * 2;
const ramp = (...c) => c.map(hex);
Object.assign(M, {
  automne: ramp('#2a0f1c', '#5c1f22', '#9c3b26', '#d06c30', '#f2a850'), rouille: ramp('#240d1c', '#4a1826', '#7e2a2a', '#b04a30', '#de8644'),
  jaune: ramp('#2e1a26', '#6b4422', '#b3812a', '#e2b93c', '#fbe88a'), ciel: ramp('#16204a', '#2c4a80', '#4f7cb4', '#86b4dc', '#cfe8f8'), rose: ramp('#33163a', '#6d2f5a', '#b05a84', '#e094b0', '#ffd0dc'),
  feuille: ramp('#14261e', '#2a4f2c', '#4c8440', '#7eb850', '#c2e486'), carton: ramp('#2a1a24', '#573a34', '#8f6546', '#c0935f', '#e6c48e'), paille: ramp('#2e1c26', '#6b4a30', '#a87e42', '#d8b460', '#f6e29a'), mie: ramp('#3a1a22', '#7a3c26', '#b86c34', '#e2a254', '#f8dc98'),
});
const HERO = [112, 104, 50, 78], YAW = [0, 90, 180, 270], HIP = 13;
const swing = (h) => { const a = -2.1 + 3.5 * min(1, h * 1.35); return [cos(a), sin(a)]; };

// --- Les gestes : un par famille d'arme, communs à tous les corps
const POSES = {
  lame: (h) => { if (h == null) return { r: [5, -6.5, 6], l: [4, 8, 3] }; const s = swing(h); return { r: [8 * s[0] + 1, 8 * s[1] - 1, 7], l: [7 * s[0] + 1, 7 * s[1] + 2, 6] }; },
  faux: (h) => { if (h == null) return { r: [5, -7, 5], l: [4, 7, 4] }; const s = swing(h); return { r: [7 * s[0] + 1, 7 * s[1] - 1, 6], l: [5 * s[0] + 1, 5 * s[1] + 3, 8] }; },
  arc: (h) => (h == null ? { l: [6, 7.5, 5], r: [3, -7.5, 3] } : { l: [10, 3, 10.5], r: [2 - 3 * min(1, h * 1.6) * (h < 0.75 ? 1 : 0), -5, 10.5] }),
  plume: (h) => (h == null ? { r: [4.5, -8, 6], l: [6, 6, 6] } : { r: [7, -7, 8 + 6 * min(1, h * 1.6)], l: [9, 5, 9] }),
  selle: () => ({ r: [7.5, -3.4, 5], l: [7.5, 3.4, 5] }),
};
const FAMILIES = ['lame', 'faux', 'arc', 'plume'];
const book = (m, l) => { m.group(); m.box(add(l, [1.5, 0, 1]), [2.8, 3.2, 0.9], 'violet'); m.box(add(l, [1.5, 0, 1.7]), [2.4, 2.8, 0.7], 'bone'); };

// --- Les corps
const skirt = (m, mat, len, flare, o = {}) => { m.group(1.2); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, k = o.wave ? 0.5 * sin(a * 3) : 0; m.cone([cos(a) * 2.4, sin(a) * 3, 3], [cos(a) * (flare + k), sin(a) * (flare + 0.6 + k), -len], 2.4, o.end ?? 1.9, o.mats ? o.mats[i % o.mats.length] : mat, { tex: 'cloth' }); } };
const pack = (m, mat, strap) => { m.group(1.4); m.box([-6.4, 0, 6.6], [2.5, 4.2, 4.6], mat, { rd: 1.6 }); m.group(); m.box([-8.6, 0, 5], [0.9, 2.9, 2.1], strap, { rd: 0.6 }); for (const s of [-1, 1]) m.cone([-3.4, s * 4, 11.6], [3.4, s * 4, 9.6], 0.8, 0.8, strap); };
const brim = (m, z, r, mat, h = 0.8, x = 0) => { m.group(0.8); m.cyl([x, 0, z], [x, 0, z + h], r, mat); };
const foliage = (m, c, r, n, mats, k = 1) => { for (let i = 0; i < n; i++) { const a = i * 2.4, e = hash(i, 3) * 1.4; m.group(); m.cone(add(c, [cos(a) * r * cos(e) * 0.7, sin(a) * r * cos(e) * 0.7, r * sin(e) * 0.8]), add(c, [cos(a) * r * cos(e) * 1.35, sin(a) * r * cos(e) * 1.35, r * sin(e) * 1.2 - 1.4]), 1.7 * k, 0.3, mats[i % mats.length]); } };
const LOOKS = {
  sweat: { cloth: 'leather', arm: 'bone', leg: 'brown', boot: 'leather', scarf: 'red', hair: 'brown', gear: (m) => { pack(m, 'brown', 'sand'); m.group(1.2); m.oval([-3.6, 0, 11.4], [3, 5, 2.4], 'leather'); m.group(); for (const s of [-1, 1]) m.cone([4.7, s * 1.5, 9.6], [5.1, s * 1.7, 5.6], 0.55, 0.55, 'white'); } },
  cire: { cloth: 'jaune', arm: 'jaune', leg: 'night', boot: 'teal', hood: 'jaune', face: true, belt: 'jaune', gear: (m) => { skirt(m, 'jaune', 5, 7.4); m.group(); for (const z of [9, 5.6]) m.ball([5.2, 0, z], 0.9, 'pit'); }, hat: (m, z) => { m.group(1); m.cone([-1, 0, z + 4.4], [5.6, 0, z + 4.4], 4.6, 3, 'jaune'); } },
  jardinier: { cloth: 'bone', arm: 'bone', leg: 'green', boot: 'brown', hair: 'brown', scarf: 'red', belt: 'green', glove: 'sand', gear: (m) => { m.group(1); m.box([3.2, 0, 5.4], [2.2, 4, 3.6], 'green', { rd: 1 }); m.group(); m.box([5.6, 0, 5], [0.6, 2, 1.5], 'moss'); m.cone([6, -0.8, 6.4], [6.4, -1.2, 9.4], 0.7, 0.3, 'automne'); for (const s of [-1, 1]) { m.cone([4.2, s * 3, 8.6], [0, s * 3.6, 12.8], 0.9, 0.9, 'green'); m.ball([4.9, s * 3, 8.4], 0.8, 'gold'); } }, hat: (m, z) => { brim(m, z + 3, 9.6, 'paille', 0.9); m.cone([0, 0, z + 3.4], [-0.6, 0, z + 7.4], 5.2, 3.6, 'paille'); m.group(); m.cyl([0, 0, z + 4], [0, 0, z + 5.2], 5.5, 'red'); } },
  pyjama: { cloth: 'ciel', arm: 'ciel', leg: 'ciel', boot: 'rose', hair: 'brown', belt: 'ciel', gear: (m) => { skirt(m, 'ciel', 2.6, 5.6); m.group(1); for (const [x, y, z] of [[4.6, -2, 7.6], [4.8, 2.2, 3.4], [-4.6, 1.6, 7]]) for (const d of [-1.3, 0, 1.3]) m.ball([x, y + d, z + (d ? 0 : 0.7)], 1.15, 'white'); }, hat: (m, z) => { m.group(1); m.cyl([0, 0, z + 2.6], [0, 0, z + 4.2], 5.5, 'white'); m.cone([0, 0, z + 4], [-3, 1, z + 10], 5, 3.2, 'ciel'); m.cone([-3, 1, z + 10], [-9, 3, z + 8], 3.2, 1.4, 'ciel'); m.group(); m.ball([-10.4, 3.6, z + 5.6], 2.3, 'white', { tex: 'fur' }); } },
  carton: { cloth: 'carton', arm: 'steel', leg: 'dsteel', boot: 'red', belt: 'dsteel', gear: (m) => { m.group(); m.cyl([0, 0, -4], [0, 0, 11], 6.6, 'carton', { tex: 'rough' }); m.cyl([0, 0, 0.6], [0, 0, 2.2], 7, 'red'); m.cyl([0, 0, 8.6], [0, 0, 9.6], 7, 'dsteel'); m.group(); m.oval([6.6, 0, 5.6], [0.8, 2.4, 2.4], 'eBlue', { lit: -1.4 }); for (const a of [PI * 0.75, -PI * 0.75, PI]) { m.group(); m.tri([cos(a) * 6, sin(a) * 6, 5], [cos(a) * 6, sin(a) * 6, -4], [cos(a) * 12, sin(a) * 12, -7], 0.9, 'red'); } }, hat: (m, z) => { m.group(1); m.cyl([-1.4, 0, z - 1], [-1.4, 0, z + 5], 5.4, 'carton'); m.cone([-1, 0, z + 5], [-1, 0, z + 14], 5.4, 0.5, 'red'); m.group(); m.cyl([-1, 0, z + 4.4], [-1, 0, z + 5.6], 6, 'dsteel'); m.ball([-1, 0, z + 14.6], 1.2, 'eGold'); } },
  rhubarbe: { cloth: 'rose', arm: 'thorn', leg: 'green', boot: 'moss', hair: 'brown', belt: 'gold', glove: 'green', gear: (m) => { skirt(m, 'rose', 5.6, 7, { mats: ['rose', 'thorn'], end: 1.2 }); m.group(); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; m.cone([cos(a) * 3, sin(a) * 4.4, 12.4], [cos(a) * 7.6, sin(a) * 9.6, 14], 1.9, 0.3, 'feuille'); } }, hat: (m, z) => { m.group(); m.cyl([0, 0, z + 2.6], [0, 0, z + 4.4], 5.5, 'feuille'); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; m.cone([cos(a) * 4.6, sin(a) * 4.6, z + 3.6], [cos(a) * 6, sin(a) * 6, z + 9.6], 1.6, 1.2, 'rose'); m.cone([cos(a) * 6, sin(a) * 6, z + 9.6], [cos(a) * 7.4, sin(a) * 7.4, z + 13], 2, 0.4, 'feuille'); } } },
  taupin: { cloth: 'mole', arm: 'sand', leg: 'mole', boot: 'dsteel', hair: 'brown', belt: 'dsteel', glove: 'leather', gear: (m) => { m.group(); for (const s of [-1, 1]) { m.cone([4.6, s * 2.8, 3], [1, s * 3.6, 12.8], 0.95, 0.95, 'gold'); m.cone([-4.4, 0, 3], [-1, s * 3.6, 12.8], 0.95, 0.95, 'gold'); m.ball([5.2, s * 2.8, 3.2], 1, 'eGold'); } m.cone([-7, -6, 0], [-6, 5, 13], 0.8, 0.8, 'wood'); m.cone([-8.6, 1, 13.4], [-3.6, 8, 11.4], 1.3, 0.4, 'steel'); }, hat: (m, z) => { m.group(1); m.oval([0, 0, z + 2.8], [5.8, 5.6, 4.6], 'gold'); brim(m, z + 1.8, 7, 'gold', 0.8, 0.6); m.group(); m.cone([4.6, 0, z + 5], [6.6, 0, z + 5], 2, 2, 'dsteel'); m.ball([7.4, 0, z + 5], 1.9, 'eGold', { lit: 1 }); } },
  atchoum: { cloth: 'white', arm: 'white', leg: 'bstone', boot: 'white', hood: 'white', face: true, belt: 'leather', hand: 'bstone', cape: null, gear: (m) => { m.group(1.4); m.oval([0, 0, 6], [6, 6.8, 6.6], 'white', { tex: 'fur' }); skirt(m, 'white', 3.6, 7); m.group(); m.box([6.2, 0, 4.4], [0.8, 2.2, 1.8], 'blue'); m.tri([6.8, -1.6, 5.8], [6.8, 1.8, 5.8], [7.2, 0.6, 9], 0.5, 'red'); }, hat: (m, z) => { m.group(1); for (let i = 0; i < 9; i++) { const a = 0.7 + (i / 8) * (TAU - 1.4); m.cone([cos(a) * 4.6 + 1, sin(a) * 4.8, z + 1], [cos(a) * 6.6 + 1.4, sin(a) * 6.8, z + 1 + sin(i * 2) * 1.4], 2.2, 0.8, 'white', { tex: 'fur' }); } for (const s of [-1, 1]) { m.group(0.6); m.cone([-0.6, s * 4, z + 4.6], [-2, s * 8.6, z + 7], 1.7, 1.1, 'ice'); m.cone([-2, s * 8.6, z + 7], [0, s * 9.8, z + 12], 1.1, 0.3, 'ice'); } } },
  odile: { cloth: 'ice', arm: 'white', leg: 'lilac', boot: 'ice', hair: 'lilac', belt: 'violet', gear: (m) => { m.group(0.8); m.cyl([0, 0, -0.6], [0, 0, 0.8], 9.6, 'white'); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; m.cone([cos(a) * 7, sin(a) * 7, 0.4], [cos(a) * 12, sin(a) * 12, -1.6 - (i & 1)], 1.9, 0.4, i % 3 ? 'white' : 'ice'); } for (const s of [-1, 1]) { m.group(0.8); for (let i = 0; i < 4; i++) m.cone([-3, s * 3, 10], [-8 - i * 0.8, s * (13 - i * 2), 17 - i * 4.2], 1.6, 0.4, i & 1 ? 'white' : 'ice'); } }, hat: (m, z) => { m.group(); m.cyl([0, 0, z + 3.6], [0, 0, z + 4.8], 5, 'steel'); m.ball([4.8, 0, z + 5], 1.3, 'eViolet'); for (const [y, h] of [[0, 9], [-2.6, 7], [2.6, 7]]) m.cone([0, y * 0.6, z + 5], [-3.4, y * 1.6, z + 3.4 + h], 1.8, 0.4, y ? 'ice' : 'white'); } },
  bernard: { cloth: 'coral', arm: 'skin', leg: 'sand', boot: 'brown', hair: 'brown', belt: 'sand', gear: (m) => { m.group(); for (const s of [-1, 1]) m.cone([0, s * 6.2, 10.8], [-0.4, s * 7.4, 8], 3, 2.8, 'coral', { tex: 'cloth' }); for (const [x, y, z] of [[4.4, -2.4, 7.4], [4.6, 2.4, 4], [4, 3, 10], [-4.4, 2.6, 6], [0, 6.8, 5], [0, -6.6, 6]]) m.ball([x, y, z], 1.25, 'gold'); m.group(1.2); m.oval([-7.4, 0, 6.6], [4.4, 5.6, 6], 'sand', { tex: 'rough' }); m.group(); for (let i = 0; i < 4; i++) m.cone([-9, 0, 2], [-10.4 + i * 0.6, -4.4 + i * 3, 10.6], 0.8, 0.8, 'bone'); }, hat: (m, z) => { m.group(); m.box([4.8, 0, z + 0.4], [0.7, 4.2, 1.5], 'pit'); m.box([5.4, -2, z + 0.9], [0.4, 1, 0.4], 'eBlue'); for (const s of [-1, 1]) m.box([2, s * 4.4, z + 0.8], [2.8, 0.5, 0.5], 'pit'); m.group(1); brim(m, z + 3, 7.6, 'paille', 0.7); m.cone([0, 0, z + 3.4], [0, 0, z + 6.4], 5, 4.2, 'paille'); } },
  maurice: { cloth: 'white', arm: 'white', leg: 'red', boot: 'night', hair: 'brown', belt: 'red', gear: (m) => { m.group(); for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, b = ((i + 1) / 18) * TAU; m.cone([cos(a) * 8.2, sin(a) * 8.6, 2], [cos(b) * 8.2, sin(b) * 8.6, 2], 2.5, 2.5, floor(i / 3) % 2 ? 'white' : 'red'); } m.group(); m.cone([4.6, -2, 11.6], [5.6, 0, 8], 0.4, 0.4, 'gold'); m.cone([4.6, 2, 11.6], [5.6, 0, 8], 0.4, 0.4, 'gold'); m.ball([6, 0, 7.4], 1.2, 'eGold'); }, hat: (m, z) => { m.group(1); m.oval([-0.4, 0, z + 4], [5.6, 5.4, 3.4], 'red'); m.group(); m.box([5, 0, z + 3], [3.2, 3.8, 0.6], 'red'); m.box([4.9, 0, z + 5], [0.7, 1.5, 1.2], 'white'); } },
  feuilles: { cloth: 'rouille', arm: 'automne', leg: 'brown', boot: 'leather', hood: 'automne', face: true, cape: 'automne', belt: 'gold', gear: (m) => { skirt(m, 'automne', 8, 7.6, { mats: ['automne', 'rouille', 'automne', 'jaune'], end: 0.7, wave: 1 }); for (const s of [-1, 1]) foliage(m, [-0.6, s * 6, 11.4], 3.6, 5, ['automne', 'jaune', 'rouille']); m.group(); m.ball([4.8, 0, 11], 1.4, 'eOrange'); }, hat: (m, z) => { foliage(m, [-1.4, 0, z + 2.6], 4.6, 11, ['automne', 'rouille', 'jaune'], 0.95); } },
  // Les quatre autres héros.
  briselame: { only: 'lame', big: 1.1, cloth: 'dsteel', plate: 'steel', leg: 'dsteel', boot: 'dsteel', helm: 'steel', crest: 'red', cape: 'red', glove: 'dsteel', hand: 'steel' },
  tisse_vent: { only: 'arc', cloth: 'teal', leg: 'brown', boot: 'leather', hood: 'teal', face: true, cape: 'teal', quiver: true, arm: 'leather' },
  encriere: { only: 'plume', robe: true, cloth: 'blue', arm: 'blue', leg: 'night', boot: 'night', hair: 'lilac', braid: true, belt: 'lilac' },
  faucheuse: { only: 'faux', robe: true, cloth: 'night', arm: 'night', leg: 'night', boot: 'night', hood: 'violet', cape: 'violet', belt: 'lilac', eye: 'eViolet', hand: 'bone' },
};
/** `a` : 0 repos, 1 marche, 2 coup. */
const STEPS = [4, 6, 5], step = (a, i) => (a === 0 ? { idle: i / 4 } : a === 1 ? { walk: i / 6 } : { hit: (i + 0.6) / 5 });
const body = (look, family, a, i, extra = {}) => human({ ...look, ...step(a, i), ...extra, pose: POSES[family], gear: (m, r, l, p, h) => { look.gear?.(m, r, l, p, h); if (family === 'plume') book(m, l); } });
/** Le corps nu qui sert à découper les armes et les montures. */
const REF = { cloth: 'bone', leg: 'bone', boot: 'bone', hair: 'bone', face: true };

// --- Les armes. `r`, `l` : mains ; `u` : direction de la lame ; `s` : vers le tranchant.
const basis = (u) => { const s = norm([u[2], 0, -u[0]].every((v) => abs(v) < 0.01) ? [0, 0, 1] : [u[2], 0, -u[0]]), n = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]]; return [s, n]; };
const LAMES = {
  parapluie: (m, at) => { m.group(); m.cone(at(-3), at(4), 0.8, 0.8, 'wood'); m.cone(at(-3), at(-4.6, 2.2), 0.9, 0.9, 'wood'); m.cone(at(-4.6, 2.2), at(-3, 3.8), 0.9, 0.8, 'wood'); m.group(0.8); m.cone(at(5), at(11), 3.2, 2.7, 'red', { tex: 'cloth' }); m.cone(at(11), at(22), 2.7, 0.9, 'red', { tex: 'cloth' }); m.group(); for (const s of [-1, 1]) m.cone(at(5, s * 2.8), at(21, s * 0.6), 0.5, 0.4, 'blood'); m.cone(at(22), at(26), 0.7, 0.3, 'steel'); m.cyl(at(12), at(13.4), 2.9, 'gold'); },
  origine: (m, at, box) => { m.group(); m.cone(at(-3), at(2), 0.8, 0.8, 'leather'); m.cone(at(2, -3), at(2, 3), 0.9, 0.9, 'gold'); m.group(); box(14, 12, 0.7, 2.6, 'steel'); m.cone(at(26), at(29), 2, 0.3, 'steel'); m.group(); m.cone(at(4), at(22), 0.6, 0.4, 'eGold'); },
  baguette: (m, at) => { m.group(1); m.cone(at(-3), at(4), 1.9, 2.8, 'mie'); m.cone(at(4), at(21), 2.9, 2.8, 'mie', { tex: 'rough' }); m.cone(at(21), at(26), 2.8, 1.2, 'mie'); m.group(); for (const d of [6, 11, 16, 21]) m.cone(at(d, -1.8, 1.8), at(d + 2.6, 1.8, 1.8), 0.9, 0.9, 'white'); m.group(); m.cyl(at(-1), at(1.6), 2.5, 'bone'); },
  crayon: (m, at) => { m.group(); m.cone(at(-4), at(-2), 2.4, 2.4, 'rose'); m.cyl(at(-2), at(1), 2.5, 'steel'); m.cyl(at(1), at(20), 2.4, 'jaune'); m.group(); m.cone(at(2, 0, 1.9), at(19, 0, 1.9), 0.7, 0.7, 'gold'); m.group(0.6); m.cone(at(20), at(25), 2.4, 1, 'mie'); m.group(); m.cone(at(25), at(28), 1.1, 0.2, 'pit'); },
  tige: (m, at) => { m.group(0.8); m.cone(at(-4), at(17), 1.7, 2.2, 'thorn', { tex: 'wood' }); m.group(); for (const [d, s] of [[2, 1], [7, -1], [12, 1]]) m.cone(at(d, s * 1.6), at(d + 1.4, s * 4.6), 0.9, 0.2, 'bone'); for (const [d, s, k] of [[16, 0, 11], [16, 1, 9], [16, -1, 9], [13, 1, 7], [13, -1, 7]]) { m.group(0.6); m.cone(at(d), at(d + k * 0.6, s * k * 0.5), 1.8, 2.7, 'green', { tex: 'rough' }); m.cone(at(d + k * 0.6, s * k * 0.5), at(d + k, s * k * 0.85), 2.7, 0.3, 'green'); } },
};
const curve = (m, b, u, side, mat, tip, o = {}) => { m.group(0.6); let q = b; const n = o.n ?? 6, L = o.len ?? 17, w = o.w ?? 2.5; for (let i = 1; i <= n; i++) { const t = i / n, p = add(b, add(mul(side, t * L), mul(u, 3 * sin(t * 2.6) - t * t * 7))); m.cone(q, p, w * (1.12 - t), w * (1 - t) + 0.35, i > n - 2 ? tip : mat); q = p; } };
const FAUX = {
  origine: (m, a, b, u, side) => { m.group(); m.cone(a, b, 0.95, 0.95, 'wood'); curve(m, b, u, side, 'steel', 'eViolet'); m.group(); m.ball(b, 1.7, 'gold'); },
  balai: (m, a, b, u, side) => { m.group(); m.cone(a, b, 1, 1, 'wood'); m.group(0.8); m.cone(b, add(b, mul(side, 6)), 1.8, 3.4, 'paille', { tex: 'fur' }); for (let i = -2; i <= 2; i++) m.cone(add(b, mul(side, 5)), add(b, add(mul(side, 15 - abs(i)), mul(u, i * 2.6 - 2))), 2.2, 0.8, 'paille', { tex: 'fur' }); m.group(); m.cyl(add(b, mul(side, 2.4)), add(b, mul(side, 4.2)), 3.2, 'violet'); m.ball(add(b, mul(side, 3.3)), 1.4, 'eGold'); },
  croissant: (m, a, b, u, side) => { m.group(); m.cone(a, b, 1, 1, 'night'); for (const d of [0.3, 0.55]) m.ball(lerp(a, b, d), 1.5, 'gold'); m.group(0.5); const c = add(b, add(mul(side, 6.5), mul(u, -4))); let q = null; for (let i = 0; i <= 12; i++) { const t = -0.5 + (i / 12) * 4.1, k = sin((i / 12) * PI), p = add(c, add(mul(side, -cos(t) * 8.6), mul(u, sin(t) * 8.6))); if (q) m.cone(q[0], p, q[1], 0.4 + 2.6 * k, 'eGold', { lit: -1.6 }); q = [p, 0.4 + 2.6 * k]; } },
  palme: (m, a, b, u, side) => { m.group(); m.cone(a, b, 1.2, 1, 'wood', { tex: 'wood' }); m.group(); let q = b; for (let i = 1; i <= 7; i++) { const t = i / 7, p = add(b, add(mul(side, t * 19), mul(u, 5 * sin(t * 2.4) - t * t * 9))); m.cone(q, p, 1.1, 0.8, 'moss'); for (const d of [-1, 1]) { const k = 7.4 * sin(0.5 + t * 2.3); m.group(0.4); m.cone(p, add(p, add(mul(side, 2.6), mul(u, d * k))), 1.5, 0.3, d > 0 ? 'green' : 'moss'); } q = p; } },
};
const bow = (mat, bend, deco, string = 'bone', shot = 'eGreen') => (m, r, l, h) => {
  const U = [0.18, 0.12, 1], pt = (t) => add(l, add(mul(U, t * 11), [bend(t), 0, 0])), drawn = h != null && h < 0.75;
  m.group(0.6); for (let i = -6; i < 6; i++) m.cone(pt(i / 6), pt((i + 1) / 6), 1.25 - abs(i + 0.5) * 0.06, 1.25 - abs(i + 0.5) * 0.06, mat); deco?.(m, pt, l);
  m.group(); if (drawn) { m.cone(pt(1), r, 0.35, 0.35, string); m.cone(pt(-1), r, 0.35, 0.35, string); m.cone(r, add(l, [6, 0, 0]), 0.6, 0.6, 'bone'); m.ball(add(l, [7, 0, 0]), 1.2, shot); } else m.cone(pt(1), pt(-1), 0.35, 0.35, string);
};
const ARCS = {
  origine: bow('wood', (t) => (1 - t * t) * 3.4 - 1.4, (m, pt) => { m.ball(pt(1), 1.2, 'gold'); m.ball(pt(-1), 1.2, 'gold'); }),
  cintre: bow('mie', (t) => (1 - abs(t)) * 5 - 1.6, (m, pt, l) => { m.group(); const a = pt(0); m.cone(a, add(a, [3, 0, 0]), 0.8, 0.8, 'steel'); m.cone(add(a, [3, 0, 0]), add(a, [5.4, 0, 2]), 0.8, 0.8, 'steel'); m.cone(add(a, [5.4, 0, 2]), add(a, [4, 0, 4.4]), 0.8, 0.7, 'steel'); }, 'steel', 'eGold'),
  givre: bow('ice', (t) => (1 - t * t) * 4 - 1.4, (m, pt) => { m.group(); for (const t of [-0.75, -0.35, 0.35, 0.75]) m.cone(pt(t), add(pt(t), [4.6, 0, t * 4.4]), 1.5, 0.2, 'white'); for (const s of [-1, 1]) m.cone(pt(s), add(pt(s), [-2, 0, s * 3.4]), 1.2, 0.2, 'white'); m.ball(pt(0), 1.8, 'eBlue'); }, 'eBlue', 'eBlue'),
  harpe: bow('gold', (t) => 4.4 * cos(t * 4.2) * (t > 0 ? 1.1 : 0.8) - 0.6, (m, pt, l) => { m.group(); for (const t of [0.75, 0.5, -0.5]) m.cone(pt(t), add(pt(t), [-4 - 2 * abs(t), 0, 0]), 0.3, 0.3, 'white'); m.ball(pt(1), 1.9, 'gold'); m.ball(pt(-1), 1.6, 'gold'); m.ball(pt(0.62), 1.2, 'eViolet'); }, 'white', 'eViolet'),
};
const orb = (m, t, h, mat) => { m.group(); m.ball(t, h == null ? 2.4 : 2.4 + 2 * sin(min(1, h) * 3.14), mat); };
const PLUMES = {
  origine: (m, a, t, h) => { m.group(); m.cone(a, t, 0.9, 0.9, 'wood'); m.group(0.8); for (const s of [-1, 1]) m.cone(t, add(t, [s * 3, 0, 3.5]), 1.4, 0.6, 'gold'); orb(m, add(t, [0, 0, 4]), h, 'eViolet'); m.group(0.5); for (let i = 0; i < 4; i++) m.cone(lerp(t, a, 0.08 + i * 0.05), add(lerp(t, a, 0.2 + i * 0.07), [-5.4 + i * 0.4, 0, -1]), 1.3, 0.3, 'lilac'); },
  carotte: (m, a, t, h) => { m.group(0.8); m.cone(a, lerp(a, t, 0.6), 0.5, 2.1, 'automne', { tex: 'rough' }); m.cone(lerp(a, t, 0.6), t, 2.1, 3.2, 'automne', { tex: 'rough' }); m.group(); for (const [x, y, z] of [[-3, 0, 7], [3, 1, 7.4], [0, 3, 8], [0, -3, 6.6], [0, 0, 9]]) m.cone(t, add(t, [x, y, z]), 1.6, 0.6, 'green', { tex: 'fur' }); orb(m, add(t, [0, 0, 5]), h == null ? null : h, 'eGreen'); },
  stylo: (m, a, t, h) => { m.group(); m.cyl(a, lerp(a, t, 0.62), 1.7, 'white'); m.cyl(lerp(a, t, 0.62), lerp(a, t, 0.95), 1.8, 'blue'); m.group(); m.cone(add(lerp(a, t, 0.1), [1.9, 0, 0]), add(lerp(a, t, 0.45), [1.9, 0, 0]), 0.5, 0.5, 'steel'); m.group(); m.cone(lerp(a, t, 0.95), add(t, [0, 0, 2.6]), 1.7, 0.6, 'steel'); orb(m, add(t, [0, 0, 5]), h, 'eBlue'); },
  sceptre: (m, a, t, h) => { m.group(); m.cone(a, t, 1, 1, 'wood'); for (const k of [0.3, 0.45, 0.8]) m.ball(lerp(a, t, k), 1.5, 'gold'); m.group(0.8); for (const s of [-1, 0, 1]) m.cone(t, add(t, [2.4 + abs(s), s * 3.4, 7 - abs(s)]), 1.5, 0.4, 'steel'); m.cone(t, add(t, [-3, 0, 5]), 1.8, 1, 'mole'); orb(m, add(t, [0, 0, 5]), h, 'eGold'); },
};
const ARMS = { lame: LAMES, faux: FAUX, arc: ARCS, plume: PLUMES };
function hold(family, id, m, r, l, h) {
  if (family === 'lame') { const s = h == null ? null : swing(h), u = norm(s ? [s[0], s[1], 0.12] : [0.3, -0.35, 1]), [e, n] = basis(u), at = (d, a = 0, b = 0) => add(r, add(mul(u, d), add(mul(e, a), mul(n, b)))); LAMES[id](m, at, (d, L, w, k, mat) => m.box(at(d), [L, w, k], mat, { ax: [u, n, e], rd: 0.5 })); }
  if (family === 'faux') { const s = h == null ? null : swing(h), u = s ? norm([s[0], s[1], 0.05]) : norm([0.1, -0.12, 1]); FAUX[id](m, add(r, mul(u, s ? -9 : -15)), add(r, mul(u, 17)), u, s ? [-s[1], s[0], 0] : [0.9, 0.35, 0]); }
  if (family === 'arc') ARCS[id](m, r, l, h);
  if (family === 'plume') PLUMES[id](m, add(r, [-0.5, 0, -13]), add(r, [1, 0, 14]), h);
}
/** Traînée d'un coup, posée avec l'arme. */
const TRAIL = { lame: ['eGold', 34], faux: ['eViolet', 33] };
const TINT = { croissant: 'eGold', palme: 'eGreen', balai: 'eGold', tige: 'eGreen', givre: 'eBlue' };
/** L'arme seule, moins ce que le corps cache. */
function armed(family, id, d, a, i) {
  let only = null; const args = { ...REF, ...step(a, i), pose: POSES[family], gear: null };
  // L'arme passe par le même torse que le corps : on relève où ses morceaux commencent.
  const full = human({ ...args, gear: (m, r, l, p, h) => { const n = m.p.length; hold(family, id, m, r, l, h); only = [n, m.p.length]; } }), arm = new Model(); arm.p = full.p.slice(...only); full.p.splice(only[0], only[1] - only[0]);
  const o = { yaw: YAW[d] }, im = render(arm, ...HERO, o), ref = render(full, ...HERO, o), [w, h] = HERO;
  const near = (dep, x, y) => { let v = dep[y * w + x]; if (v < 1e8) return v; for (const [q, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + q, Y = y + z; if (X >= 0 && Y >= 0 && X < w && Y < h) v = min(v, dep[Y * w + X]); } return v; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (near(ref.dep, x, y) < near(im.dep, x, y) + 0.4 && ref.d[(y * w + x) * 4 + 3]) im.d[(y * w + x) * 4 + 3] = 0;
  const trail = TRAIL[family];
  if (trail && a === 2 && i > 0 && i < 4) {
    const mat = TINT[id] ?? trail[0], R0 = trail[1], k0 = (i + 0.6) / 5, A = -2.1 + 3.5 * min(1, k0 * 1.35), y0 = (YAW[d] * PI) / 180, L = i === 3 ? 0.9 : 1.7, under = new Img(w, h);
    for (let q = 0; q < 320; q++) { const t = q / 320, an = A - L * t + 0.12, wd = 1 + (1 - t) * 8.5 * (i === 3 ? 0.5 : 1); for (let k = 0; k < wd * 3; k++) { const r = R0 - k / 3, X = cos(an + y0) * r, Y = sin(an + y0) * r, px = HERO[2] + (X - Y) * S2, py = HERO[3] - 14 + (X + Y) * S2 * 0.5; if (!ref.get(px | 0, py | 0) || py > HERO[3] - 14) under.set(px, py, M[mat][max(0, 4 - floor(t * 2.4) - (k < 2 ? 1 : 0) - (k > wd * 2 ? 1 : 0))]); } }
    under.draw(im, 0, 0); return under;
  }
  return im;
}

// --- Les montures, tournées vers +x. `t` : phase, `run` : au galop. `seat` : où s'assied le cavalier.
const saddle = (m, x, z, r, mat, trim = 'gold') => { m.group(1); m.oval([x, 0, z - 1.6], [6.6, r, 3], mat, { tex: 'cloth' }); for (const s of [-1, 1]) m.cone([x, s * r * 0.8, z - 2], [x, s * (r + 0.6), z - 9], 3.4, 3, mat, { tex: 'cloth' }); m.group(); m.cone([x + 6, -2.4, z + 0.6], [x + 6, 2.4, z + 0.6], 1.2, 1.2, trim); m.cone([x - 6, -3, z + 0.8], [x - 6, 3, z + 0.8], 1.4, 1.4, trim); for (const s of [-1, 1]) m.ball([x, s * (r + 1.6), z - 11.6], 1.1, trim); };
const MOUNTS = {
  cunegonde: { seat: (t, run) => [-3, 0, 32 + (run ? abs(sin(t)) * 1.8 : sin(t) * 0.4)], f: (t, run) => {
    const m = new Model(), z = run ? abs(sin(t)) * 1.8 : sin(t) * 0.4;
    for (const s of [-1, 1]) { const f = run ? sin(t) * s * 7 : 0, up = run ? max(0, cos(t) * s) * 4 : 0; m.group(1); m.cone([-1, s * 5, 17 + z], [f * 0.4 + 2, s * 5.4, 9 + up], 4.4, 2, 'white', { tex: 'fur' }); m.cone([f * 0.4 + 2, s * 5.4, 9 + up], [f - 1, s * 5.4, 2 + up], 1.7, 1.4, 'gold', { tex: 'scale' }); for (const c of [-1, 0, 1]) m.cone([f - 1, s * 5.4, 1.6 + up], [f + 5, s * 5.4 + c * 2.6, 0.6 + up], 1.2, 0.3, 'gold'); }
    m.group(5); m.oval([-2, 0, 22 + z], [15, 10.5, 10], 'white', { tex: 'fur' }); m.cone([8, 0, 25 + z], [14, 0, 40 + z], 7.4, 4.4, 'white', { tex: 'fur' }); m.oval([14.6, 0, 42 + z], [5.4, 4.8, 5], 'white', { tex: 'fur' });
    for (let i = -2; i <= 2; i++) { m.group(1); m.cone([-13, i * 2, 24 + z], [-24 + abs(i) * 2, i * 5, 38 - abs(i) * 4 + z + sin(t + i)], 3.2, 1, i % 2 ? 'thorn' : 'bone', { tex: 'fur' }); }
    for (const s of [-1, 1]) { m.group(1.2); const b = run ? sin(t * 2) * 2 : 0; m.oval([-3, s * 10, 23 + z], [10, 2.4, 6.4], 'bone', { tex: 'fur' }); for (let i = 0; i < 3; i++) m.cone([-6, s * 11, 25 - i * 3.6 + z], [-16, s * (13 + b), 22 - i * 3.6 + z], 2, 0.5, i % 2 ? 'thorn' : 'white'); }
    m.group(0.8); for (let i = 0; i < 4; i++) m.cone([18 - i * 3.6, 0, 46 + z], [18.4 - i * 4.4, 0, 52.6 - abs(i - 1) * 1.4 + z], 2, 0.9, 'red'); m.cone([18.6, 0, 39 + z], [18.2, 0, 34.6 + z], 1.7, 1.4, 'red');
    m.group(); m.cone([19, 0, 42.4 + z], [25, 0, 40.4 + z], 2.4, 0.4, 'gold'); for (const s of [-1, 1]) { m.group(); m.ball([17.6, s * 3.6, 43.6 + z], 1.5, 'eRed'); m.cone([15.4, s * 3.4, 46.8 + z], [20, s * 3.6, 45.4 + z], 0.9, 0.5, 'bone'); }
    saddle(m, -3, 32 + z, 8.4, 'violet'); return m; } },
  fulgurant: { seat: (t, run) => [-5, 0, 34 + sin(t) * 0.5], f: (t, run) => {
    const m = new Model(), z = sin(t) * 0.5, q = (i) => (run ? sin(t + i * 0.9) * 1.3 : sin(t + i) * 0.3);
    m.group(4); for (let i = 0; i < 7; i++) m.oval([-20 + i * 6, 0, 4 + q(i)], [6, 6.6 - abs(i - 3) * 0.7, 4.4], 'moss', { tex: 'rough' }); m.cone([18, 0, 6 + q(6)], [25, 0, 20 + z], 5.6, 4, 'moss', { tex: 'scale' }); m.group(1.4); m.oval([28, 0, 22 + z], [6.4, 4.6, 4.4], 'moss', { tex: 'scale' }); m.cone([30, 0, 20 + z], [36, 0, 19 + z], 3, 2, 'moss'); m.cone([29, 0, 17.6 + z], [34, 0, 16.6 + z], 2, 1.2, 'sand');
    for (const s of [-1, 1]) { m.group(0.6); m.cone([27, s * 2.4, 25 + z], [29 + sin(t) * 0.8, s * 5.4, 35 + z], 1.4, 1, 'moss'); m.ball([29 + sin(t) * 0.8, s * 5.4, 36 + z], 2, 'eGold'); m.group(); m.cone([24, s * 3.4, 23 + z], [17, s * 7, 28 + z], 1.6, 0.3, 'bone'); }
    m.group(3); m.cone([-6, -5, 20 + z], [-6, 5, 20 + z], 13.4, 13.4, 'gold', { tex: 'rough' }); for (const s of [-1, 1]) { m.group(0.7); let p = null; for (let i = 0; i <= 26; i++) { const a = 0.6 + i * 0.52, r = 13 - i * 0.46, c = [-6 + cos(a) * r, s * (12.4 + i * 0.26), 20 + sin(a) * r + z]; if (p) m.cone(p, c, 1.7, 1.7, i % 6 < 3 ? 'red' : 'blood'); p = c; } m.group(); m.ball([-6, s * 19, 20 + z], 2, 'eGold'); }
    for (let i = 0; i < 5; i++) { const a = 2.5 + i * 0.36; m.group(); m.cone([-6 + cos(a) * 13, 0, 20 + sin(a) * 13 + z], [-6 + cos(a) * 21, 0, 20 + sin(a) * 19 + z], 2, 0.3, 'bone'); }
    if (run) for (let i = 0; i < 3; i++) { m.group(); m.cone([-24, (i - 1) * 4, 5], [-32 - ((i * 5 + t * 4) % 9), (i - 1) * 5, 5], 1.3, 0.2, 'eGreen'); }
    saddle(m, -5, 34 + z, 8, 'red'); return m; } },
  bicyclette: { seat: () => [-7, 0, 27], f: (t, run) => {
    const m = new Model(), W = 9.4, w = run ? t : 0;
    for (const x of [-17, 17]) { m.group(); for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU, b = ((i + 1) / 20) * TAU; m.cone([x + cos(a) * W, 0, W + 1 + sin(a) * W], [x + cos(b) * W, 0, W + 1 + sin(b) * W], 1.5, 1.5, 'dsteel'); } m.group(); for (let i = 0; i < 4; i++) { const a = w + (i * PI) / 4; m.cone([x + cos(a) * W, 0, W + 1 + sin(a) * W], [x - cos(a) * W, 0, W + 1 - sin(a) * W], 0.4, 0.4, 'bone'); } m.group(); m.cone([x, -1.6, W + 1], [x, 1.6, W + 1], 2, 2, 'gold'); }
    const A = [-17, 0, 10.4], B = [-3, 0, 9], C = [-7, 0, 25], D = [11, 0, 26], E = [17, 0, 10.4]; m.group(0.8); for (const [a, b] of [[A, B], [A, C], [B, C], [C, D], [B, D], [D, E]]) m.cone(a, b, 1.6, 1.5, 'red');
    m.group(); m.cone(D, [10, 0, 35], 1.4, 1.4, 'steel'); m.cone([10, -8, 36], [10, 8, 36], 1.1, 1.1, 'steel'); for (const s of [-1, 1]) m.cone([10, s * 8, 36], [5.6, s * 9.4, 35], 1.5, 1.4, 'leather');
    m.group(1); m.oval([14, 0, 33], [4, 3.4, 3.6], 'bone'); m.cone([15, 0, 32], [23, 0, 29.6], 2.8, 1.6, 'bone'); for (const s of [-1, 1]) { m.group(); m.ball([17, s * 2.6, 33.6], 1.3, 'eGold'); m.group(0.4); m.cone([12, s * 2.4, 35.6], [5, s * 4.6, 42], 1.6, 0.3, 'bone'); }
    for (const s of [-1, 1]) { const a = w + (s > 0 ? PI : 0); m.group(); m.cone([-3, s * 2, 9], [-3 + cos(a) * 5, s * 3, 9 + sin(a) * 5], 0.9, 0.9, 'steel'); m.box([-3 + cos(a) * 5, s * 5, 9 + sin(a) * 5], [2.4, 1.8, 0.6], 'dsteel'); }
    m.group(); m.cyl([-3, -1.8, 9], [-3, 1.8, 9], 3.4, 'gold'); m.group(1); m.oval([-7, 0, 27], [5.4, 3.6, 1.7], 'leather'); m.group(); m.box([-19, 0, 25], [4.6, 4.4, 0.7], 'steel'); m.box([-19, 0, 28.4], [4, 4.2, 2.8], 'wood', { tex: 'wood' }); m.group(); m.cone([-16, 0, 26], [-17, 0, 20], 0.8, 0.8, 'steel'); m.ball([-24, 0, 24], 1.3, 'eRed'); return m; } },
  sire_roux: { seat: (t, run) => [-3, 0, 37 + (run ? abs(sin(t)) * 3 : sin(t) * 0.4)], f: (t, run) => {
    const m = new Model(), z = run ? abs(sin(t)) * 3 : sin(t) * 0.4;
    for (const [x, s, k] of [[-13, -1, 0], [-13, 1, 0.7], [11, -1, PI], [11, 1, PI + 0.7]]) { const f = run ? sin(t + k) * 8 : 0, up = run ? max(0, cos(t + k)) * 5 : 0, kn = [x + f * 0.4 + (x < 0 ? -2.4 : 1), s * 5, 14 + up * 0.7 + z * 0.4]; m.group(1.6); m.cone([x, s * 4.6, 26 + z], kn, x < 0 ? 5 : 4, 2, 'rouille', { tex: 'fur' }); m.cone(kn, [x + f, s * 5, 3 + up], 1.8, 1.4, 'brown'); m.group(); m.cone([x + f, s * 5, 2.4 + up], [x + f + 1.4, s * 5, 1 + up], 1.9, 1.8, 'pit'); }
    m.group(5); m.cone([-13, 0, 28 + z], [0, 0, 28 + z], 8, 7.4, 'rouille', { tex: 'fur' }); m.cone([0, 0, 28 + z], [12, 0, 30 + z], 7.4, 8.4, 'rouille', { tex: 'fur' }); m.cone([14, 0, 33 + z], [21, 0, 47 + z], 6, 3.8, 'rouille', { tex: 'fur' });
    m.group(1.6); m.oval([15, 0, 29 + z], [5, 6, 7], 'automne', { tex: 'fur' }); m.oval([22.6, 0, 49 + z], [5, 4, 4], 'rouille', { tex: 'fur' }); m.cone([24, 0, 48.4 + z], [32, 0, 45 + z], 3.2, 2, 'rouille'); m.group(); m.ball([33.4, 0, 45.2 + z], 1.4, 'pit');
    for (const s of [-1, 1]) { m.group(); m.ball([25.4, s * 3.2, 50 + z], 1.4, 'eOrange'); m.cone([20, s * 3.6, 51 + z], [15.6, s * 8.6, 52.6 + z], 1.8, 0.5, 'rouille');
      m.group(0.5); const a = [20.6, s * 2.6, 52 + z], b = [14, s * 8, 61 + z], c = [15, s * 14, 72 + z], e = [22, s * 13, 66 + z], g = [6, s * 11, 66 + z]; for (const [p, q, r0, r1] of [[a, b, 1.9, 1.6], [b, c, 1.6, 0.6], [lerp(b, c, 0.3), e, 1.3, 0.4], [b, g, 1.3, 0.4], [lerp(a, b, 0.4), [25, s * 8, 59 + z], 1.2, 0.4]]) m.cone(p, q, r0, r1, 'bone');
      [c, e, g, lerp(b, c, 0.6), b, [25, s * 8, 59 + z]].forEach((p, i) => { m.group(); const y = sin(t + i * 1.3) * 0.7; for (let k = 0; k < 3; k++) m.cone(p, add(p, [cos(i + k * 2.1) * 3.6, sin(i + k * 2.1) * 3.2, 1.6 + y]), 1.9, 0.4, ['automne', 'jaune', 'rouille'][(i + k) % 3]); }); }
    foliage(m, [-21, 0, 31 + z], 3.6, 7, ['automne', 'jaune', 'rouille'], 1.2); saddle(m, -3, 37 + z, 7.4, 'green'); foliage(m, [15, 0, 34 + z], 6, 12, ['automne', 'rouille', 'jaune'], 1); return m; } },
};
const MOUNT = [150, 150, 75, 112], place = (p, yaw) => { const a = (yaw * PI) / 180, X = p[0] * cos(a) - p[1] * sin(a), Y = p[0] * sin(a) + p[1] * cos(a); return [(X - Y) * S2, (X + Y) * S2 * 0.5 - p[2] * 0.866]; };
/** Deux couches : la monture, et ce qui passe devant le cavalier. */
function ridden(id, d, run, i) {
  const t = (i / (run ? 6 : 4)) * TAU, q = MOUNTS[id], seat = q.seat(t, run), o = { yaw: YAW[d], far: 300 }, all = render(q.f(t, run), ...MOUNT, o), [w, h] = MOUNT;
  const rider = human({ ...REF, idle: 0, ride: true, pose: POSES.selle }), shift = new Model(); shift.p = rider.p.map((p) => { const r = { ...p }; for (const k of ['a', 'b', 'c', 'd']) if (Array.isArray(p[k])) r[k] = add(p[k], [seat[0], seat[1], seat[2] - HIP]); return r; });
  const ref = render(shift, ...MOUNT, o); let nearest = 1e9; for (const v of ref.dep) nearest = min(nearest, v);
  const front = new Img(w, h); let n = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const k = y * w + x; if (!all.d[k * 4 + 3]) continue; const see = (dep) => min(dep[k], dep[k + 1], dep[k - 1], dep[k + w], dep[k - w]), v = see(all.dep), r = see(ref.dep); if (v < (r < 1e8 ? r - 1 : nearest + 2)) { front.set(x, y, all.get(x, y)); n++; } }
  return { back: all, front: n > 30 ? front : null, seat: place(seat, YAW[d]) };
}

// --- Travaux
const trim = (im, ox, oy) => { let l = im.w, r = -1, t = im.h, b = 0; for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) if (im.d[(y * im.w + x) * 4 + 3]) { l = min(l, x); r = max(r, x); t = min(t, y); b = max(b, y); } if (r < 0) return { w: 1, h: 1, ox: 0, oy: 0, d: new Uint8ClampedArray(4) }; const c = im.crop(l, t, r - l + 1, b - t + 1); return { w: c.w, h: c.h, ox: ox - l, oy: oy - t, d: c.d, cut: l === 0 || t === 0 || r === im.w - 1 || b === im.h - 1 }; };
/** Tous les pas d'un personnage : quatre directions, repos, marche, coup. */
const every = (f) => { const l = []; for (let d = 0; d < 4; d++) for (let a = 0; a < 3; a++) for (let i = 0; i < STEPS[a]; i++) l.push(f(d, a, i)); return l; };
function work(job) {
  const [kind, id, family] = job;
  if (kind === 'heros') return every((d, a, i) => trim(render(body(LOOKS[id], family, a, i), ...HERO, { yaw: YAW[d] }), HERO[2], HERO[3]));
  if (kind === 'selle') return [0, 1, 2, 3].flatMap((d) => [0, 1].map((run) => trim(render(human({ ...LOOKS[id], ...(run ? { walk: 0.15 } : { idle: 0 }), ride: true, pose: POSES.selle, big: 1, gear: (m, r, l, p, h) => LOOKS[id].gear?.(m, r, l, p, h) }), ...HERO, { yaw: YAW[d], under: true }), HERO[2], HERO[3] - HIP * 0.866)));
  if (kind === 'armes') return every((d, a, i) => trim(armed(family, id, d, a, i), HERO[2], HERO[3]));
  if (kind === 'vignette') { const m = new Model(), r = [0, 0, 0]; hold(family, id, m, family === 'arc' ? [-6, 0, 0] : r, r, null); return [trim(render(m, 150, 150, 75, 90, { yaw: family === 'lame' ? 20 : 0, scale: 1.6, under: true }), 75, 90)]; }
  if (kind === 'montures') { const l = []; for (let d = 0; d < 4; d++) for (const run of [0, 1]) for (let i = 0; i < (run ? 6 : 4); i++) { const q = ridden(id, d, run, i); l.push({ ...trim(q.back, MOUNT[2], MOUNT[3]), seat: q.seat.map((v) => Math.round(v)) }, q.front ? trim(q.front, MOUNT[2], MOUNT[3]) : trim(new Img(1, 1), 0, 0)); } return l; }
  return [];
}
const jobs = () => {
  const l = [];
  for (const [id, q] of Object.entries(LOOKS)) { for (const f of q.only ? [q.only] : FAMILIES) l.push(['heros', id, f]); l.push(['selle', id, 'selle']); }
  for (const f of FAMILIES) for (const id of Object.keys(ARMS[f])) l.push(['armes', id, f], ['vignette', id, f]);
  for (const id of Object.keys(MOUNTS)) l.push(['montures', id, '']);
  return l;
};
const shelf = (list, W) => { const seen = new Map(), pos = [], order = list.map((f, i) => i).sort((a, b) => list[b].h - list[a].h); let x = 0, y = 0, row = 0; for (const i of order) { const f = list[i], k = `${f.w}x${f.h}:${Buffer.from(f.d).toString('base64')}`; if (seen.has(k)) { pos[i] = seen.get(k); continue; } if (x + f.w > W) { x = 0; y += row; row = 0; } pos[i] = [x, y]; seen.set(k, pos[i]); x += f.w + 1; row = max(row, f.h + 1); } const im = new Img(W, y + row); list.forEach((f, i) => { for (let j = 0; j < f.h; j++) im.d.set(f.d.subarray(j * f.w * 4, (j + 1) * f.w * 4), ((pos[i][1] + j) * W + pos[i][0]) * 4); }); return [im, pos]; };

if (!isMainThread) { parentPort.on('message', (i) => parentPort.postMessage([i, work(workerData[i])])); }
else {
  const [, , mode, dir, only] = process.argv;
  if (mode) {
    const pick = (k) => !only || only.split(',').includes(k), cells = [];
    if (mode === 'tenues') for (const id of Object.keys(LOOKS).filter(pick)) { for (const [d, a, i] of [[0, 0, 0], [1, 1, 1], [2, 0, 0], [3, 1, 4]]) cells.push(render(body(LOOKS[id], LOOKS[id].only ?? 'lame', a, i), 60, 66, 30, 54, { yaw: YAW[d] })); cells.push(render(human({ ...LOOKS[id], idle: 0, ride: true, pose: POSES.selle }), 60, 66, 30, 54, { yaw: 0 })); }
    if (mode === 'armes') for (const f of FAMILIES) for (const id of Object.keys(ARMS[f]).filter(pick)) for (const [d, a, i] of [[0, 0, 0], [1, 0, 0], [2, 0, 0], [0, 2, 0], [0, 2, 2], [3, 2, 2]]) { const b = render(body(LOOKS.sweat, f, a, i), ...HERO, { yaw: YAW[d] }); b.draw(armed(f, id, d, a, i), 0, 0); cells.push(b); }
    if (mode === 'montures') for (const id of Object.keys(MOUNTS).filter(pick)) for (const [d, run, i] of [[0, 0, 0], [1, 1, 1], [2, 0, 0], [3, 1, 4]]) { const q = ridden(id, d, run, i), r = render(human({ ...LOOKS.sweat, idle: 0, ride: true, pose: POSES.selle }), ...HERO, { yaw: YAW[d], under: true }), b = new Img(MOUNT[0], MOUNT[1]); b.draw(q.back, 0, 0); b.draw(r, Math.round(MOUNT[2] + q.seat[0]) - HERO[2], Math.round(MOUNT[3] + q.seat[1] - HERO[3] + HIP * 0.866)); if (q.front) b.draw(q.front, 0, 0); cells.push(b); }
    const cols = mode === 'tenues' ? 10 : mode === 'armes' ? 12 : 4, w = cells[0].w, h = cells[0].h, o = new Img(w * cols, h * Math.ceil(cells.length / cols)); for (let i = 0; i < o.d.length; i += 4) o.d.set([58, 52, 74, 255], i);
    cells.forEach((c, i) => o.draw(c, (i % cols) * w, floor(i / cols) * h)); o.up(2).save(`${dir}/${mode}.png`);
  } else {
    const list = jobs(), done = []; let next = 0, left = list.length;
    await new Promise((ok, no) => { for (let k = 0; k < min(12, max(2, os.cpus().length - 6)); k++) { const w = new Worker(new URL(import.meta.url), { workerData: list }); const feed = () => { if (next < list.length) w.postMessage(next++); else w.terminate(); }; w.on('error', no); w.on('message', ([i, r]) => { done[i] = r; if (--left === 0) ok(); feed(); }); feed(); } });
    const root = new URL('../../src/dragon/', import.meta.url), json = {};
    for (const [file, kinds] of [['heros', ['heros', 'selle']], ['armes', ['armes', 'vignette']], ['montures', ['montures']]]) {
      const own = list.map((j, i) => [j, done[i]]).filter(([j]) => kinds.includes(j[0])), [im, pos] = shelf(own.flatMap(([, f]) => f), 2048); let n = 0;
      im.save(new URL(`images/${file}.png`, root)); json[file] = {};
      // Six nombres par image : place, taille, point d'appui.
      for (const [[kind, id, family], frames] of own) { const key = kind === 'montures' ? id : `${id}_${kind === 'vignette' ? `${family}_vignette` : family}`; if (frames.some((f) => f.cut)) console.log('touche le bord :', key); json[file][key] = frames.flatMap((f) => [...pos[n++], f.w, f.h, Math.round(f.ox), Math.round(f.oy)]); if (kind === 'montures') json[file][`${key}_place`] = frames.filter((f) => f.seat).flatMap((f) => f.seat); }
      console.log(file, im.w, im.h, n);
    }
    fs.writeFileSync(new URL('heros.json', root), JSON.stringify(json));
  }
}
