import * as exact from './exact';
export const TILE = 62;

const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
const UNREACHED = 0xffff;

/** Grille de cases pleines ou libres : collisions, lignes de vue et chemins vers le héros. */
export class TileMap {
  private readonly solid: Uint8Array;
  /** Cases basses, eau (1) ou muret (2) : on n'y marche pas, mais on voit et on tire par-dessus. */
  private readonly low: Uint8Array;
  private readonly dist: Uint16Array;
  private readonly queue: Int32Array;
  private flowTarget = -1;

  constructor(readonly width: number, readonly height: number) {
    this.solid = new Uint8Array(width * height).fill(1);
    this.low = new Uint8Array(width * height);
    this.dist = new Uint16Array(width * height).fill(UNREACHED);
    this.queue = new Int32Array(width * height);
  }

  set(tx: number, ty: number, solid: boolean, low = false): void {
    this.solid[ty * this.width + tx] = solid || low ? 1 : 0;
    this.low[ty * this.width + tx] = low ? 1 : 0;
  }

  /** À appeler quand des cases changent en cours de zone : les chemins sont à refaire. */
  refresh(): void {
    this.flowTarget = -1;
  }

  isSolid(tx: number, ty: number): boolean {
    return tx < 0 || ty < 0 || tx >= this.width || ty >= this.height || this.solid[ty * this.width + tx] === 1;
  }

  isLow(tx: number, ty: number): boolean {
    return tx >= 0 && ty >= 0 && tx < this.width && ty < this.height && this.low[ty * this.width + tx] !== 0;
  }

  /** Muret : bas, et le saut le franchit. */
  setFence(tx: number, ty: number): void {
    this.set(tx, ty, false, true);
    this.low[ty * this.width + tx] = 2;
  }

  isFence(tx: number, ty: number): boolean {
    return tx >= 0 && ty >= 0 && tx < this.width && ty < this.height && this.low[ty * this.width + tx] === 2;
  }

  isWater(tx: number, ty: number): boolean {
    return this.isLow(tx, ty) && !this.isFence(tx, ty);
  }

  fenceAt(x: number, y: number): boolean {
    return this.isFence(Math.floor(x / TILE), Math.floor(y / TILE));
  }

  /** Vrai si rien ne permet de passer ici, même en sautant. */
  wallAt(x: number, y: number): boolean {
    return this.solidAt(x, y) && !this.fenceAt(x, y);
  }

  /** Vrai si seuls des murets coupent la ligne droite entre deux points. */
  hurdles(x0: number, y0: number, x1: number, y1: number): boolean {
    const n = Math.ceil((exact.hypot(x1 - x0, y1 - y0) || 1) / 16);
    let found = false;
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
      if (this.wallAt(x, y)) return false;
      found ||= this.fenceAt(x, y);
    }
    return found;
  }

  /** Vrai si une haie arrête le regard et les tirs à cet endroit. */
  tallAt(x: number, y: number): boolean {
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    return this.isSolid(tx, ty) && !this.isLow(tx, ty);
  }

  solidAt(x: number, y: number): boolean {
    return this.isSolid(Math.floor(x / TILE), Math.floor(y / TILE));
  }

  /** Repousse un disque hors des cases pleines. Renvoie vrai s'il en touchait une. */
  collide(body: { x: number; y: number }, r: number): boolean {
    let touched = false;
    const x0 = Math.floor((body.x - r) / TILE), x1 = Math.floor((body.x + r) / TILE);
    const y0 = Math.floor((body.y - r) / TILE), y1 = Math.floor((body.y + r) / TILE);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (!this.isSolid(tx, ty)) continue;
        const left = tx * TILE, top = ty * TILE;
        const dx = body.x - Math.max(left, Math.min(left + TILE, body.x));
        const dy = body.y - Math.max(top, Math.min(top + TILE, body.y));
        const d = exact.hypot(dx, dy);
        if (d >= r) continue;
        touched = true;
        if (d > 0) {
          body.x += (dx / d) * (r - d);
          body.y += (dy / d) * (r - d);
          continue;
        }
        // Centre dans le mur : sortie par le côté libre le plus proche.
        const exits = [
          { free: !this.isSolid(tx - 1, ty), depth: body.x - left, x: left - r, y: body.y },
          { free: !this.isSolid(tx + 1, ty), depth: left + TILE - body.x, x: left + TILE + r, y: body.y },
          { free: !this.isSolid(tx, ty - 1), depth: body.y - top, x: body.x, y: top - r },
          { free: !this.isSolid(tx, ty + 1), depth: top + TILE - body.y, x: body.x, y: top + TILE + r },
        ].filter((e) => e.free).sort((a, b) => a.depth - b.depth);
        if (exits[0]) { body.x = exits[0].x; body.y = exits[0].y; }
      }
    }
    return touched;
  }

  /** Sort un corps pris au milieu des cases pleines : il revient au point libre le plus proche. */
  rescue(body: { x: number; y: number }, r: number): void {
    const inset = Math.min(r, TILE / 2), tx = Math.floor(body.x / TILE), ty = Math.floor(body.y / TILE);
    let best = Infinity, x = body.x, y = body.y;
    for (let ring = 1; ring <= Math.max(this.width, this.height) && best === Infinity; ring++) {
      for (let j = -ring; j <= ring; j++) for (let i = -ring; i <= ring; i++) {
        if (this.isSolid(tx + i, ty + j)) continue;
        const px = Math.max((tx + i) * TILE + inset, Math.min((tx + i + 1) * TILE - inset, body.x)), py = Math.max((ty + j) * TILE + inset, Math.min((ty + j + 1) * TILE - inset, body.y));
        const d = exact.hypot(px - body.x, py - body.y);
        if (d < best) { best = d; x = px; y = py; }
      }
    }
    body.x = x; body.y = y;
  }

  /** Vrai si un corps de rayon `r` peut aller en ligne droite d'un point à l'autre. `over` : en l'air, les murets ne comptent pas. */
  clear(x0: number, y0: number, x1: number, y1: number, r = 0, over = false): boolean {
    const shut = (x: number, y: number) => (over ? this.wallAt(x, y) : this.solidAt(x, y));
    const d = exact.hypot(x1 - x0, y1 - y0) || 1;
    const nx = (-(y1 - y0) / d) * r, ny = ((x1 - x0) / d) * r;
    const n = Math.ceil(d / 16);
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
      if (shut(x, y) || (r > 0 && (shut(x + nx, y + ny) || shut(x - nx, y - ny)))) return false;
    }
    return true;
  }

  /** Vrai si rien n'arrête le regard ni un tir entre deux points. L'eau ne compte pas. */
  sees(x0: number, y0: number, x1: number, y1: number): boolean {
    const n = Math.ceil((exact.hypot(x1 - x0, y1 - y0) || 1) / 16);
    for (let i = 0; i <= n; i++) if (this.tallAt(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n)) return false;
    return true;
  }

  /** Distances en cases jusqu'à la cible, recalculées quand elle change de case. */
  flowTo(x: number, y: number): void {
    const target = Math.floor(y / TILE) * this.width + Math.floor(x / TILE);
    if (target === this.flowTarget) return;
    this.flowTarget = target;
    this.dist.fill(UNREACHED);
    this.dist[target] = 0;
    this.queue[0] = target;
    for (let head = 0, tail = 1; head < tail; head++) {
      const k = this.queue[head]!;
      const tx = k % this.width, ty = Math.floor(k / this.width);
      for (let i = 0; i < 4; i++) {
        const [dx, dy] = NEIGHBOURS[i]!;
        const n = k + dy * this.width + dx;
        if (this.isSolid(tx + dx, ty + dy) || this.dist[n] !== UNREACHED) continue;
        this.dist[n] = this.dist[k]! + 1;
        this.queue[tail++] = n;
      }
    }
  }

  distanceAt(x: number, y: number): number {
    return this.dist[Math.floor(y / TILE) * this.width + Math.floor(x / TILE)] ?? UNREACHED;
  }

  reachable(x: number, y: number): boolean {
    return this.distanceAt(x, y) !== UNREACHED;
  }

  /** Centre de la case voisine la plus loin de la cible, du côté opposé à `from` si plusieurs se valent. Rien au fond d'une impasse. */
  away(x: number, y: number, from: { x: number; y: number }): { x: number; y: number } | null {
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    let best = this.distanceAt(x, y) + 0.01;
    let found: { x: number; y: number } | null = null;
    for (const [dx, dy] of NEIGHBOURS) {
      if (this.isSolid(tx + dx, ty + dy) || (dx && dy && (this.isSolid(tx + dx, ty) || this.isSolid(tx, ty + dy)))) continue;
      const d = this.dist[(ty + dy) * this.width + tx + dx]!;
      if (d === UNREACHED) continue;
      const p = { x: (tx + dx + 0.5) * TILE, y: (ty + dy + 0.5) * TILE };
      const score = d + Math.min(0.9, exact.hypot(p.x - from.x, p.y - from.y) / 2000);
      if (d > this.distanceAt(x, y) && score > best) { best = score; found = p; }
    }
    return found;
  }

  /** Centre de la prochaine case sur le chemin de la cible. */
  next(x: number, y: number): { x: number; y: number } | null {
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    let best = this.distanceAt(x, y);
    let found: { x: number; y: number } | null = null;
    for (const [dx, dy] of NEIGHBOURS) {
      if (this.isSolid(tx + dx, ty + dy)) continue;
      // Pas de passage en diagonale contre un angle.
      if (dx && dy && (this.isSolid(tx + dx, ty) || this.isSolid(tx, ty + dy))) continue;
      const d = this.dist[(ty + dy) * this.width + tx + dx]!;
      if (d < best) { best = d; found = { x: (tx + dx + 0.5) * TILE, y: (ty + dy + 0.5) * TILE }; }
    }
    return found;
  }
}
