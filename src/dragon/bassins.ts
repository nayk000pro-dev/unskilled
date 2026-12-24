/** Bassins creusés dans le sol et terrain de volley : peints point par point, un point pour deux pixels d'écran. */
import * as Phaser from 'phaser';
import { TILE } from '../core/map';
import { hash, noise } from './paysage';

type Ink = readonly [number, number, number];
const hex = (s: string): Ink => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)) as unknown as Ink;
const inks = (s: string) => s.split(' ').map(hex);
/** Rebord, du clair au sombre, puis paroi, puis eau, du fond à l'écume. */
const POOLS: Record<string, { rim: Ink[]; wall: Ink[]; water: Ink[] }> = {
  potager: { rim: inks('#8b8a93 #665f70 #474253'), wall: inks('#2b2636 #1c1826'), water: inks('#0f2a35 #15404a #1e5a5c #3f8a7c') },
  neiges: { rim: inks('#f4fbff #c8dbe8 #8fb0d0'), wall: inks('#2f5f96 #1d3f70'), water: inks('#0c2148 #14356a #1f5190 #7fcbe2') },
  plage: { rim: inks('#d6bd98 #a98872 #785a58'), wall: inks('#3a2c44 #241c34'), water: inks('#0d2f4c #114a64 #1a6c7e #7fd6cf') },
};
const INK = hex('#0d0a14');
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16);

/** Peint l'eau des cases `pond` par-dessus le sol d'une salle. */
export function paintPools(c: CanvasRenderingContext2D, size: number, region: string, pond: (i: number, j: number) => boolean): void {
  const cells: [number, number][] = [];
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) if (pond(i, j)) cells.push([i, j]);
  if (cells.length === 0) return;
  const { rim, wall, water } = POOLS[region] ?? POOLS.potager!, W = size * TILE, H = W / 2, mask = new Set(cells.map(([i, j]) => j * size + i));
  const small = document.createElement('canvas'); small.width = W; small.height = H;
  const pen = small.getContext('2d')!, image = pen.createImageData(W, H);
  const wet = (i: number, j: number) => (i < 0 || j < 0 || i >= size || j >= size ? pond(i, j) : mask.has(j * size + i));
  for (const [i, j] of cells) {
    const mx = W / 2 + ((i - j) * TILE) / 2, my = ((i + j + 1) * TILE) / 4;
    for (let py = Math.floor(my - TILE / 4); py <= my + TILE / 4; py++) for (let px = Math.floor(mx - TILE / 2); px <= mx + TILE / 2; px++) {
      if (px < 0 || py < 0 || px >= W || py >= H) continue;
      const sx = px + 0.5 - W / 2, sy = (py + 0.5) * 2, x = sy + sx, y = sy - sx;
      if (Math.floor(x / TILE) !== i || Math.floor(y / TILE) !== j) continue;
      const u = x - i * TILE, v = y - j * TILE, no = 99;
      // Distance au bord : au fond, on voit la paroi ; devant, seulement le rebord.
      const far = Math.min(wet(i - 1, j) ? no : u, wet(i, j - 1) ? no : v), near = Math.min(wet(i + 1, j) ? no : TILE - u, wet(i, j + 1) ? no : TILE - v);
      const corner = Math.min(wet(i - 1, j - 1) ? no : Math.max(u, v), wet(i + 1, j + 1) ? no : Math.max(TILE - u, TILE - v), wet(i - 1, j + 1) ? no : Math.max(u, TILE - v), wet(i + 1, j - 1) ? no : Math.max(TILE - u, v));
      const d = Math.min(far, near, corner) + (noise(px * 0.21 + 9, py * 0.32 + 9, 11) - 0.5) * 5, grain = BAYER[(py & 3) * 4 + (px & 3)]!, back = far < near;
      let ink: Ink;
      if (d < 7) ink = d < 1 ? INK : rim[Math.min(2, Math.floor((back ? 0.4 : 1.1) + noise(px * 0.16, py * 0.3, 6) * 1.6 + grain * 0.5))]!;
      else if (d < 9) ink = INK;
      else if (back && d < 19) ink = wall[d > 14 ? 1 : 0]!;
      else if (d < (back ? 22 : 12)) ink = hash(px >> 2, py, 4) > 0.35 ? water[3]! : water[2]!;
      else {
        const swell = noise(px * 0.05 + 3, py * 0.13 + 3, 21) * 0.75 + noise(px * 0.14, py * 0.4, 22) * 0.35;
        ink = water[Math.max(0, Math.min(2, Math.floor(swell * 3.4 - 0.35 + grain * 0.5 + (d < 30 ? 0.35 : 0))))]!;
      }
      image.data.set([...ink, 255], (py * W + px) * 4);
    }
  }
  pen.putImageData(image, 0, 0);
  c.drawImage(small, 0, 0, W * 2, H * 2);
}

/** Terrain de volley, centré dans l'image : sable tassé et cordes d'os. `l` et `b` : demi-longueurs, dans le sens du monde. */
export function paintCourt(scene: Phaser.Scene, key: string, l: number, b: number, along: 'x' | 'y'): void {
  if (scene.textures.exists(key)) return;
  const R = l + b + 24, W = Math.ceil(R), H = Math.ceil(R / 2), tex = scene.textures.createCanvas(key, W * 2, H * 2)!, small = document.createElement('canvas');
  small.width = W; small.height = H;
  const pen = small.getContext('2d')!, image = pen.createImageData(W, H), sand = inks('#4f3f4d #6b5458 #846a64 #9b7f70'), rope = inks('#d0c2a6 #8f7f80');
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const sx = px + 0.5 - W / 2, sy = (py + 0.5 - H / 2) * 2, x = sy + sx, y = sy - sx, [u, v] = along === 'x' ? [Math.abs(x), Math.abs(y)] : [Math.abs(y), Math.abs(x)];
    const out = Math.max(u - l, v - b), grain = BAYER[(py & 3) * 4 + (px & 3)]!;
    if (out > 8 - noise(px * 0.2, py * 0.3, 3) * 6) continue;
    const line = Math.abs(out) < 2.6 || (u < 2.2 && v < b), n = noise(px * 0.07, py * 0.15, 5) * 0.8 + noise(px * 0.2, py * 0.42, 6) * 0.3;
    image.data.set([...(line ? rope[hash(px >> 1, py >> 1, 8) > 0.25 ? 0 : 1]! : sand[Math.max(0, Math.min(3, Math.floor(n * 3.6 + grain * 0.6)))]!), 255], (py * W + px) * 4);
  }
  pen.putImageData(image, 0, 0);
  tex.context.imageSmoothingEnabled = false;
  tex.context.drawImage(small, 0, 0, W * 2, H * 2);
  tex.refresh();
  tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
}
