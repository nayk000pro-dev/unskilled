// Cadres et cercles de l'interface : `node outils/dessins/interface.mjs` refait src/dragon/interface/case_*.png et cercles.png.
import { hex, Img, lerp, INK, Model, render, S2 } from './px.mjs';

const { sin, cos } = Math, R = [S2, -S2, 0], U = [-0.5 * S2, -0.5 * S2, 0.866], D = [0.866 * S2, 0.866 * S2, 0.5];
const Q = (a, b, d = 0) => [R[0] * a + U[0] * b + D[0] * d, R[1] * a + U[1] * b + D[1] * d, U[2] * b + D[2] * d];
const AX = [Q(1, 0), Q(0, 1), D], at = new URL('../../src/dragon/interface/', import.meta.url);

/** Case à étirer en neuf morceaux : liseré de la couleur donnée, coins griffus. */
function box(name, edge, light, body) {
  const n = 24, im = new Img(n, n), [e, l, b] = [edge, light, body].map(hex);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.min(x, y, n - 1 - x, n - 1 - y), cx = Math.min(x, n - 1 - x), cy = Math.min(y, n - 1 - y);
    if (cx + cy < 2) continue;
    im.set(x, y, d === 0 ? hex('#0a0612') : d === 1 ? (x + y < n ? e : lerp(e, INK, 0.35)) : d === 2 ? lerp(e, INK, 0.65) : d === 3 ? lerp(b, INK, 0.4) : b);
    if (d > 0 && ((cx === 1 && cy < 5) || (cy === 1 && cx < 5) || (cx === 2 && cy === 2))) im.set(x, y, l);
  }
  im.save(new URL(`case_${name}.png`, at));
}
box('magic', '#4a68c8', '#a9c4ff', '#141a38'); box('rare', '#c08a2c', '#fff0b0', '#2a1e1c'); box('unique', '#2fa890', '#b0fff0', '#0f2628'); box('set', '#6fa83a', '#e0ffb0', '#1a2618');
box('actif', '#d9ae55', '#fff4c8', '#3a1a34'); box('vide', '#2a2440', '#3c3558', '#0f0c1a');

/** Un dragon enroulé tient le cercle : or pour la vie, acier de lune pour le mana. */
function ring(life) {
  const W = 92, m = new Model(), mat = life ? 'gold' : 'steel', hi = life ? 'red' : 'blue', s = life ? 1 : -1, rr = 30.5, a0 = -0.55, a1 = 5.35, n = 30;
  const w = (t) => 1.2 + 3.7 * t ** 0.7, ang = (t) => a0 + (a1 - a0) * t;
  let p = null;
  m.group(1);
  for (let i = 0; i <= n; i++) { const t = i / n, a = ang(t), q = Q(s * cos(a) * (rr + w(t) * 0.35), sin(a) * (rr + w(t) * 0.35) - 2, t * 4); if (p) m.cone(p[0], q, p[1], w(t), mat, { tex: 'scale' }); p = [q, w(t)]; }
  for (let i = 5; i < n - 1; i += 2) { const t = i / n, a = ang(t); m.group(); m.cone(Q(s * cos(a) * (rr + w(t)), sin(a) * (rr + w(t)) - 2, t * 4), Q(s * cos(a + 0.07) * (rr + w(t) * 2 + 1.4), sin(a + 0.07) * (rr + w(t) * 2 + 1.4) - 2, t * 4), 1.7, 0.3, hi); }
  const hx = s * cos(a1) * 31, hy = sin(a1) * 31 - 2;
  m.group(1.4); m.oval(Q(hx, hy, 6), [6, 5, 5], mat, { ax: AX }); m.cone(Q(hx + s * 2, hy - 0.5, 7), Q(hx + s * 10, hy + 1, 7), 3.8, 2.2, mat);
  m.group(); m.ball(Q(hx + s * 3.4, hy + 1.8, 11), 1.4, life ? 'eRed' : 'eBlue');
  for (const k of [0, 1]) { m.group(); m.cone(Q(hx - s * 2, hy + 3, 7 + k * 3), Q(hx - s * (8 + k * 3), hy + (k ? -3 : 7), 8), 2, 0.3, 'bone'); }
  for (const g of [2.1, 3.6]) { m.group(); for (const o of [-0.16, 0, 0.16]) m.cone(Q(s * cos(g + o) * 29, sin(g + o) * 29 - 2, 6), Q(s * cos(g + o) * 22, sin(g + o) * 22 - 2, 6), 1.6, 0.4, 'bone'); }
  return render(m, W, W, 46, 46, { yaw: 0, under: true, edge: 1.6 });
}
const both = new Img(184, 92); both.draw(ring(true), 0, 0); both.draw(ring(false), 92, 0); both.save(new URL('cercles.png', at));
