/** Zones de danger d'une image, dans le plan du jeu. Géométrie pure : elles se fondent en une seule forme, avec un seul contour et une seule trame. */
export interface Disc { x: number; y: number; k: number; r: number; inner: number; len: 0 }
export interface Lane { x: number; y: number; k: number; len: number; half: number; cos: number; sin: number }
export type Shape = Disc | Lane;

/** Écart entre deux hachures. */
export const STEP = 14;
/** Annonce presque finie : c'est elle qu'il faut fuir d'abord. */
export const URGENT = 0.7;

const isDisc = (s: Shape): s is Disc => s.len === 0;

/** Strictement dedans : deux zones identiques gardent chacune leur bord. */
export function inside(s: Shape, x: number, y: number): boolean {
  const dx = x - s.x, dy = y - s.y;
  if (isDisc(s)) { const d = dx * dx + dy * dy; return d < (s.r - 0.5) ** 2 && (s.inner === 0 || d > (s.inner + 0.5) ** 2); }
  const along = dx * s.cos + dy * s.sin, side = dy * s.cos - dx * s.sin;
  return along > 0.5 && along < s.len - 0.5 && Math.abs(side) < s.half - 0.5;
}

/** Distance du point à la zone : 0 dedans, comme dans le refuge d'un anneau, qui serre le héros de près. */
export function gap(s: Shape, x: number, y: number): number {
  const dx = x - s.x, dy = y - s.y;
  if (isDisc(s)) return Math.max(0, Math.hypot(dx, dy) - s.r);
  const along = dx * s.cos + dy * s.sin, side = Math.abs(dy * s.cos - dx * s.sin);
  return Math.hypot(Math.max(0, -along, along - s.len), Math.max(0, side - s.half));
}

/** Bords d'une zone, en points réguliers. */
export function edges(s: Shape): number[][] {
  if (!isDisc(s)) {
    const at = (a: number, b: number): [number, number] => [s.x + s.cos * a - s.sin * b, s.y + s.sin * a + s.cos * b];
    const line: number[] = [], corners: [number, number][] = [[0, -s.half], [s.len, -s.half], [s.len, s.half], [0, s.half], [0, -s.half]];
    for (let i = 0; i < 4; i++) {
      const [a, b] = corners[i]!, [c, d] = corners[i + 1]!, n = Math.max(1, Math.ceil(Math.hypot(c - a, d - b) / 16));
      for (let j = 0; j < n; j++) line.push(...at(a + ((c - a) * j) / n, b + ((d - b) * j) / n));
    }
    line.push(line[0]!, line[1]!);
    return [line];
  }
  return (s.inner > 0 ? [s.r, s.inner] : [s.r]).map((r) => {
    const n = Math.max(20, Math.min(72, Math.ceil((r * 6.28) / 12))), line: number[] = [];
    for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; line.push(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r); }
    return line;
  });
}

/** Morceaux du bord de `s` qu'aucune des zones `over` ne recouvre. */
export function outline(s: Shape, over: readonly Shape[]): number[][] {
  const near = over.filter((o) => o !== s && Math.hypot(o.x - s.x, o.y - s.y) < span(o) + span(s));
  if (near.length === 0) return edges(s);
  const hidden = (x: number, y: number) => near.some((o) => inside(o, x, y)), out: number[][] = [];
  for (const line of edges(s)) {
    let px = line[0]!, py = line[1]!, was = hidden(px, py), run: number[] = was ? [] : [px, py];
    for (let i = 2; i < line.length; i += 2) {
      const x = line[i]!, y = line[i + 1]!, now = hidden(x, y);
      if (now !== was) {
        // Le point exact où le bord passe sous une autre zone.
        let a = 0, b = 1;
        for (let q = 0; q < 4; q++) { const m = (a + b) / 2; if (hidden(px + (x - px) * m, py + (y - py) * m) === was) a = m; else b = m; }
        const m = (a + b) / 2, cx = px + (x - px) * m, cy = py + (y - py) * m;
        if (now) { run.push(cx, cy); out.push(run); run = []; } else run = [cx, cy];
      }
      if (!now) run.push(x, y);
      px = x; py = y; was = now;
    }
    if (run.length > 2) out.push(run);
  }
  return out;
}

const span = (s: Shape) => (isDisc(s) ? s.r : s.len + s.half);

/** Une seule trame pour toutes les zones : des traits réguliers, réunis là où elles se recouvrent. Donne x, y de départ, y de fin. */
export function hatch(shapes: readonly Shape[], draw: (x: number, from: number, to: number) => void): void {
  const rows = new Map<number, [number, number][]>();
  const add = (i: number, a: number, b: number): void => { if (b - a < 1) return; const row = rows.get(i); if (row) row.push([a, b]); else rows.set(i, [[a, b]]); };
  for (const s of shapes) {
    if (isDisc(s)) {
      for (let i = Math.ceil((s.x - s.r) / STEP); i * STEP < s.x + s.r; i++) {
        const dx = i * STEP - s.x, h = Math.sqrt(Math.max(0, s.r * s.r - dx * dx)), hole = s.inner > Math.abs(dx) ? Math.sqrt(s.inner * s.inner - dx * dx) : 0;
        if (hole > 0) { add(i, s.y - h, s.y - hole); add(i, s.y + hole, s.y + h); } else add(i, s.y - h, s.y + h);
      }
      continue;
    }
    const ends = [s.sin * s.half, s.cos * s.len + s.sin * s.half, s.cos * s.len - s.sin * s.half, -s.sin * s.half], low = s.x + Math.min(...ends), high = s.x + Math.max(...ends);
    for (let i = Math.ceil(low / STEP); i * STEP < high; i++) {
      const dx = i * STEP - s.x;
      let a = -Infinity, b = Infinity;
      // 0 ≤ avancée ≤ longueur, puis |écart| ≤ demi-largeur.
      for (const [slope, base, min, max] of [[s.sin, dx * s.cos, 0, s.len], [s.cos, -dx * s.sin, -s.half, s.half]] as const) {
        if (Math.abs(slope) < 1e-6) { if (base < min || base > max) a = Infinity; continue; }
        const p = (min - base) / slope, q = (max - base) / slope;
        a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q));
      }
      add(i, s.y + a, s.y + b);
    }
  }
  for (const [i, row] of rows) {
    row.sort((p, q) => p[0] - q[0]);
    let [from, to] = row[0]!;
    for (const [a, b] of row) { if (a > to) { draw(i * STEP, from, to); from = a; to = b; } else if (b > to) to = b; }
    draw(i * STEP, from, to);
  }
}
