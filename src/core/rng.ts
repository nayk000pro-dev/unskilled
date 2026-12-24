/** Générateur à graine (mulberry32) : même graine, même suite. */
export class Rng {
  private state: number;
  constructor(seed: number) {
    this.state = seed >>> 0;
  }
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }
  /** Entier entre min et max compris. */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }
  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.next() * list.length)]!;
  }
  weighted<T extends { weight: number }>(list: readonly T[]): T {
    let roll = this.next() * list.reduce((sum, i) => sum + i.weight, 0);
    for (const item of list) if ((roll -= item.weight) < 0) return item;
    return list[list.length - 1]!;
  }
}
