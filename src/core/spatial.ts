export interface Positioned {
  x: number;
  y: number;
}

/** Grille spatiale reconstruite à chaque pas : évite de tester toutes les paires. */
export class SpatialHash<T extends Positioned> {
  private cells = new Map<number, T[]>();
  /** Cases remplies depuis le dernier vidage : les autres n'ont pas à être parcourues. */
  private used: T[][] = [];
  constructor(private readonly size: number) {}

  private key(cx: number, cy: number): number {
    return (cx + 4096) * 8192 + (cy + 4096);
  }

  clear(): void {
    for (const bucket of this.used) bucket.length = 0;
    this.used.length = 0;
  }

  insert(item: T): void {
    const k = this.key(Math.floor(item.x / this.size), Math.floor(item.y / this.size));
    let bucket = this.cells.get(k);
    if (!bucket) this.cells.set(k, (bucket = []));
    if (bucket.length === 0) this.used.push(bucket);
    bucket.push(item);
  }

  /** Appelle `fn` pour chaque élément des cases touchées par le disque. */
  query(x: number, y: number, radius: number, fn: (item: T) => void): void {
    const s = this.size;
    for (let cx = Math.floor((x - radius) / s); cx <= Math.floor((x + radius) / s); cx++) {
      for (let cy = Math.floor((y - radius) / s); cy <= Math.floor((y + radius) / s); cy++) {
        const bucket = this.cells.get(this.key(cx, cy));
        if (bucket) for (const item of bucket) fn(item);
      }
    }
  }
}
