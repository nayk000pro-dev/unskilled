import type Phaser from 'phaser';
import { INK, make } from './textures';

/** Murets : de la pierre claire, basse et plate sur le dessus, pour ne jamais les confondre avec une haie. */
export const FENCE = { foot: 0.64 };
const HIGH = 25, WIDE = 0.27, END = 0.43;
const LOOKS = {
  potager: { cap: '#efe3c4', edge: '#cdbb94', face: '#b8a47e', dark: '#94815f', trim: '#7fbf6a' },
  neiges: { cap: '#f6fbff', edge: '#c9dcef', face: '#8f9fbd', dark: '#71809f', trim: '#ffffff' },
  plage: { cap: '#fff4e2', edge: '#f0cfae', face: '#dba583', dark: '#b98062', trim: '#8fd6cf' },
} as const;

export function makeFences(scene: Phaser.Scene): void {
  for (const [region, look] of Object.entries(LOOKS)) for (const axis of ['x', 'y'] as const) for (const part of ['a', 'b', 'c'] as const) {
    make(scene, `muret_${region}_${axis}${part}`, 128, 100, (c) => {
      const from = part === 'a' ? -END : -0.5, to = part === 'c' ? END : 0.5, side = axis === 'x' ? 1 : -1;
      // `u` le long du muret, `v` en travers, `h` en hauteur.
      const at = (u: number, v: number, h: number): [number, number] => [64 + side * (u - v) * 62, 64 + (u + v) * 31 - h];
      const trace = (points: [number, number][], close = true) => { c.beginPath(); points.forEach((p) => c.lineTo(...p)); if (close) c.closePath(); };
      const fill = (color: string, points: [number, number][]) => { trace(points); c.fillStyle = color; c.fill(); c.strokeStyle = color; c.lineWidth = 0.8; c.stroke(); };
      const line = (color: string, wide: number, points: [number, number][]) => { trace(points, false); c.strokeStyle = color; c.lineWidth = wide; c.stroke(); };
      c.lineCap = c.lineJoin = 'round';
      const v = WIDE, over = WIDE + 0.05;
      fill(look.face, [at(from, v, 0), at(to, v, 0), at(to, v, HIGH - 6), at(from, v, HIGH - 6)]);
      if (part === 'c') fill(look.dark, [at(to, v, 0), at(to, -v, 0), at(to, -v, HIGH - 6), at(to, v, HIGH - 6)]);
      // Joints des pierres.
      line(look.dark, 2, [at(from, v, 9), at(to, v, 9)]);
      for (const [u, low] of [[-0.3, 1], [0.08, 1], [0.38, 1], [-0.14, 0], [0.24, 0]] as const) line(look.dark, 2, [at(u, v, low ? 1 : 10), at(u, v, low ? 8 : 18)]);
      // Dalle du dessus, un peu plus large : c'est elle qui dit « ici, on saute ».
      fill(look.edge, [at(from, over, HIGH - 7), at(to, over, HIGH - 7), at(to, over, HIGH), at(from, over, HIGH)]);
      if (part === 'c') fill(look.edge, [at(to, over, HIGH - 7), at(to, -over, HIGH - 7), at(to, -over, HIGH), at(to, over, HIGH)]);
      fill(look.cap, [at(from, -over, HIGH), at(to, -over, HIGH), at(to, over, HIGH), at(from, over, HIGH)]);
      line(look.edge, 2, [at(0.02, -over, HIGH), at(0.02, over, HIGH)]);
      // Contour : seulement là où le muret s'arrête.
      const ink = (points: [number, number][]) => line(INK, 3, points);
      ink([at(from, -over, HIGH), at(to, -over, HIGH)]);
      ink([at(from, over, HIGH - 7), at(to, over, HIGH - 7)]);
      ink([at(from, v, 0), at(to, v, 0)]);
      if (part === 'a') ink([at(from, -over, HIGH), at(from, over, HIGH), at(from, over, HIGH - 7), at(from, v, HIGH - 7), at(from, v, 0)]);
      if (part === 'c') { ink([at(to, over, HIGH - 7), at(to, -over, HIGH - 7), at(to, -over, HIGH)]); ink([at(to, v, HIGH - 7), at(to, v, 0), at(to, -v, 0), at(to, -v, HIGH - 7)]); }
      // Mousse, neige ou coquillages.
      c.fillStyle = look.trim;
      const dots = region === 'neiges' ? [[-0.3, 0.3, 9], [0.1, 0.31, 12], [0.35, 0.3, 8]] : [[-0.32, 0.26, 7], [0.3, 0.29, 6], [-0.05, -0.2, 5]];
      for (const [u, w, r] of dots as [number, number, number][]) { if (u < from + 0.05 || u > to - 0.05) continue; const [x, y] = at(u, w, HIGH - (w > 0.28 ? 2 : 0)); c.beginPath(); c.ellipse(x, y, r, r * 0.55, side * 0.4, 0, Math.PI * 2); c.fill(); }
    });
  }
}
