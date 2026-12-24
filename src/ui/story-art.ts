import { AUTUMN, type C, dot, ease, EMBERS, halo, hut, leaf, Paint, pose, seed, turnip } from '../dragon/paysage';

/** Tableaux de l'histoire en pixel art. `back` : décor fixe, peint une fois ; `play` : ce qui bouge, `t` secondes depuis l'entrée. L'action tient à 210 pixels du centre. */
export interface Scene { back(p: Paint): void; play(c: C, w: number, h: number, t: number): void }

const HEARTS = ['coeur_printemps', 'coeur_ete', 'coeur_automne', 'coeur_hiver'] as const;
const NIGHT = ['#0b0819', '#140e28', '#20153c', '#331d52', '#4b2762'], NEAR = ['#1a1026', '#120b1c', '#0c0714'];

function stars(c: C, w: number, h: number, n: number, t: number): void {
  for (let i = 0; i < n; i++) if (Math.sin(t * (0.8 + seed(i + 7)) + i * 2.3) > -0.3) dot(c, seed(i) * w, seed(i + 99) * h * 0.55, i % 5 ? '#cfc3ea' : '#ffffff');
}
/** Braise d'un Don, au creux de la poitrine. */
function ember(c: C, x: number, y: number, power: number, color: string, t: number): void {
  if (power > 0.05) { halo(c, x, y, 18, color, power); dot(c, x - 1, y - 1 + Math.round(Math.sin(t * 4 + x)), '#ffffff', 3); return; }
  for (let i = 0; i < 3; i++) { const k = (t * 0.4 + seed(x + i)) % 1; dot(c, x + Math.sin(k * 6 + i) * 3, y - k * 26, k < 0.6 ? '#5f657f' : '#3d3f57'); }
}
/** Les Cœurs-Saisons en ronde. `held` dit lesquels battent encore. */
function wheel(c: C, x: number, y: number, r: number, spin: number, t: number, held: readonly boolean[]): void {
  for (let i = 0; i < 72; i++) if (i % 3) dot(c, x + Math.cos((i / 72) * Math.PI * 2) * r, y + Math.sin((i / 72) * Math.PI * 2) * r * 0.42, '#6f4031');
  held.map((on, i) => ({ on, i, a: spin + (i * Math.PI) / 2 })).sort((p, q) => Math.sin(p.a) - Math.sin(q.a)).forEach(({ on, i, a }) => {
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * 0.42;
    if (on) halo(c, px, py, 44, EMBERS[i]!, 0.8);
    pose(c, on ? HEARTS[i]! : 'coeur_vide', px, py, t * 5 + i);
  });
}

/** Un soir ordinaire, et une feuille qui remonte. */
const evening: Scene = {
  back: (p) => void p.sky(['#140e28', '#2c1846', '#54244e', '#8a3a4c', '#c4603f', '#f0a050'], p.h * 0.84, 4).ridge(p.h * 0.72, 40, 0.012, ['#4d2448', '#3b1c40', '#2c1636'], 5).ridge(p.h * 0.84, 26, 0.02, ['#2e1832', '#22122a', '#180d20'], 8, '#8a4a3c'),
  play(c, w, h, t) {
    const x = w / 2, y = h - 26;
    pose(c, 'arbre', x + 118, y + 4);
    for (let i = 0; i < 16; i++) { const k = (t * (0.07 + seed(i) * 0.05) + seed(i + 20)) % 1; leaf(c, x + 60 + seed(i + 40) * 120 - k * 50 + Math.sin(k * 14 + i) * 8, y - 100 + k * 100, t * 4 + i, AUTUMN[i % 3]!); }
    pose(c, 'heros_marche', x - 30, y, t < 1.6 ? t * 7 : 0);
    // Celle-ci remonte.
    const k = ease((t - 0.8) / 4.6), lx = x + 10 + Math.sin(k * 7) * 18 + k * 60, ly = y - 8 - k * 118;
    halo(c, lx, ly, 22 + Math.sin(t * 4) * 3, '#ffe880', 0.9); leaf(c, lx, ly, t * 3, '#fff8c8', 2);
  },
};

/** La chute entre deux mondes. */
const falling: Scene = {
  back: (p) => void p.sky(['#0b0819', '#160f30', '#241a4c', '#37286c', '#2f4c70', '#2b6a58'], p.h, 7, 3),
  play(c, w, h, t) {
    for (let i = 0; i < 110; i++) { const v = 0.35 + seed(i) * 0.8, y = h * 1.15 - ((t * v + seed(i + 50)) % 1) * h * 1.3; dot(c, seed(i + 100) * w, y, i % 9 ? (i % 2 ? '#5a4a8c' : '#8a74c2') : EMBERS[i % 4]!, 1, 8 + Math.round(v * 20)); }
    const x = w / 2 + Math.sin(t * 0.9) * 14, y = h * 0.52 + Math.sin(t * 1.3) * 6;
    halo(c, x + 52, y - 40, 26, '#ffe880', 0.9); leaf(c, x + 52, y - 40, t * 6, '#fff8c8', 2);
    pose(c, 'heros_chute', x, y, t * 5);
    for (let i = 0; i < 5; i++) halo(c, w / 2 + (i - 2) * 90, h + 10, 70 + t * 2, '#4ccf5a', 0.6);
  },
};

/** L'année qui tourne, et les braises qui descendent sur les maisons. */
const year: Scene = {
  back: (p) => void p.sky([...NIGHT, '#6b3368', '#a0506e'], p.h * 0.92, 2, 2.2, 0.0015).ridge(p.h * 0.8, 60, 0.014, ['#3b2450', '#2f1d44', '#241636'], 3).ridge(p.h * 0.94, 18, 0.02, NEAR, 9, '#4d4668'),
  play(c, w, h, t) {
    [-170, -128, -78, 66, 116, 164].forEach((dx, i) => hut(c, w / 2 + dx, h - 20 + (i % 2) * 6, 1, 1 + seed(i + 4) * 0.4));
    wheel(c, w / 2, h * 0.36, 112, t * 0.45, t, [true, true, true, true]);
    for (let i = 0; i < 14; i++) { const k = (t * 0.17 + seed(i)) % 1, x = w / 2 + (seed(i + 30) - 0.5) * 220 + (seed(i + 60) - 0.5) * 150 * k, y = h * 0.42 + k * h * 0.5; halo(c, x, y, 10, EMBERS[i % 4]!, Math.sin(k * Math.PI)); dot(c, x, y, '#ffffff', 2); }
  },
};

/** La Gardienne garde son Cœur et donne les trois autres. */
const stopped: Scene = {
  back: (p) => void p.sky(['#120b1c', '#26122c', '#451c34', '#6d2c36', '#9c3b26'], p.h * 0.95, 6).ridge(p.h * 0.78, 70, 0.016, ['#3a1830', '#2c1228', '#1e0d1e'], 4).ridge(p.h * 0.92, 16, 0.02, NEAR, 12, '#7e3a30'),
  play(c, w, h, t) {
    const x = w / 2, y = h - 24;
    halo(c, x - 10, y - 70, 130, '#a04414', 0.7);
    pose(c, 'gardienne', x, y, t * 5);
    const hx = x - 34, hy = y - 40;
    halo(c, hx, hy, 40, '#e07a2c', 0.9); pose(c, 'coeur_automne', hx, hy, t * 4);
    const k = ease((t - 0.6) / 3.2);
    ([[0, -168, 0.4], [3, 168, 0.36], [1, 150, 0.72]] as const).forEach(([i, dx, dy], n) => {
      const px = hx + (x + dx - hx) * k, py = hy + (h * dy - hy) * k - Math.sin(k * Math.PI) * 34;
      if (k <= 0) return;
      halo(c, px, py, 36, EMBERS[i], 0.8 * k); pose(c, HEARTS[i], px, py, t * 5 + n);
      // Une couronne pour chaque souverain.
      if (t > 3) pose(c, 'couronne', px, py - 17 - (1 - ease((t - 3) / 0.7)) * 20);
    });
    for (let i = 0; i < 22; i++) leaf(c, x + (seed(i) - 0.5) * 420, 16 + seed(i + 7) * h * 0.72, i, AUTUMN[i % 3]!);
  },
};

/** Au Refuge, les braises s'éteignent. Le nouveau venu n'en a jamais eu. */
const giftless: Scene = {
  back: (p) => void p.sky([...NIGHT, '#57407a'], p.h * 0.95, 3, 2, 0.002).moon(p.w / 2 + 150, p.h * 0.2, 26).ridge(p.h * 0.8, 40, 0.014, ['#2f2450', '#241a40', '#1a1230'], 2).ridge(p.h * 0.88, 12, 0.02, ['#1f2a30', '#182026', '#10151c'], 11, '#39504a'),
  play(c, w, h, t) {
    const x = w / 2, y = h - 24;
    [-190, -140, 146, 196].forEach((dx, i) => hut(c, x + dx, y - 14, ease((5 + i * 0.4 - t) / 1.5), 1.5));
    (['margote', 'basile', 'josephine', 'barnabe', 'celeste', 'marcel'] as const).forEach((who, i) => {
      const dx = [-128, -90, -52, 52, 90, 128][i]!, py = y + (i % 2) * 6;
      pose(c, `folk_${who}`, x + dx, py, t * 4 + i, dx > 0);
      ember(c, x + dx, py - 20, i === 4 ? 0.7 + Math.sin(t * 6) * 0.2 : ease(1.8 + i * 0.7 - t), EMBERS[i % 4]!, t);
    });
    halo(c, x, y - 26, 48, '#8a74c2', 0.6);
    pose(c, 'heros_face', x, y + 6, t * 4);
    pose(c, 'coeur_vide', x, y - 66 + Math.sin(t * 2) * 2);
  },
};

/** La première étincelle. */
const spark: Scene = {
  back: (p) => void p.sky(['#0c1420', '#132430', '#1c3a40', '#2a5a50', '#4d8148'], p.h * 0.95, 5).ridge(p.h * 0.74, 50, 0.016, ['#1f3a3c', '#182e32', '#122228'], 6).pines((x) => p.top(x, p.h * 0.86, 14, 0.02, 10), 34, 13, '#10201f', 4).ridge(p.h * 0.86, 14, 0.02, ['#1c2b28', '#141f20', '#0c1416'], 10, '#4d6a48'),
  play(c, w, h, t) {
    const x = w / 2, y = h - 22, k = ease((t - 1) / 1.8), full = ease((t - 2.8) / 1);
    [[88, 0], [134, -8], [176, 4]].forEach(([dx, dy], i) => turnip(c, x + dx!, y + dy!, t * 5 + i));
    halo(c, x - 70, y - 28, 34 + full * 60 + Math.sin(t * 3) * 4, '#f0c040', 0.4 + full * 0.6);
    pose(c, 'heros_face', x - 70, y + 4, t * 4);
    if (full > 0) pose(c, 'coeur_ete', x - 70, y - 72, t * 6); else pose(c, 'coeur_vide', x - 70, y - 72);
    if (k > 0 && full < 1) for (let i = 0; i < 14; i++) { const q = Math.max(0, k - i * 0.025), px = x + 88 - 158 * q, py = y - 24 - 48 * q - Math.sin(q * Math.PI) * 50; if (!i) halo(c, px, py, 16, '#ffe880', 1); dot(c, px, py, i ? (i < 6 ? '#ffe880' : '#d9ae55') : '#ffffff', i < 4 ? 3 : 2); }
  },
};

/** Fin provisoire : trois Cœurs sur quatre. */
const three: Scene = {
  back: (p) => void p.sky(['#100c26', '#241a4c', '#4b2f78', '#8a4a7c', '#d07a60', '#f2b070'], p.h * 0.94, 2, 2, 0.001).ridge(p.h * 0.8, 50, 0.014, ['#4b2f5c', '#38244a', '#281a38'], 3).ridge(p.h * 0.93, 16, 0.02, NEAR, 9, '#8a5a50'),
  play(c, w, h, t) {
    const x = w / 2, y = h - 18;
    [-176, -132, -86, 84, 130, 176].forEach((dx, i) => hut(c, x + dx, h - 24 + (i % 2) * 6, ease(t - i * 0.4), 1.1 + seed(i + 4) * 0.4));
    ([['celeste', -44], ['basile', 46]] as const).forEach(([who, dx], i) => { pose(c, `folk_${who}`, x + dx, y, t * 4, dx > 0); ember(c, x + dx, y - 20, ease(t - 1 - i), EMBERS[i * 3]!, t); });
    pose(c, 'heros_dos', x, y + 2, t * 4);
    // La ronde repart, hésite, et bute sur la place vide.
    wheel(c, x, h * 0.32, 112, Math.sin(t * 0.8) * 0.16 + 0.4, t, [true, true, false, true]);
  },
};

/** Quelque part, l'Automne attend. */
const waiting: Scene = {
  back: (p) => void p.sky(['#160c20', '#30142e', '#5c2234', '#983c34', '#d0683a', '#f0a050'], p.h * 0.95, 8).ridge(p.h * 0.8, 70, 0.012, ['#4a1c30', '#361428', '#260e1e'], 5).ridge(p.h * 0.92, 22, 0.018, NEAR, 13, '#9c4a30'),
  play(c, w, h, t) {
    const x = w / 2, y = h - 24;
    pose(c, 'arbre', x - 120, y + 4);
    halo(c, x + 70, y - 60, 120, '#a04414', 0.6);
    pose(c, 'gardienne', x + 90, y, t * 3);
    halo(c, x + 56, y - 38, 40, '#e07a2c', 0.9); pose(c, 'coeur_automne', x + 56, y - 38, t * 3);
    // Des feuilles arrêtées en plein vol.
    for (let i = 0; i < 34; i++) leaf(c, x + (seed(i) - 0.5) * 460, 14 + seed(i + 7) * h * 0.78, i, AUTUMN[i % 3]!, 1 + (i % 4 === 0 ? 1 : 0));
  },
};

export const SCENES = { evening, falling, year, stopped, giftless, spark, three, waiting } as const satisfies Record<string, Scene>;
export type SceneId = keyof typeof SCENES;
export { stars };
