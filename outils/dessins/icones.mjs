// Icônes de l'interface : `node outils/dessins/icones.mjs` refait src/dragon/images/icones.png et src/dragon/icones.json.
// Essai : `node outils/dessins/icones.mjs essai <dossier>` écrit une planche agrandie.
import fs from 'node:fs';
import { Img, Model, render, S2 } from './px.mjs';

const { sin, cos, PI } = Math, SIZE = 24;
const R = [S2, -S2, 0], U = [-0.5 * S2, -0.5 * S2, 0.866], D = [0.866 * S2, 0.866 * S2, 0.5];
/** Point vu de face : a vers la droite, b vers le haut, d vers l'œil. */
const Q = (a, b, d = 0) => [R[0] * a + U[0] * b + D[0] * d, R[1] * a + U[1] * b + D[1] * d, U[2] * b + D[2] * d];
const AX = (r = 0) => { const c = cos(r), s = sin(r); return [Q(c, s), Q(-s, c), D]; };
const bar = (m, a, b, w, t, mat, o) => { const dx = b[0] - a[0], dy = b[1] - a[1]; m.box(Q((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, o?.z ?? 0), [Math.hypot(dx, dy) / 2, w, t], mat, { ax: AX(Math.atan2(dy, dx)), rd: 0.5, ...o }); };
/** Trait continu, d'une épaisseur à l'autre. */
const path = (m, pts, w, w2, mat, z = 0) => { for (let i = 1; i < pts.length; i++) { const k = (j) => w + ((w2 - w) * j) / (pts.length - 1); m.cone(Q(...pts[i - 1], z), Q(...pts[i], z), k(i - 1), k(i), mat); } };
const arcOf = (r, a0, a1, cx = 0, cy = 0, sy = 1, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + cos(a) * r, cy + sin(a) * r * sy]; });
const arc = (m, r, a0, a1, w, w2, mat, cx = 0, cy = 0, sy = 1, z = 0) => path(m, arcOf(r, a0, a1, cx, cy, sy), w, w2, mat, z);
const ring = (m, r, w, mat, cx = 0, cy = 0, z = 0) => arc(m, r, 0, 2 * PI, w, w, mat, cx, cy, 1, z);
const spark = (m, x, y, r, mat = 'eWhite', z = 6) => { m.group(); m.cone(Q(x, y - r, z), Q(x, y, z), 0.2, 0.9, mat); m.cone(Q(x, y + r, z), Q(x, y, z), 0.2, 0.9, mat); m.cone(Q(x - r, y, z), Q(x, y, z), 0.2, 0.9, mat); m.cone(Q(x + r, y, z), Q(x, y, z), 0.2, 0.9, mat); };
const speed = (m, ys, mat = 'eWhite', x = -10.5, l = 5) => { m.group(); for (const y of ys) m.cone(Q(x, y), Q(x + l, y), 0.3, 0.8, mat); };
const head = (m, x, y, a, l, w, mat, z = 0) => { m.group(); const c = cos(a), s = sin(a); m.cone(Q(x, y, z), Q(x + c * l, y + s * l, z), w, 0.2, mat); };
const sword = (m, a, b, mat = 'steel', w = 1.7) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), u = [dx / L, dy / L], p = (t) => [a[0] + u[0] * t, a[1] + u[1] * t]; m.group(); bar(m, p(0), p(4), 0.9, 0.9, 'leather'); m.ball(Q(...p(0)), 1.4, 'gold'); m.group(); const g = p(4.6); bar(m, [g[0] - u[1] * 3.4, g[1] + u[0] * 3.4], [g[0] + u[1] * 3.4, g[1] - u[0] * 3.4], 1, 1.2, 'gold'); m.group(); bar(m, p(5), p(L - 2), w, 0.8, mat); m.cone(Q(...p(L - 2.6)), Q(...p(L)), w * 0.8, 0.2, mat); };
const arrow = (m, a, b, tip = 'steel', fl = 'teal', shaft = 'wood') => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), u = [dx / L, dy / L], p = (t, s = 0) => [a[0] + u[0] * t - u[1] * s, a[1] + u[1] * t + u[0] * s]; m.group(); bar(m, p(0), p(L - 3), 0.7, 0.7, shaft); m.group(); m.cone(Q(...p(L - 4)), Q(...p(L)), 2.2, 0.2, tip); m.group(); for (const s of [-1, 1]) m.cone(Q(...p(3.6)), Q(...p(-0.4, s * 2.4)), 0.9, 0.4, fl); };
const bow = (m, cx = -3, mat = 'wood') => { m.group(0.6); arc(m, 9.6, -1.35, 1.35, 1, 1, mat, cx - 5, 0, 1); m.group(); const e = [cx - 5 + cos(1.35) * 9.6, sin(1.35) * 9.6]; m.cone(Q(e[0], e[1]), Q(e[0], -e[1]), 0.4, 0.4, 'bone'); };
const scythe = (m, mat = 'steel', ox = 0, oy = 0) => { m.group(); bar(m, [-6 + ox, -10 + oy], [2 + ox, 8 + oy], 1, 1, 'wood'); m.group(0.6); path(m, Array.from({ length: 8 }, (_, i) => { const t = i / 7; return [1 + 9 * t + ox, 8 + 2.4 * sin(t * 2.4) - t * t * 10 + oy]; }), 2.4, 0.3, mat); };
const feather = (m, a, b, mat = 'white', w = 2.6) => { const dx = b[0] - a[0], dy = b[1] - a[1], p = (t) => [a[0] + dx * t, a[1] + dy * t]; m.group(); m.cone(Q(...p(0.25)), Q(...p(0.65)), 0.9, w, mat); m.cone(Q(...p(0.65)), Q(...p(1)), w, 0.3, mat); m.group(); m.cone(Q(...p(0), 2.4), Q(...p(0.85), 2.8), 0.7, 0.3, 'bone'); };
const umbrella = (m, a = 0, x = 0, y = 0, cloth = 'red') => { const c = cos(a), s = sin(a), P = (u, v, z = 0) => Q(x + u * c - v * s, y + u * s + v * c, z); m.group(); m.cone(P(0, -9), P(0, 9), 0.8, 0.8, 'wood'); m.cone(P(0, -9), P(2, -10.4), 0.8, 0.8, 'wood'); m.cone(P(2, -10.4), P(3.6, -9), 0.8, 0.7, 'wood'); m.group(); const rim = [-9, -4.6, 0, 4.6, 9]; for (let i = 0; i < 4; i++) m.tri(P(0, 8, 1), P(rim[i], 1, 1), P(rim[i + 1], 1, 1), 1, i % 2 ? 'blood' : cloth); m.group(); for (const r of rim) m.cone(P(0, 8, 2.4), P(r, 1, 2.4), 0.4, 0.4, 'gold'); m.cone(P(0, 8, 1), P(0, 11, 1), 0.8, 0.2, 'gold'); };
/** Plaque à bords droits, en éventail autour de son premier point. */
const plate = (m, pts, mat, z = 0, t = 1) => { for (let i = 1; i < pts.length - 1; i++) m.tri(Q(...pts[0], z), Q(...pts[i], z), Q(...pts[i + 1], z), t, mat); };
const shield = (m, mat = 'steel', rim = 'gold', k = 1, x = 0, y = 0) => { const at = (g) => [[0, 9.6], [8.4, 7.4], [8, -1.4], [4.4, -7], [0, -10.4], [-4.4, -7], [-8, -1.4], [-8.4, 7.4]].map(([a, b]) => [x + a * k * g, y + b * k * g]); m.group(); plate(m, at(1), rim, 0); m.group(); plate(m, at(0.7), mat, 3); m.group(); };
const drop = (m, mat, k = 1, x = 0, y = 0, z = 0) => { m.group(); m.ball(Q(x, y - 2.6 * k, z), 6 * k, mat, { lit: -0.8 }); m.cone(Q(x, y - 0.6 * k, z), Q(x, y + 10 * k, z), 5.2 * k, 0.3, mat, { lit: -0.6 }); };
const heart = (m, k = 1, x = 0, y = 0) => { m.group(3); for (const s of [-1, 1]) m.ball(Q(x + s * 4 * k, y + 3.2 * k), 5 * k, 'red'); m.cone(Q(x, y - 0.4 * k), Q(x, y - 9.4 * k), 6.6 * k, 0.6, 'red'); m.group(); m.ball(Q(x - 5 * k, y + 5.4 * k, 4.6 * k), 1.5 * k, 'eWhite'); };
const plus = (m, x, y, mat = 'eWhite', z = 8) => { m.group(); bar(m, [x - 3, y], [x + 3, y], 1, 1, mat, { z }); bar(m, [x, y - 3], [x, y + 3], 1, 1, mat, { z }); };
const flame = (m, mat, k = 1, x = 0, y = 0, z = 0) => { m.group(1.4); m.ball(Q(x, y - 4 * k, z), 5.4 * k, mat, { lit: -0.8 }); for (const [a, b, c, d, w] of [[-1, -2, 1.6, 10, 4.6], [-3, -3, -6, 5, 3], [3, -3, 6, 3, 3]]) m.cone(Q(x + a * k, y + b * k, z), Q(x + c * k, y + d * k, z), w * k, 0.3, mat, { lit: -0.6 }); };
const bolt = (m, mat = 'eGold', k = 1, x = 0, y = 0, z = 0) => { m.group(); path(m, [[3 * k + x, 10 * k + y], [-3.4 * k + x, 0.6 * k + y]], 2, 1.8, mat, z); path(m, [[-3.4 * k + x, 0.6 * k + y], [3.6 * k + x, 1 * k + y]], 1.7, 1.7, mat, z); path(m, [[3.6 * k + x, 1 * k + y], [-3 * k + x, -10 * k + y]], 2, 0.3, mat, z); };
const flake = (m, mat = 'eBlue') => { m.group(); for (let i = 0; i < 6; i++) { const a = PI / 2 + (i * PI) / 3, c = cos(a), s = sin(a); m.cone(Q(0, 0), Q(c * 10, s * 10), 1, 0.7, mat); for (const q of [-0.7, 0.7]) m.cone(Q(c * 5.6, s * 5.6), Q(c * 5.6 + cos(a + q) * 3.6, s * 5.6 + sin(a + q) * 3.6), 0.7, 0.5, mat); } };
const flask = (m, mat) => { m.group(); m.ball(Q(0, -3), 6.6, mat, { lit: -0.8 }); m.group(); m.cone(Q(0, 2.4), Q(0, 6.5), 2.3, 2, 'bstone'); m.group(); m.cone(Q(0, 6.4), Q(0, 9.4), 1.9, 1.7, 'wood'); m.group(); m.ball(Q(-2, -2, 7), 1.1, 'eWhite'); m.ball(Q(2, -5, 7), 0.9, 'eWhite'); };
const skull = (m, k = 1, x = 0, y = 0, z = 0) => { m.group(1); m.ball(Q(x, y + 1.6 * k, z), 6 * k, 'bone'); m.box(Q(x, y - 4.4 * k, z + 1), [3.4 * k, 2.4 * k, 3 * k], 'bone', { ax: AX(), rd: 0.8 }); m.group(); for (const s of [-1, 1]) m.ball(Q(x + s * 2.5 * k, y + 0.6 * k, z + 5 * k), 1.7 * k, 'pit'); for (const s of [-1.4, 0.4]) m.box(Q(x + (s + 0.5) * k, y - 5.4 * k, z + 4.4 * k), [0.4, 1.4 * k, 0.6], 'pit', { ax: AX() }); };
const ghost = (m, mat = 'eViolet', k = 1, x = 0, y = 0) => { m.group(1.4); m.ball(Q(x, y + 3 * k), 5 * k, mat, { lit: -1 }); m.cone(Q(x, y + 2 * k), Q(x, y - 5 * k), 5 * k, 5.4 * k, mat, { lit: -1.2 }); for (const s of [-1, 0, 1]) m.cone(Q(x + s * 4 * k, y - 5 * k), Q(x + s * 4.4 * k, y - 10 * k), 2 * k, 0.3, mat, { lit: -1.2 }); m.group(); for (const s of [-1, 1]) m.ball(Q(x + s * 2 * k, y + 3.4 * k, 5.4 * k), 1.2 * k, 'pit'); };
const page = (m, x, y, a = 0, w = 6, h = 8, mat = 'bone') => { const ax = AX(a), P = (u, v, z) => Q(x + u * cos(a) - v * sin(a), y + u * sin(a) + v * cos(a), z); m.group(); m.box(Q(x, y), [w, h, 0.8], mat, { ax, rd: 0.3 }); return P; };
const boot = (m, x = 0, y = 0, mat = 'leather', trim = 'steel') => { m.group(1); m.cone(Q(x - 2, y + 7), Q(x - 2, y - 4), 3.4, 3, mat); m.cone(Q(x - 2, y - 6), Q(x + 5, y - 6.6), 3.2, 2.4, mat); m.group(); m.box(Q(x - 2, y + 7), [4, 1.3, 3.8], trim, { ax: AX() }); m.box(Q(x + 1, y - 9.4), [7, 0.9, 3], 'dsteel', { ax: AX() }); };
const hand = (m, mat, k = 1, x = 0, y = 0) => { m.group(0.8); m.ball(Q(x, y - 3 * k), 5 * k, mat); for (let i = 0; i < 4; i++) m.cone(Q(x + (-3.6 + i * 2.4) * k, y), Q(x + (-6 + i * 3.8) * k, y + (7.4 + sin(i + 0.6) * 1.8) * k), 1.6 * k, 0.6 * k, mat); m.cone(Q(x + 4 * k, y - 4 * k), Q(x + 9.4 * k, y - 0.6 * k), 1.8 * k, 0.6 * k, mat); };
const hourglass = (m, sand = 'eGold') => { m.group(); plate(m, [[-5.4, 8], [5.4, 8], [0.9, 0], [-0.9, 0]], 'bstone'); plate(m, [[-5.4, -8], [5.4, -8], [0.9, 0], [-0.9, 0]], 'bstone'); m.group(); plate(m, [[-3, 4.4], [3, 4.4], [0.6, 0], [-0.6, 0]], sand, 2.4, 0.6); plate(m, [[-4, -7], [4, -7], [0.4, -2.6], [-0.4, -2.6]], sand, 2.4, 0.6); m.group(); for (const y of [-9, 9]) m.box(Q(0, y, 1), [7.4, 1.4, 4], 'gold', { ax: AX() }); };
const spiral = (m, mat, turns = 2, r0 = 1, r1 = 9.4, w = 0.8, w2 = 1.6, a0 = 0, sy = 1) => path(m, Array.from({ length: 28 }, (_, i) => { const t = i / 27, a = a0 + t * turns * 2 * PI, r = r0 + (r1 - r0) * t; return [cos(a) * r, sin(a) * r * sy]; }), w, w2, mat);
const horned = (m, x, y, k, mat = 'bone') => { for (const s of [-1, 1]) { m.group(0.5); m.cone(Q(x + s * 5 * k, y), Q(x + s * 9 * k, y + 3 * k), 2 * k, 1.3 * k, mat); m.cone(Q(x + s * 9 * k, y + 3 * k), Q(x + s * 7 * k, y + 8.4 * k), 1.3 * k, 0.3, mat); } };
const dragonHead = (m, mat = 'teal') => { m.group(1.2); m.oval(Q(-1, 1), [5.6, 5, 4.6], mat, { ax: AX(), tex: 'scale' }); m.cone(Q(1, 0), Q(8, -3), 4, 2.6, mat); m.cone(Q(-3, -1), Q(-7, -10), 4.4, 4.6, mat, { tex: 'scale' }); m.group(); m.cone(Q(-3, 5), Q(-10, 9), 1.8, 0.3, 'bone'); m.cone(Q(-1, 6), Q(-4, 11), 1.6, 0.3, 'bone'); m.ball(Q(2.4, 2.4, 4.4), 1.3, 'eGold'); m.ball(Q(9, -1.6, 2), 0.7, 'pit'); };
const book = (m, mat = 'violet', gem = 'eBlue') => { m.group(); m.box(Q(0, 0), [7, 8.8, 2.4], mat, { ax: AX(-0.12) }); m.group(); m.box(Q(6.4, -1, 0.4), [1, 8, 1.6], 'bone', { ax: AX(-0.12) }); m.group(); for (const [x, y] of [[-5.6, 8], [6.4, 6.8], [-7, -7], [5.4, -8.4]]) m.ball(Q(x, y, 2), 1.5, 'gold'); m.group(); m.ball(Q(-0.4, 0, 3), 3, gem); };

const STEEL = 'eGold', WIND = 'eGreen', INKY = 'eViolet', DEATH = 'eBlue';
const ICONS = {
  // --- Styles et armes
  briselame: (m) => { sword(m, [-9, -9], [9, 9], 'steel', 2); sword(m, [9, -9], [-9, 9], 'steel', 2); },
  tisse_vent: (m) => { bow(m, 1, 'green'); arrow(m, [-9, 0], [11, 0], WIND, 'teal'); },
  encriere: (m) => { book(m); feather(m, [-3, -9], [9.6, 10], 'lilac', 2.6); },
  faucheuse: (m) => { scythe(m, 'lilac', -2, 0); skull(m, 0.62, 5, -5, 5); },
  aventurier: (m) => umbrella(m, -0.4),
  arme: (m) => sword(m, [-9, -9], [9, 9], 'steel', 2.2),
  arme_tisse_vent: (m) => { bow(m, 1); arrow(m, [-9, 0], [11, 0], 'steel', 'teal'); },
  arme_encriere: (m) => feather(m, [-9, -10], [8, 10], 'lilac', 3.8),
  arme_faucheuse: (m) => scythe(m, 'steel', -2, 0),
  arme_aventurier: (m) => umbrella(m, -0.4),
  second: (m) => { shield(m, 'dsteel', 'gold'); horned(m, 0, 4, 0.9); },
  second_tisse_vent: (m) => { for (const [x, y] of [[-4.4, 10], [0, 11], [4.4, 10]]) { m.group(); m.cone(Q(x * 0.6, 2, -2), Q(x, y, -2), 0.6, 0.6, 'wood'); m.cone(Q(x, y - 4, -2), Q(x, y, -2), 1.7, 1.2, 'teal'); } m.group(1); plate(m, [[-5, 4], [5, 4], [3.4, -10], [-3.4, -10]], 'leather', 1, 2); m.group(); bar(m, [-5.6, 4], [5.6, 4], 1.3, 1.6, 'gold', { z: 3 }); bar(m, [-4, -8.6], [4, -8.6], 1.2, 1.6, 'gold', { z: 3 }); m.group(); m.cone(Q(-4.4, 2, 4), Q(3.6, -7, 4), 0.7, 0.7, 'dsteel'); },
  second_encriere: (m) => book(m),
  second_faucheuse: (m) => { m.group(); m.cone(Q(0, -5), Q(0, 4), 5, 4.4, DEATH, { lit: -0.6 }); m.group(); for (const x of [-4.8, 0, 4.8]) m.cone(Q(x, -6, 4), Q(x * 0.8, 5, 4), 0.7, 0.7, 'dsteel'); m.box(Q(0, -7.6), [6.6, 1.6, 5], 'dsteel', { ax: AX() }); m.cone(Q(0, 5), Q(0, 8), 5.6, 1.6, 'dsteel'); m.group(); ring(m, 2, 0.6, 'gold', 0, 9.6); },
  second_aventurier: (m) => shield(m, 'wood', 'dsteel'),
  casque: (m) => { m.group(1); m.ball(Q(0, 1), 6.8, 'steel'); m.box(Q(0, -4.6), [5, 3.4, 4.6], 'steel', { ax: AX() }); m.group(); m.box(Q(0, 0.4, 6.4), [4.6, 1, 1.2], 'pit', { ax: AX() }); m.box(Q(0, -4, 5), [0.8, 3.4, 1], 'gold', { ax: AX() }); horned(m, 0.6, 3, 1); },
  torse: (m) => { m.group(1.4); plate(m, [[0, 7], [7, 8], [6.4, -2], [5, -9], [-5, -9], [-6.4, -2], [-7, 8]], 'red', 0, 2); m.group(); for (const s of [-1, 1]) { m.ball(Q(s * 8, 6, 1), 3.4, 'steel'); m.cone(Q(s * 8, 7, 1), Q(s * 10.4, 11, 1), 1.4, 0.2, 'bone'); } m.group(); m.cone(Q(0, 6, 3), Q(0, -5, 3), 0.8, 0.8, 'blood'); for (const s of [-1, 1]) m.cone(Q(0, 0, 3), Q(s * 5, 2.4, 3), 0.6, 0.5, 'blood'); m.group(); bar(m, [-5.4, -7.4], [5.4, -7.4], 1.3, 1.4, 'gold', { z: 2.6 }); },
  gants: (m) => { m.group(0.8); m.box(Q(0, -5), [4.6, 4, 3.4], 'steel', { ax: AX() }); m.box(Q(0, 2), [5, 4, 3], 'dsteel', { ax: AX() }); for (let i = 0; i < 4; i++) m.cone(Q(-4 + i * 2.7, 5), Q(-4.6 + i * 3, 10), 1.3, 1, 'dsteel'); m.cone(Q(5, 1), Q(8.4, 4), 1.5, 1, 'dsteel'); m.group(); m.box(Q(0, -1.6), [5.4, 0.9, 3.8], 'gold', { ax: AX() }); },
  bottes: (m) => { for (const s of [-1, 1]) { m.group(1); m.cone(Q(-3 + s * 4, 6), Q(-3 + s * 4, -5), 2.7, 2.4, 'leather'); m.cone(Q(-3 + s * 4, -7), Q(1.6 + s * 4, -7.6), 2.4, 1.8, 'leather'); m.group(); m.box(Q(-3 + s * 4, 6), [3.2, 1.1, 3], 'steel', { ax: AX() }); } },
  ceinture: (m) => { m.group(1); arc(m, 9.4, 0, 2 * PI, 2, 2, 'leather', 0, 0, 0.5); m.group(); m.box(Q(0, -4.6, 3), [4, 3.4, 1.4], 'gold', { ax: AX() }); m.group(); m.box(Q(0, -4.6, 4.6), [2, 1.6, 0.8], 'red', { ax: AX() }); m.group(); for (const s of [-1, 1]) m.ball(Q(s * 7, -2.6, 3), 1.1, 'gold'); },
  amulette: (m) => { m.group(); arc(m, 7.4, 0.1, 3.04, 0.7, 0.7, 'gold', 0, 2); m.cone(Q(-7, 2.8), Q(-1, -3), 0.7, 0.7, 'gold'); m.cone(Q(7, 2.8), Q(1, -3), 0.7, 0.7, 'gold'); m.group(); m.ball(Q(0, -5, 2), 3.8, 'gold'); m.group(); m.ball(Q(0, -5, 4.4), 2.4, WIND); },
  anneau: (m) => { m.group(0.4); ring(m, 6.2, 1.6, 'gold', 0, -3); m.group(); m.ball(Q(0, 5.4), 3.6, 'eBlue', { lit: -0.6 }); m.group(); for (const s of [-1, 1]) m.cone(Q(s * 3, 2, 3), Q(s * 3.4, 6, 3), 1, 0.4, 'gold'); },
  // --- Brise-lame
  taillade: (m) => { arc(m, 9.6, 2.7, -0.4, 0.6, 2, STEEL); sword(m, [-8, -8], [8, 8]); },
  fendoir: (m) => { m.group(); bar(m, [-4, -10], [3, 8], 1.1, 1.1, 'wood'); m.group(1); m.oval(Q(6, 6), [5, 5.4, 1.6], 'steel', { ax: AX(-0.35) }); m.group(); m.cone(Q(-1, 5), Q(-6, 9), 1.6, 0.4, 'steel'); m.group(); m.cone(Q(5, -9), Q(9, -3), 1.4, 0.4, STEEL); m.cone(Q(2, -10), Q(9, -9), 1.2, 0.4, STEEL); },
  ruade: (m) => { m.group(1); m.ball(Q(3, -1), 6.2, 'steel'); m.box(Q(3, -6), [4, 2.4, 4], 'steel', { ax: AX() }); m.group(); m.box(Q(4, -1, 6), [4, 0.9, 1.4], 'pit', { ax: AX() }); horned(m, 3, 2, 0.8); speed(m, [-6, -1, 4], STEEL); },
  toupie: (m) => { m.group(); arc(m, 9.6, 0.2, 2.9, 0.5, 1.7, STEEL); arc(m, 9.6, 3.34, 6.04, 0.5, 1.7, STEEL); sword(m, [-1, -1], [9, 5], 'steel', 1.4); sword(m, [1, 1], [-9, -5], 'steel', 1.4); },
  sillon: (m) => { m.group(); for (const [r, w] of [[5, 1.2], [9.4, 1.8], [13.8, 2.3]]) arc(m, r, -0.85, 0.85, w * 0.4, w * 0.4, STEEL, -5, 0); for (const [r, w] of [[5, 1.2], [9.4, 1.8], [13.8, 2.3]]) arc(m, r, -0.5, 0.5, w * 0.7, w * 0.7, STEEL, -5, 0); sword(m, [-10, -9], [-6, 9], 'steel', 1.4); },
  gueulante: (m) => { m.group(1.2); m.oval(Q(-4, 3), [5, 4.4, 4], 'red', { ax: AX() }); m.cone(Q(-2, 4), Q(5, 5), 3, 1.8, 'red'); m.cone(Q(-3, -1), Q(3, -4), 2.4, 1.3, 'red'); m.group(); m.cone(Q(-6, 6), Q(-10, 10), 1.6, 0.3, 'bone'); m.ball(Q(-1, 5.2, 3.6), 1.2, STEEL); m.group(1); m.cone(Q(1, 0.4), Q(10, 0.4), 1.2, 3.4, STEEL, { lit: -0.6 }); },
  enclume: (m) => { m.group(0.6); m.box(Q(0, 1), [8, 2.6, 3.4], 'dsteel', { ax: AX() }); m.cone(Q(-7, 1.6), Q(-11, 2.8), 2.2, 0.5, 'dsteel'); m.box(Q(0, -4), [3.2, 3, 3], 'dsteel', { ax: AX() }); m.box(Q(0, -8.2), [6.4, 2, 3.6], 'dsteel', { ax: AX() }); m.group(); for (const [x, y] of [[-6, 8], [0, 10.4], [6, 8]]) m.cone(Q(x * 0.5, 5), Q(x, y), 1, 0.3, STEEL); },
  dernier_mot: (m) => { m.group(); for (let i = 0; i < 8; i++) { const a = (i * PI) / 4 + 0.39; m.cone(Q(cos(a) * 4, sin(a) * 4, -4), Q(cos(a) * 10.6, sin(a) * 10.6, -4), 1.5, 0.2, STEEL); } sword(m, [0, 10], [0, -10.4], 'steel', 2.4); },
  // --- Tisse-vent
  tir_vif: (m) => { arrow(m, [-8, -8], [9.6, 9.6], WIND, 'teal'); m.group(); m.cone(Q(-10, -1), Q(-3, 6), 0.3, 0.9, WIND); m.cone(Q(-1, -10), Q(6, -3), 0.3, 0.9, WIND); },
  volee: (m) => { for (const a of [0.62, 0, -0.62]) arrow(m, [-9 + (1 - cos(a)) * 6, -sin(a) * -1], [-9 + cos(a) * 19, sin(a) * 15], 'steel', 'teal'); },
  ricochet: (m) => { m.group(); path(m, [[-10, -6], [-4, 7], [2, -7]], 0.5, 1.1, WIND); arrow(m, [2, -7], [9, 9], 'steel', 'teal'); m.group(); spark(m, -4, 7.6, 3); },
  perce_vent: (m) => { m.group(); for (const x of [-5, 0.6]) arc(m, 5.4, 0, 2 * PI, 0.8, 0.8, WIND, x, 0, 1.4, -1); arrow(m, [-10, 0], [11, 0], 'steel', 'teal'); },
  piege: (m) => { m.group(1); arc(m, 9, PI, 2 * PI, 1.4, 1.4, 'dsteel', 0, -1, 0.6); arc(m, 9, 0, PI, 1.4, 1.4, 'dsteel', 0, -1, 0.8); m.group(); for (let i = -2; i <= 2; i++) { m.cone(Q(i * 3.4, -5.6 + Math.abs(i) * 0.9, 2), Q(i * 3, -0.6, 2), 1.2, 0.2, 'bone'); m.cone(Q(i * 3.4, 6 - Math.abs(i) * 1.2, 1), Q(i * 3, 1.6, 1), 1.2, 0.2, 'bone'); } m.group(); m.ball(Q(0, 0, -1), 2, WIND); },
  pas_de_brise: (m) => { boot(m, 3, 0, 'green', 'gold'); m.group(); for (const [y, l] of [[6, 5], [1, 6], [-4, 5]]) m.cone(Q(-11, y + 2), Q(-11 + l, y), 0.3, 1, WIND); m.group(); m.cone(Q(-1, 5, 4), Q(-6, 9.6, 4), 1.8, 0.3, 'white'); m.cone(Q(-1, 3, 4), Q(-6.4, 5.6, 4), 1.5, 0.3, 'white'); },
  tourbillon: (m) => { m.group(); for (const [y, r] of [[8, 9], [4, 7.2], [0, 5.4], [-4, 3.6], [-8, 1.8]]) arc(m, r, 0.4, 2 * PI - 0.3, 0.6, 1.5, WIND, sin(y) * 0.8, y, 0.3); },
  pluie_plumes: (m) => { for (const [x, y] of [[-6, 3], [1, -1], [7, 4]]) feather(m, [x + 1, y + 7], [x - 1, y - 7], x === 1 ? 'white' : 'teal', 2.2); },
  // --- Encrière
  trait_plume: (m) => { m.group(); path(m, [[-10, -8], [-4, -9.4], [2, -7], [9, -8.6]], 0.4, 1.4, INKY); feather(m, [-5, -7], [8, 10], 'lilac', 3.2); },
  rune: (m) => { m.group(); ring(m, 9.4, 1, INKY); m.group(); path(m, [[0, 6], [5.4, -3.6], [-5.4, -3.6], [0, 6]], 0.9, 0.9, INKY, 2); m.cone(Q(0, 6, 3), Q(0, -7, 3), 0.8, 0.8, INKY); m.group(); m.ball(Q(0, -0.6, 4), 1.8, 'eWhite'); },
  flaque: (m) => { m.group(1.4); m.oval(Q(0, -4), [10, 4.4, 2.6], 'violet', { ax: AX() }); m.oval(Q(-6, -6), [4, 2.6, 2], 'violet', { ax: AX() }); m.group(); m.oval(Q(1, -3.4, 2.4), [5, 1.8, 1], INKY, { ax: AX(), lit: -1 }); drop(m, INKY, 0.42, 4, 5.4); drop(m, INKY, 0.3, -4, 4); },
  gribouillis: (m) => { m.group(1); m.ball(Q(0, -1), 6.6, 'violet'); for (const s of [-1, 1]) { m.cone(Q(s * 4, 3), Q(s * 6.6, 10), 2.4, 0.3, 'violet'); m.cone(Q(s * 5, -4), Q(s * 8.4, -9.6), 2, 0.5, 'violet'); } m.group(); for (const s of [-1, 1]) m.ball(Q(s * 2.7, 0.6, 6), 1.8, 'eWhite'); m.group(); m.cone(Q(-3, -4, 6), Q(3, -4, 6), 0.8, 0.8, 'pit'); },
  rature: (m) => { const P = page(m, 0, 0, -0.1, 7, 9); m.group(); for (const y of [5, 1.6, -2, -5.4]) m.cone(P(-4.6, y, 1.4), P(4.6, y, 1.4), 0.5, 0.5, 'stone'); m.group(); m.cone(Q(-10, -8, 4), Q(10, 7, 4), 0.6, 1.9, INKY); m.cone(Q(-9, -3, 4), Q(8, 10, 4), 0.4, 1.2, INKY); },
  saut_page: (m) => { const P = page(m, 2, 0, 0.16, 6, 8.4); m.group(); for (const y of [5, 1.6, -2]) m.cone(P(-3.6, y, 1.4), P(3.6, y, 1.4), 0.5, 0.5, 'violet'); m.group(); m.cone(P(4, 8.4, 1), P(6, 5.4, 1), 1.6, 0.6, 'white'); speed(m, [-6, -1, 4], INKY); },
  siphon: (m) => { m.group(); spiral(m, INKY, 2.1, 1.4, 9.8, 0.6, 1.9); m.group(); m.ball(Q(0, 0, 1), 2, 'pit'); },
  paraphe: (m) => { m.group(); path(m, [[-10, -5], [-6, 4], [-2.6, 8], [-2.4, 2], [-5, -6], [-1, -5], [2.6, 2], [3.4, 5], [2, -2], [5, -5], [10, -2]], 0.5, 1.5, INKY); m.group(); m.cone(Q(-9, -9.6), Q(9, -9), 0.4, 0.9, 'gold'); },
  // --- Faucheuse
  fauchage: (m) => { m.group(); arc(m, 9.8, 0.3, -2.6, 0.4, 1.8, DEATH); scythe(m, 'lilac', -2, 1); },
  faux_volante: (m) => { m.group(); arc(m, 10, 1.9, 3.6, 0.3, 1.2, DEATH); arc(m, 10, 5, 6.7, 0.3, 1.2, DEATH); m.group(0.6); for (const s of [1, -1]) path(m, Array.from({ length: 8 }, (_, i) => { const t = i / 7, a = 0.4 + t * 2.1, r = 1.5 + t * 7; return [cos(a) * r * s, sin(a) * r * s]; }), 2.4, 0.3, 'lilac'); m.group(); m.ball(Q(0, 0, 2), 2, 'gold'); },
  main_ombre: (m) => { hand(m, 'violet', 1.05); m.group(); for (const x of [-5, 0, 5]) m.cone(Q(x, -9), Q(x * 1.4, -11), 1.2, 0.4, DEATH); m.group(); m.ball(Q(-0.4, -2.6, 5), 1.8, DEATH); },
  pas_ombre: (m) => { ghost(m, 'violet', 0.9, -4, 0); ghost(m, DEATH, 0.8, 4.6, -1); },
  ronde: (m) => { m.group(); for (let i = 0; i < 3; i++) { const a = (i * 2 * PI) / 3 + 0.4; path(m, arcOf(8.4, a, a + 1.6), 2, 0.3, 'lilac'); } m.group(); ring(m, 4, 0.7, DEATH); m.ball(Q(0, 0), 1.8, DEATH); },
  recolte: (m) => { skull(m, 0.8, 0, -2); m.group(); for (const [x, y, k] of [[-7, 6, 1], [0, 9.4, 1.2], [7, 6, 1]]) { m.ball(Q(x, y), 1.8 * k, DEATH); m.cone(Q(x, y), Q(x + 1, y - 5 * k), 1.4 * k, 0.2, DEATH); } },
  voile: (m) => { m.group(1.4); for (const [x, y, r] of [[-6, -1, 4], [0, 3, 5.4], [6, 0, 4.2], [0, -3, 4.6]]) m.ball(Q(x, y), r, 'violet'); m.group(); skull(m, 0.55, 0, 0, 5); m.group(); for (const x of [-7, 0, 6]) m.cone(Q(x - 2, -9), Q(x + 3, -8.6), 0.4, 0.9, DEATH); },
  derniere_heure: (m) => { m.group(); m.oval(Q(0, -1), [9, 9, 2], 'gold', { ax: AX() }); m.group(); m.oval(Q(0, -1, 1.6), [7, 7, 1.4], 'night', { ax: AX() }); m.group(); m.cone(Q(0, -1, 4), Q(0, 4.4, 4), 0.8, 0.5, DEATH); m.cone(Q(0, -1, 4), Q(3.6, -3, 4), 0.8, 0.5, DEATH); m.group(); for (let i = 0; i < 4; i++) m.ball(Q(cos((i * PI) / 2) * 5.6, -1 + sin((i * PI) / 2) * 5.6, 3.4), 0.7, 'gold'); m.group(); m.cone(Q(0, 8), Q(0, 10.6), 1.6, 1.4, 'gold'); },
  // --- Aventurier et pouvoirs
  coup: (m) => { m.group(); arc(m, 10, 2.5, 0.5, 0.4, 1.8, STEEL, -1, -1); umbrella(m, -0.8, 0, -1); },
  carapace: (m) => { m.group(1.2); m.oval(Q(1, 0), [8.4, 7.4, 5], 'green', { ax: AX(), tex: 'scale' }); m.group(); m.box(Q(0, -7), [10, 1.8, 4], 'sand', { ax: AX() }); m.group(); for (const [x, y] of [[-5, 4], [1, 7.4], [7, 4]]) m.cone(Q(x, y, 1), Q(x * 1.3, y + 3.6, 1), 1.6, 0.2, 'bone'); },
  sifflet: (m) => { m.group(1); m.ball(Q(3, -3), 5.8, 'gold'); m.box(Q(-4, 0.4), [6, 2.4, 3], 'gold', { ax: AX() }); m.group(); m.ball(Q(3, -3, 5), 2.2, 'pit'); m.group(); for (const [a, b] of [[[-2, 5], [-4, 10]], [[2, 5.6], [3, 10.4]], [[6, 4], [9.4, 8]]]) m.cone(Q(...a), Q(...b), 0.5, 1, 'eBlue'); },
  riposte: (m) => { shield(m, 'dsteel', 'gold', 0.72, -1, -1); m.group(); arc(m, 10, -0.8, 2.6, 0.5, 1.5, STEEL); head(m, -8, 5.6, 4.2, 4.6, 2.6, STEEL); },
  quilles: (m) => { for (const [x, y] of [[-6, 0], [6, 0]]) { m.group(1); m.cone(Q(x, y - 9), Q(x, y - 3), 2, 3, 'white'); m.cone(Q(x, y - 3), Q(x, y + 3), 3, 1.2, 'white'); m.ball(Q(x, y + 5), 2, 'white'); m.group(); m.cone(Q(x, y + 1.4), Q(x, y + 2.4), 1.8, 1.7, 'red'); } m.group(); m.ball(Q(0, -4, 6), 4.8, 'violet'); m.group(); m.ball(Q(-1, -2, 10.4), 0.9, 'eWhite'); },
  foulee: (m) => { boot(m, 3, 0); speed(m, [6, 1, -4], 'eBlue', -11, 6); },
  renvoi: (m) => { shield(m, 'steel', 'gold', 0.78, -4, 0); arrow(m, [1, 5], [11, 5], 'eBlue', 'blue', 'bstone'); m.group(); m.cone(Q(10, -6, 6), Q(3, -2, 6), 0.4, 1.2, 'eBlue'); m.cone(Q(10, -6, 6), Q(5, -8, 6), 0.4, 1, 'eBlue'); },
  reflexe: (m) => { hourglass(m, 'eBlue'); },
  pas_encore: (m) => { heart(m, 1.02); bolt(m, 'eWhite', 0.55, 0, 0.6, 7); m.group(); },
  monture: (m) => { dragonHead(m); m.group(); path(m, [[7, -5], [2, -6], [-3, -3], [-8, -4]], 0.7, 0.7, 'gold', 5); },
  saut: (m) => { m.group(0.6); m.cone(Q(-8, -8), Q(-5, 5), 1.6, 1.3, 'red'); m.cone(Q(-5, 5), Q(2, 9), 1.3, 1, 'red'); const w = [-5, 5], f = [[2, 9], [9, 7], [9, 0], [5, -6], [-3, -9], [-8, -8]]; for (const p of f.slice(1, 5)) { m.group(); m.cone(Q(...w), Q(...p), 1, 0.4, 'red'); } m.group(); for (let i = 0; i < 5; i++) m.tri(Q(...w, -1), Q(...f[i], -1), Q(...f[i + 1], -1), 0.6, 'blood'); },
  roulade: (m) => { m.group(); arc(m, 9, 2.4, -2.6, 0.6, 2, 'eBlue'); head(m, -7.4, -4.6, 2.2, 5.6, 3, 'eBlue'); m.group(); m.ball(Q(0, 0), 4.2, 'leather'); m.group(); m.cone(Q(-3, 2, 3), Q(3, -2, 3), 0.7, 0.7, 'gold'); },
  // --- Statistiques et arbre
  life: (m) => heart(m), lifeRegen: (m) => { heart(m); plus(m, 0, 0.6); },
  lifeOnKill: (m) => { drop(m, 'eRed', 1); m.group(); path(m, [[-6, -8], [6, 2]], 0.4, 1, 'eWhite', 8); path(m, [[6, -8], [-6, 2]], 0.4, 1, 'eWhite', 8); },
  mana: (m) => drop(m, 'eBlue'), manaRegen: (m) => { drop(m, 'eBlue'); plus(m, 0, -2.6); },
  armour: (m) => shield(m, 'steel', 'dsteel'), allResist: (m) => { shield(m, 'violet', 'gold'); spark(m, 0, 0.4, 5); },
  fireResist: (m) => { shield(m, 'night', 'gold'); flame(m, 'eGold', 0.62, 0, 0.6, 6); }, coldResist: (m) => flake(m), lightningResist: (m) => { shield(m, 'night', 'gold'); bolt(m, STEEL, 0.62, 0, 0.4, 6); },
  poisonResist: (m) => { shield(m, 'night', 'gold'); drop(m, WIND, 0.5, 0, 0.6, 5); }, cold: (m) => flake(m), lightning: (m) => bolt(m), poison: (m) => flask(m, WIND),
  ailment: (m) => { flask(m, INKY); m.group(); for (const [x, y] of [[-8, 6], [8, 5], [7, 9]]) m.ball(Q(x, y), 1.4, INKY); },
  addedDamage: (m) => { sword(m, [-9, -9], [7, 7], 'steel', 2); plus(m, 6, -5, STEEL); }, increasedDamage: (m) => { sword(m, [-4, -10], [-4, 10], 'steel', 2); m.group(); m.cone(Q(6, -8), Q(6, 2), 1.4, 1.4, STEEL); head(m, 6, 1, PI / 2, 7, 4, STEEL); },
  attackSpeed: (m) => { m.group(); for (const x of [-7, 0, 7]) path(m, [[x - 3, 8], [x + 3, 0], [x - 3, -8]], 1.4, 1.4, x === 7 ? 'eWhite' : STEEL); },
  critChance: (m) => { m.group(); ring(m, 7, 1.2, STEEL); m.group(); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) m.cone(Q(x * 10.6, y * 10.6, 2), Q(x * 4, y * 4, 2), 1.1, 0.8, 'steel'); m.ball(Q(0, 0), 1.6, 'eRed'); },
  critMultiplier: (m) => { m.group(); for (let i = 0; i < 8; i++) { const a = (i * PI) / 4 + PI / 8, r = i % 2 ? 7 : 11; m.cone(Q(0, 0), Q(cos(a) * r, sin(a) * r), 3.4, 0.2, STEEL); } m.group(); m.ball(Q(0, 0, 3), 2.6, 'eWhite'); },
  furyGain: (m) => { flame(m, STEEL, 0.95); m.group(); m.ball(Q(0, -4, 6), 2.4, 'eWhite'); },
  area: (m) => { m.group(); ring(m, 9.6, 0.9, 'eBlue'); ring(m, 5.6, 0.9, 'eBlue'); m.group(); m.ball(Q(0, 0), 2.4, 'eWhite'); },
  cooldown: (m) => hourglass(m), moveSpeed: (m) => { boot(m, 3, 0, 'brown', 'gold'); speed(m, [6, 1, -4], WIND, -11, 5); },
  keystone: (m) => { m.group(); m.cone(Q(0, 9), Q(0, 1), 3.6, 6.4, WIND, { lit: -1 }); m.cone(Q(0, 1), Q(0, -10), 6.4, 0.4, WIND, { lit: -1 }); m.group(); for (const s of [-1, 1]) m.cone(Q(s * 3, -9), Q(s * 8, 2), 1, 0.4, 'gold'); },
  // --- Matériaux
  epluchure: (m) => { m.group(0.8); m.oval(Q(0, 2), [7, 6.4, 2], 'sand', { ax: AX(), tex: 'scale' }); m.cone(Q(0, -1), Q(0, -10), 5, 0.4, 'sand'); m.group(); m.cone(Q(0, 7, 2), Q(0, -7, 2), 0.8, 0.3, 'gold'); },
  seve: (m) => { drop(m, STEEL); m.group(); m.ball(Q(-2, -2, 6.4), 1.3, 'eWhite'); },
  noyau: (m) => { m.group(); m.oval(Q(0, 0), [7, 9.4, 7], 'egg', { ax: AX(0.15), tex: 'scale' }); m.group(); path(m, [[1, 7], [3.4, 2.6], [-0.6, 0], [2, -5]], 0.9, 0.5, INKY, 7); },
  cadenas: (m) => { m.group(); arc(m, 4.6, 0, PI, 1.4, 1.4, 'steel', 0, 3); m.cone(Q(-4.6, 3), Q(-4.6, -1), 1.4, 1.4, 'steel'); m.cone(Q(4.6, 3), Q(4.6, -1), 1.4, 1.4, 'steel'); m.group(); m.box(Q(0, -4.6, 1), [7.4, 5.4, 3], 'gold', { ax: AX() }); m.group(); m.ball(Q(0, -3.4, 4.4), 1.5, 'pit'); m.cone(Q(0, -4, 4.6), Q(0, -7.4, 4.6), 0.8, 0.8, 'pit'); },
  gemme: (m) => { m.group(); m.cone(Q(0, 2), Q(0, -9.6), 7.4, 0.4, 'eBlue', { lit: -1 }); m.cone(Q(0, 2), Q(0, 6.6), 7.4, 4, 'eBlue', { lit: -0.4 }); },
  carte: (m) => { page(m, 0, 0, 0.1, 8.4, 7, 'sand'); m.group(); path(m, [[-6, -3], [-2, 2], [2, -1], [5, 3]], 0.6, 0.6, 'eRed', 2); },
};

const names = Object.keys(ICONS), COLS = 12, sheet = new Img(COLS * SIZE, Math.ceil(names.length / COLS) * SIZE);
names.forEach((id, i) => { const m = new Model(); ICONS[id](m); sheet.draw(render(m, SIZE, SIZE, 12, 12, { yaw: 0, under: true, light: [-0.6, 0.65, 0.5], edge: 1.6, scale: 0.92 }), (i % COLS) * SIZE, Math.floor(i / COLS) * SIZE); });
if (process.argv[2] === 'essai') { const bg = new Img(sheet.w, sheet.h); for (let i = 0; i < bg.d.length; i += 4) bg.d.set([28, 22, 46, 255], i); bg.draw(sheet, 0, 0); bg.up(4).save(process.argv[3] + '/icones.png'); }
else { const at = new URL('../../src/dragon/', import.meta.url); sheet.save(new URL('images/icones.png', at)); fs.writeFileSync(new URL('icones.json', at), JSON.stringify({ size: SIZE, cols: COLS, names })); }
console.log(names.length, 'icônes');
