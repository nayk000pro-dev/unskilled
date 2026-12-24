// Écran titre et récits : `node outils/dessins/tableaux.mjs` refait src/dragon/images/tableaux.png et src/dragon/tableaux.json.
// Essai : `node outils/dessins/tableaux.mjs <débuts de noms,séparés> <dossier>`.
import fs from 'node:fs';
import { hash, hex, Img, M, Model, render, S2 } from './px.mjs';
import { BOSSES } from './creatures.mjs';
import { HEROES } from './modeles.mjs';

const { sin, cos, PI } = Math, TAU = PI * 2;
const R = [S2, -S2, 0], U = [-0.5 * S2, -0.5 * S2, 0.866], D = [0.866 * S2, 0.866 * S2, 0.5];
const Q = (a, b, d = 0) => [R[0] * a + U[0] * b + D[0] * d, R[1] * a + U[1] * b + D[1] * d, U[2] * b + D[2] * d], AX = [Q(1, 0), Q(0, 1), D];
Object.assign(M, { automne: ['#2a0f1c', '#5c1f22', '#9c3b26', '#d06c30', '#f2a850'].map(hex), rouille: ['#240d1c', '#4a1826', '#7e2a2a', '#b04a30', '#de8644'].map(hex) });
const only = process.argv[2]?.split(','), out = [];
const put = (key, frames, ox, oy) => { if (!only || only.some((o) => key.startsWith(o))) out.push({ key, frames: frames.map((f) => f()), ox, oy }); };
const times = (n, f) => Array.from({ length: n }, (_, i) => () => f(i));

// --- La Gardienne de l'Automne, sur sa tour
put('gardienne', times(6, (i) => render(BOSSES.gardienne({ t: i / 6, idle: i / 6, jaw: 0.3 + 0.12 * sin((i / 6) * TAU), turn: 0.35, walk: null }), 380, 330, 200, 240, { yaw: 90, scale: 1.72, far: 400, back: [0.55, 0.6, -0.55] })), 200, 240);
put('tour', [() => {
  const m = new Model(); m.group(); m.cyl([0, 0, -90], [0, 0, 70], 52, 'stone', { tex: 'brick' });
  for (let i = 0; i < 14; i++) { if (i % 5 === 2) continue; const a = (i / 14) * TAU; m.group(); m.box([cos(a) * 47, sin(a) * 47, 74 + hash(i, 2) * 4], [6, 8, 7], 'stone', { tex: 'brick', ax: [[cos(a), sin(a), 0], [-sin(a), cos(a), 0], [0, 0, 1]] }); }
  return render(m, 130, 220, 65, 90, { under: true });
}], 65, 28);
// --- Le héros, plus grand que dans le jeu
put('heros_dos', times(4, (i) => render(HEROES.aventurier({ idle: i / 4 }), 100, 100, 50, 80, { yaw: -60, scale: 1.5, back: [0.8, 0.4, -0.45] })), 50, 80);
put('heros_face', times(4, (i) => render(HEROES.aventurier({ idle: i / 4 }), 100, 100, 50, 80, { yaw: 0, scale: 1.5 })), 50, 80);
put('heros_marche', times(6, (i) => render(HEROES.aventurier({ walk: i / 6 }), 100, 100, 50, 80, { yaw: 0, scale: 1.5 })), 50, 80);
put('heros_chute', times(4, (i) => { const m = new Model(), a = 0.9 + 0.2 * sin((i / 4) * TAU), from = HEROES.aventurier({ walk: 0.12 + 0.05 * cos((i / 4) * TAU) }); const c = cos(a), s = sin(a); const turn = (p) => p && [p[0] * c - (p[2] - 16) * s, p[1], p[0] * s + (p[2] - 16) * c]; const dir = (p) => [p[0] * c - p[2] * s, p[1], p[0] * s + p[2] * c]; m.p = from.p.map((q) => { const r = { ...q }; for (const k of ['a', 'b', 'c', 'd']) if (Array.isArray(q[k])) r[k] = turn(q[k]); for (const k of ['u', 'n']) if (Array.isArray(q[k])) r[k] = dir(q[k]); if (q.ax) r.ax = q.ax.map(dir); return r; }); return render(m, 110, 110, 55, 55, { yaw: 0, scale: 1.7, under: true }); }), 55, 55);
// --- Le grand arbre d'automne
put('arbre', [() => {
  const m = new Model(); m.group(3);
  m.cone([0, 0, -2], [3, -2, 50], 10, 6.6, 'wood', { tex: 'wood' }); for (const [x, y] of [[16, 4], [-14, 8], [4, -18], [2, 16], [-10, -12]]) m.cone([x * 0.2, y * 0.2, 10], [x, y, -3], 5, 2, 'wood', { tex: 'wood' });
  m.group(2); for (const [x, y, z] of [[26, -26, 84], [-24, 24, 88], [6, 2, 100], [30, 16, 78], [-22, -18, 92]]) m.cone([3, -2, 46], [x, y, z], 5.4, 1.8, 'wood', { tex: 'wood' });
  const puffs = [[0, 0, 112, 26], [28, -28, 94, 20], [-28, 28, 98, 21], [32, 14, 90, 17], [-20, -20, 100, 20], [14, -14, 118, 19], [-14, 16, 120, 19], [42, -42, 82, 13], [-42, 42, 84, 13], [6, 30, 92, 17]];
  puffs.forEach(([x, y, z, r], i) => { m.group(); m.oval([x, y, z], [r, r, r * 0.74], i % 3 === 1 ? 'rouille' : 'automne', { tex: 'rough' }); for (let k = 0; k < 5; k++) { const a = k * 1.26 + i; m.oval([x + cos(a) * r * 0.72, y + sin(a) * r * 0.72, z - 2 + hash(i, k) * 8], [r * 0.46, r * 0.46, r * 0.36], (i + k) % 4 ? 'automne' : 'rouille', { tex: 'rough' }); } });
  return render(m, 200, 210, 100, 180);
}], 100, 180);
// --- Cœurs-Saisons, couronne, place vide
const heart = (mat, k = 1) => (m) => { m.group(3); for (const s of [-1, 1]) m.ball(Q(s * 4.4 * k, 3.6 * k), 5.6 * k, mat, { lit: -0.9 }); m.cone(Q(0, -0.4 * k), Q(0, -10.4 * k), 7.4 * k, 0.6, mat, { lit: -0.9 }); };
for (const [n, mat] of [['printemps', 'eGreen'], ['ete', 'eGold'], ['automne', 'eOrange'], ['hiver', 'eBlue']]) put(`coeur_${n}`, times(4, (i) => { const m = new Model(), k = 1 + [0, 0.1, 0.05, 0][i]; heart(mat, k)(m); m.group(); m.cone(Q(-12 * k, 2, 0), Q(-5, -9, 5), 0.8, 0.8, 'gold'); m.cone(Q(12 * k, 2, 0), Q(5, -9, 5), 0.8, 0.8, 'gold'); return render(m, 34, 34, 17, 17, { yaw: 0, under: true }); }), 17, 17);
put('coeur_vide', [() => { const m = new Model(); heart('basalt')(m); return render(m, 34, 34, 17, 17, { yaw: 0, under: true }); }], 17, 17);
put('couronne', [() => { const m = new Model(); m.group(); m.box(Q(0, -3), [8, 2, 3], 'gold', { ax: AX }); for (const [x, h] of [[-7, 5], [-3.4, 3], [0, 7], [3.4, 3], [7, 5]]) m.cone(Q(x, -2), Q(x * 1.15, h), 1.7, 0.4, 'gold'); m.group(); m.ball(Q(0, -3, 3), 1.6, 'eRed'); return render(m, 24, 20, 12, 11, { yaw: 0, under: true }); }], 12, 11);
// --- Enseigne du jeu
put('enseigne', [() => {
  const L = { U: [22, [[2, 30], [2, 8], [5, 2], [10, 0], [15, 2], [18, 8], [18, 30]]], N: [22, [[2, 0], [2, 30]], [[2, 30], [18, 0]], [[18, 0], [18, 30]]], S: [21, [[17, 25], [13, 29.6], [6, 29.6], [2, 24.6], [4, 18.6], [14, 13], [17.6, 6.6], [14, 0.6], [6, 0.6], [1, 5]]], K: [21, [[2, 0], [2, 30]], [[17, 30], [3, 13]], [[7, 17], [18, 0]]], I: [7, [[2, 0], [2, 21]]], L: [18, [[2, 30], [2, 0], [15, 0]]], E: [18, [[15, 30], [2, 30], [2, 0], [15, 0]], [[2, 15.6], [11, 15.6]]], D: [22, [[2, 0], [2, 30], [9, 30], [16, 24], [18, 15], [16, 6], [9, 0], [2, 0]]] };
  const m = new Model(), total = [...'UNSKILLED'].reduce((a, l) => a + L[l][0] + 4, -4); let x = -total / 2;
  for (const l of 'UNSKILLED') {
    const [w, ...lines] = L[l];
    m.group(0.8);
    for (const line of lines) {
      for (let i = 1; i < line.length; i++) m.cone(Q(x + line[i - 1][0], line[i - 1][1]), Q(x + line[i][0], line[i][1]), 2.3, 2.3, 'gold');
      // Chaque bout finit en griffe.
      for (const [e, o] of [[line[0], line[1]], [line.at(-1), line.at(-2)]]) { const a = e[0] - o[0], b = e[1] - o[1], n = Math.hypot(a, b), u = [a / n, b / n]; m.cone(Q(x + e[0], e[1]), Q(x + e[0] + u[0] * 3.4 - u[1] * 3.6, e[1] + u[1] * 3.4 + u[0] * 3.6), 2.1, 0.3, 'gold'); }
    }
    if (l === 'I') { m.group(1); m.ball(Q(x + 2, 28), 2.7, 'eOrange', { lit: -0.6 }); m.cone(Q(x + 2, 29), Q(x + 3, 38), 2.4, 0.2, 'eOrange', { lit: -0.5 }); }
    x += w + 4;
  }
  return render(m, 330, 84, 165, 66, { yaw: 0, scale: 1.5, under: true, light: [-0.5, 0.8, 0.4] });
}], 165, 66);

const pack = (list, W) => { let x = 0, y = 0, row = 0; const pos = []; for (const f of list) { if (x + f.w > W) { x = 0; y += row; row = 0; } pos.push([x, y]); x += f.w + 1; row = Math.max(row, f.h + 1); } const im = new Img(W, y + row); list.forEach((f, i) => im.draw(f, ...pos[i])); return [im, pos]; };
for (const q of out) {
  const { w, h } = q.frames[0]; let l = w, r = 0, t = h, b = 0;
  for (const f of q.frames) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (f.d[(y * w + x) * 4 + 3]) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); if (x === 0 || y === 0 || x === w - 1) q.cut = 1; }
  if (q.cut) console.log('touche le bord :', q.key);
  q.frames = q.frames.map((f) => f.crop(l, t, r - l + 1, b - t + 1)); q.ox -= l; q.oy -= t;
}
// L'enseigne va seule : elle sert de fond dans la page.
const sign = out.findIndex((q) => q.key === 'enseigne');
if (!only && sign >= 0) out.splice(sign, 1)[0].frames[0].save(new URL('../../src/dragon/interface/enseigne.png', import.meta.url));
out.sort((a, b) => b.frames[0].h - a.frames[0].h);
const [sheet, pos] = pack(out.flatMap((q) => q.frames), 1024), art = {}; let n = 0;
for (const q of out) art[q.key] = { w: q.frames[0].w, h: q.frames[0].h, ox: q.ox, oy: q.oy, at: q.frames.flatMap(() => pos[n++]) };
if (only) { const bg = new Img(sheet.w, sheet.h); for (let i = 0; i < bg.d.length; i += 4) bg.d.set([40, 30, 62, 255], i); bg.draw(sheet, 0, 0); bg.save(process.argv[3] + '/tableaux.png'); }
else { const at = new URL('../../src/dragon/', import.meta.url); sheet.save(new URL('images/tableaux.png', at)); fs.writeFileSync(new URL('tableaux.json', at), JSON.stringify(art)); }
console.log(out.map((q) => `${q.key} ${q.frames[0].w}x${q.frames[0].h}`).join(', '), sheet.w, sheet.h);
