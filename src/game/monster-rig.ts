import Phaser from 'phaser';
import { ATLAS, PUPPETS, type Built } from './monster-art';

type Role = 'fixe' | 'corps' | 'tete' | 'bras' | 'pied' | 'aile' | 'canon' | 'capot' | 'nez' | 'yeux' | 'sol';
interface Part { id: string; role: Role; side: number; at: readonly [number, number]; on: number; soft: number; foot: number }
interface Kind { key: string; built: Built; parts: Part[]; order: number[]; ox: number; feet: number }
type Eyes = 'yeux' | 'clos' | 'aie';

export type Feel = 'surprise' | 'rire' | 'peur' | null;
export interface MonsterActs {
  kind: string; act: string; state: string;
  /** Avancée de l'annonce, de 0 à 1. */
  k: number;
  moving: boolean; near: boolean;
  look: { x: number; y: number };
  hurt: boolean; stunned: boolean; feel: Feel; cheer: boolean; won: boolean; still: boolean; asleep: boolean; held: boolean;
  speed: number; tint: number | null; solid: boolean; clock: number; dt: number; seed: number;
}

/** Ce que veut le corps. Bras : 1 en l'air, -1 ramené. `spring` : ce qui s'ouvre, se braque ou enfle. */
interface Goal { aL: number; aR: number; head: number; hy: number; tall: number; body: number; slide: number; spring: number; leg: number }
const KEYS = ['aL', 'aR', 'head', 'hy', 'tall', 'body', 'slide', 'spring', 'leg'] as const;
const zero = (): Goal => ({ aL: 0, aR: 0, head: 0, hy: 0, tall: 0, body: 0, slide: 0, spring: 0, leg: 0 });

interface Rig {
  kind: Kind; root: Phaser.GameObjects.Container; images: Phaser.GameObjects.Image[]; now: Goal;
  since: number; wound: boolean; wag: number; wagSpeed: number; antic: number; anticT: number; wait: number;
  tint: number | null; solid: boolean; used: boolean; eyes: Eyes | null; open: boolean | null;
  /** Heure de ses gestes : elle s'arrête quand il gèle. */
  at: number;
}

const ROLES: Record<string, Role> = { corps: 'corps', torse: 'corps', tete: 'tete', nez: 'nez', canon: 'canon', couvercle: 'capot', tas: 'capot', yeux: 'yeux', clos: 'yeux', aie: 'yeux', aileG: 'aile', aileD: 'aile', luge: 'sol', anneau: 'sol', pieds: 'sol' };
const HEADLESS = 0.55;

const goal = zero();
const look: { eyes: Eyes; open: boolean; rate: number } = { eyes: 'yeux', open: false, rate: 12 };
const X = new Float64Array(24), Y = new Float64Array(24), A = new Float64Array(24), SX = new Float64Array(24), SY = new Float64Array(24);

/** Pantins des monstres. L'image d'origine garde la place, l'écrasement et la couleur ; ses morceaux la suivent. Purement visuel. */
export class MonsterRigs {
  private readonly kinds = new Map<string, Kind>();
  private readonly live = new Map<number, Rig>();
  private readonly idle = new Map<string, Rig[]>();

  constructor(private readonly scene: Phaser.Scene) {}

  static knows(key: string): boolean { return PUPPETS.has(key); }

  /** À appeler avant de placer les monstres d'une image, puis `sweep` après. */
  begin(): void { for (const r of this.live.values()) r.used = false; }
  sweep(): void { for (const [id, r] of this.live) if (!r.used) this.drop(id, r); }
  clear(): void { for (const [id, r] of this.live) this.drop(id, r); }

  private drop(id: number, r: Rig): void {
    r.root.setVisible(false);
    this.live.delete(id);
    let pool = this.idle.get(r.kind.key);
    if (!pool) this.idle.set(r.kind.key, (pool = []));
    pool.push(r);
  }

  private kindOf(key: string): Kind {
    let kind = this.kinds.get(key);
    if (kind) return kind;
    const built = PUPPETS.get(key)!, ids = built.parts.map((p) => p.id);
    let foot = 0;
    const parts = built.parts.map(({ id }): Part => {
      const [x, y, on] = built.joints[id] ?? built.joints[id === 'clos' || id === 'aie' ? 'yeux' : id === 'bouche' || id === 'nez' ? 'cri' : 'corps']!;
      const bird = id.startsWith('pied') && id !== 'pieds';
      const parent = on === '' || id === 'corps' ? -1 : ids.indexOf(on ?? 'corps');
      return { id, role: ROLES[id] ?? (id.startsWith('bras') ? 'bras' : bird ? 'pied' : 'fixe'), side: id.endsWith('G') ? -1 : 1, at: [x + built.pad, y], on: parent, soft: built.soft?.[id] ?? 0, foot: bird ? foot++ : 0 };
    });
    const order: number[] = [], put = (i: number): void => { if (order.includes(i)) return; if (parts[i]!.on >= 0) put(parts[i]!.on); order.push(i); };
    parts.forEach((_, i) => put(i));
    this.kinds.set(key, (kind = { key, built, parts, order, ox: built.w / 2, feet: foot }));
    return kind;
  }

  private rigOf(id: number, key: string): Rig {
    const had = this.live.get(id);
    if (had?.kind.key === key) return had;
    if (had) this.drop(id, had);
    const kind = this.kindOf(key);
    let r = this.idle.get(key)?.pop();
    if (!r) {
      const images = kind.built.parts.map((p, i) => this.scene.add.image(0, 0, ATLAS, p.frame).setOrigin((kind.parts[i]!.at[0] - p.x) / p.w, (kind.parts[i]!.at[1] - p.y) / p.h));
      r = { kind, root: this.scene.add.container(0, 0, images), images, now: zero(), since: 9, wound: false, wag: 0, wagSpeed: 0, antic: 0, anticT: 0, wait: 0, tint: null, solid: false, used: true, eyes: null, open: null, at: -1 };
    }
    // Un monstre qui change de tenue garde son élan.
    if (had) { Object.assign(r.now, had.now); r.since = had.since; r.wound = had.wound; } else { Object.assign(r.now, zero()); r.since = 9; r.wound = false; }
    r.at = -1; r.wag = r.wagSpeed = r.anticT = 0; r.wait = 1 + (id * 0.73) % 4;
    r.root.setVisible(true);
    this.live.set(id, r);
    return r;
  }

  /** Les gestes voulus, rangés dans `goal` et `look` pour ne rien allouer. */
  private aim(r: Rig, s: MonsterActs): void {
    const g = goal, c = s.clock + s.seed * 1.7, breath = Math.sin(c * 2.6), k = s.k, up = 1 - (1 - k) ** 2;
    for (const id of KEYS) g[id] = 0;
    look.eyes = c % 3.7 < 0.13 ? 'clos' : 'yeux'; look.open = false; look.rate = 12;
    g.aL = 0.05 + breath * 0.07; g.aR = 0.05 - breath * 0.07; g.head = Math.sin(c * 1.4) * 4; g.tall = breath * 0.025;
    if (s.asleep) { g.aL = g.aR = -0.35; g.head = 12 + breath * 2; g.hy = 3; g.tall = -0.05 + Math.sin(c * 1.8) * 0.05; look.eyes = 'clos'; look.rate = 6; return; }
    if (s.still) { g.aL = g.aR = 0; g.head = g.tall = 0; return; }
    if (s.stunned) { g.aL = 0.5 + Math.sin(c * 17) * 0.45; g.aR = 0.5 - Math.sin(c * 17) * 0.45; g.head = Math.sin(c * 11) * 20; g.tall = -0.06; g.leg = 0.5; look.eyes = 'aie'; look.open = Math.sin(c * 6) > -0.3; look.rate = 22; return; }
    if (s.hurt) { g.aL = 0.85; g.aR = 0.85; g.head = -20; g.body = -9; g.tall = -0.05; g.leg = 0.7; g.spring = 0.5; look.eyes = 'aie'; look.open = true; look.rate = 34; return; }
    if (s.state === 'windup') { this.wind(s, g, c, k, up); return; }
    if (s.state === 'active') {
      look.rate = 20; look.open = true; g.leg = 1;
      if (s.act === 'shoot') { g.spring = 1; g.aL = 0.7; g.aR = 0.7; g.head = -8 + Math.sin(c * 40) * 5; g.leg = 0; }
      else if (s.act === 'leap') { g.aL = g.aR = 1; g.head = -12; g.tall = 0.12; }
      else { g.aL = -0.75 + Math.sin(c * 30) * 0.15; g.aR = -0.75 - Math.sin(c * 30) * 0.15; g.head = 17; g.body = 9; }
      return;
    }
    if (r.since < 0.4) { this.follow(s, g); return; }
    if (s.feel === 'surprise') { g.aL = g.aR = 1; g.head = -14; g.tall = 0.14; g.leg = 0.8; look.open = true; look.eyes = 'yeux'; look.rate = 30; return; }
    if (s.feel === 'peur') { g.aL = 0.85 + Math.sin(c * 34) * 0.2; g.aR = 0.85 - Math.sin(c * 34) * 0.2; g.head = Math.sin(c * 30) * 9; g.leg = 1; look.open = true; look.eyes = 'yeux'; look.rate = 30; return; }
    if (s.feel === 'rire' || s.won) { g.aL = (s.won ? 0.75 : 0.3) + Math.sin(c * 13) * 0.25; g.aR = (s.won ? 0.75 : 0.3) - Math.sin(c * 13) * 0.25; g.head = -10 + Math.sin(c * 26) * 5; g.tall = Math.sin(c * 26) * 0.07; look.eyes = 'clos'; look.open = true; look.rate = 24; return; }
    if (s.cheer) { const beat = Math.sin(c * 13); g.aL = 0.55 + beat * 0.45; g.aR = 0.55 - beat * 0.45; g.head = beat * 12; g.leg = 0.8; look.open = beat > 0.4; look.rate = 24; return; }
    // Le tambour bat la mesure sans s'arrêter.
    if (s.act === 'cheer') { const beat = Math.sin(s.clock * 13); g.aL = beat > 0 ? 0.6 : -0.95; g.aR = beat > 0 ? -0.95 : 0.6; g.head = beat * 5; g.tall = Math.abs(beat) * 0.07 - 0.03; look.open = beat > 0.3; look.rate = 30; return; }
    if (r.anticT > 0) { this.antic(r, g, c); return; }
    if (s.moving) {
      const w = s.clock * 9 + s.seed, swing = Math.sin(w);
      g.head = swing * 6 + 3; g.body = 3; g.leg = 1; g.tall = Math.abs(Math.cos(w)) * 0.06 - 0.03;
      // De près, les bras se lèvent ; de loin, ils balancent.
      if (s.near) { g.aL = 0.62 + swing * 0.3; g.aR = 0.62 - swing * 0.3; look.open = Math.sin(c * 3.1) > 0.35; } else { g.aL = swing * 0.42; g.aR = -swing * 0.42; }
    }
    if (s.held) { g.aL = g.aR = 0.8 + Math.sin(c * 5) * 0.12; g.leg = 0; }
  }

  /** Avant le coup : chacun prend son élan. */
  private wind(s: MonsterActs, g: Goal, c: number, k: number, up: number): void {
    const shake = k > 0.6 ? Math.sin(c * 60) * 0.07 : 0;
    look.rate = 15; look.eyes = 'yeux';
    switch (s.act) {
      case 'shoot': g.spring = up; g.aL = 0.3 * up; g.aR = 0.3 * up; g.head = -15 * up + shake * 30; g.body = -10 * up; g.tall = 0.07 * up; look.open = k > 0.7; break;
      case 'charge': g.aL = -0.8 * up; g.aR = -0.8 * up; g.head = 18 * up; g.body = -10 * up; g.tall = -0.1 * up + shake * 0.3; g.leg = k; g.slide = -5 * up; break;
      case 'lob': g.aR = -0.95 * up + shake; g.aL = 0.75 * up; g.body = -12 * up; g.head = -10 * up; g.spring = up; look.open = k > 0.75; break;
      case 'heal': g.aL = 0.75 * up + Math.sin(c * 14) * 0.22; g.aR = 0.75 * up - Math.sin(c * 14) * 0.22; g.head = Math.sin(c * 7) * 9; g.spring = 0.5 * up + Math.abs(Math.sin(c * 11)) * 0.5; g.tall = 0.06 * up; look.eyes = 'clos'; look.open = Math.sin(c * 9) > 0; break;
      case 'summon': g.aL = 0.95 * up + shake; g.aR = 0.95 * up - shake; g.head = -9 * up; g.spring = 0.6 * up + shake; g.tall = 0.1 * k + shake * 0.5; look.open = true; break;
      case 'leap': g.aL = -0.7 * up; g.aR = -0.7 * up; g.head = 13 * up; g.tall = -0.2 * up; break;
      default: g.aL = up + shake; g.aR = up - shake; g.head = -16 * up; g.hy = -3 * up; g.tall = 0.14 * up; g.body = -5 * up; look.open = k > 0.55;
    }
  }

  /** Le coup vient de partir : tout le corps suit. */
  private follow(s: MonsterActs, g: Goal): void {
    look.rate = 44; look.open = true; look.eyes = 'yeux';
    switch (s.act) {
      case 'shoot': g.spring = -0.7; g.body = -17; g.head = -20; g.aL = g.aR = 0.8; g.slide = -9; g.tall = -0.06; break;
      case 'lob': g.aR = 1; g.aL = -0.6; g.body = 15; g.head = 14; g.spring = -0.4; g.slide = 5; break;
      case 'heal': case 'summon': g.aL = g.aR = 1; g.head = -14; g.tall = 0.16; g.spring = 1; break;
      case 'charge': g.aL = g.aR = 0.6; g.head = 10; g.body = 8; g.tall = -0.1; break;
      default: g.aL = g.aR = -1; g.head = 20; g.hy = 5; g.body = 9; g.tall = -0.18; g.slide = 6;
    }
  }

  /** Entre deux attaques : il brandit le poing, trépigne, regarde ailleurs ou bâille. */
  private antic(r: Rig, g: Goal, c: number): void {
    const bell = Math.sin((1 - r.anticT / 0.95) * Math.PI);
    look.rate = 18;
    if (r.antic === 0) { g.aR = 0.95 * bell + Math.sin(c * 24) * 0.2 * bell; g.head = 9 * bell; g.body = 5 * bell; look.open = Math.sin(c * 16) > 0; }
    else if (r.antic === 1) { g.aL = g.aR = 0.8 * bell; g.leg = 1; g.head = Math.sin(c * 20) * 9 * bell; g.tall = Math.sin(c * 20) * 0.07 * bell; look.open = true; }
    else if (r.antic === 2) { g.head = Math.sin(c * 5) * 18 * bell; g.aL = 0.3 * bell; }
    else { g.head = -16 * bell; g.aL = 0.6 * bell; g.tall = 0.08 * bell; look.eyes = 'clos'; look.open = bell > 0.35; }
  }

  /** `body` : l'image d'origine, déjà placée. Rend faux si cette image n'est pas articulée. */
  pose(id: number, key: string, body: Phaser.GameObjects.Image, s: MonsterActs): boolean {
    if (!PUPPETS.has(key)) return false;
    const r = this.rigOf(id, key), { kind, now: n, images } = r, { parts, order, built } = kind, dt = s.dt;
    r.used = true;
    // Gelé, il ne cligne plus des yeux et rien ne flotte.
    const fresh = r.at < 0;
    if (dt > 0 || fresh) r.at = s.clock;
    s.clock = r.at;
    if (s.state === 'windup') r.wound = true; else if (r.wound) { r.wound = false; if (s.state !== 'stagger') r.since = 0; }
    r.since += dt;
    const free = s.state === 'approach' && !s.stunned && !s.feel;
    if (r.anticT > 0) r.anticT = free ? Math.max(0, r.anticT - dt) : 0;
    else if (free && (r.wait -= dt) <= 0) { r.antic = Math.floor(Math.random() * 4); r.anticT = 0.95; r.wait = 2 + Math.random() * 4; }
    this.aim(r, s);
    const ease = 1 - Math.exp(-look.rate * dt), c = s.clock + s.seed * 1.7;
    for (const q of KEYS) n[q] += (goal[q] - n[q]) * ease;
    if (dt > 0) { const f = Math.min(dt, 0.033); r.wagSpeed += ((-Math.max(-1, Math.min(1, s.speed / 130)) - n.head * 0.035 - n.body * 0.03 - r.wag) * 150 - r.wagSpeed * 8) * f; r.wag += r.wagSpeed * f; }

    const headless = !('tete' in built.joints), lift = built.up ?? 118, fold = built.down ?? 36, oy = built.h * body.originY;
    for (const i of order) {
      const p = parts[i]!;
      let x = p.at[0], y = p.at[1], a = 0, sx = 1, sy = 1;
      switch (p.role) {
        case 'corps': if (p.id === 'corps' || p.on < 0) { a = (n.body + (headless ? n.head * HEADLESS : 0)) * (built.stiff ?? 1); x += n.slide; sx = 1 - n.tall * 0.7; sy = 1 + n.tall; } else a = n.head * 0.3; break;
        case 'tete': a = n.head; y += n.hy; break;
        case 'bras': { const v = p.side < 0 ? n.aL : n.aR; a = -p.side * (v > 0 ? lift * v : fold * v); break; }
        case 'pied': { const w = c * 12 + (p.foot * Math.PI * 2) / Math.max(2, kind.feet), live = s.moving ? 1 : Math.min(1, Math.abs(n.leg)); x += Math.cos(w) * 4.5 * live; y -= Math.max(0, Math.sin(w)) * 7 * live; a = Math.cos(w) * 9 * live; break; }
        case 'aile': a = p.side * (Math.sin(c * (s.kind === 'luciole' ? 38 : s.moving ? 13 : 5)) * (s.asleep ? 2 : 24) - 8 * Math.max(0, n.aL)); if (s.kind === 'mouette') a = -Math.abs(a) * 1.2 - 30 * Math.max(0, n.aL); break;
        case 'canon': a = -n.spring * 20; x -= n.spring < 0 ? -n.spring * 14 : 0; sx = 1 + n.spring * 0.14; sy = 1 + Math.max(0, n.spring) * 0.12; break;
        case 'capot': if (p.id === 'tas') { sy = 1 + n.spring * 0.32; sx = 1 - n.spring * 0.07; } else a = -Math.max(0, n.spring) * 42 - (s.moving ? Math.abs(Math.sin(c * 9)) * 7 : 0); break;
        case 'nez': sx = sy = s.kind === 'renard' ? 1 + Math.max(0, n.spring) * 0.5 + (n.spring > 0.4 ? Math.sin(c * 40) * 0.1 : 0) : 1; break;
        case 'yeux': if (p.id === 'yeux') { x += s.look.x * 2; y += s.look.y * 1.6; } break;
        default: if (p.id === 'cri') sy = 0.88 + Math.sin(c * 24) * 0.18; else if (p.id === 'braises') sy = 1 + Math.sin(c * 9) * 0.35; else if (p.id === 'bec') a = look.open ? -7 : 0;
      }
      if (p.soft) a += r.wag * p.soft + Math.sin(c * 3.2 + i) * p.soft * 0.22;
      if (p.on >= 0) {
        const q = p.on, o = parts[q]!.at, dx = (x - o[0]) * SX[q]!, dy = (y - o[1]) * SY[q]!, t = A[q]! * 0.017453292519943295, cos = Math.cos(t), sin = Math.sin(t);
        x = X[q]! + dx * cos - dy * sin; y = Y[q]! + dx * sin + dy * cos; a += A[q]!;
        // Un bras garde sa taille quand le corps s'écrase.
        if (p.role !== 'bras') { sx *= SX[q]!; sy *= SY[q]!; }
      }
      X[i] = x; Y[i] = y; A[i] = a; SX[i] = sx; SY[i] = sy;
      images[i]!.setPosition(x - kind.ox, y - oy).setAngle(a).setScale(sx, sy);
    }
    if ((dt > 0 || fresh) && (r.eyes !== look.eyes || r.open !== look.open)) {
      r.eyes = look.eyes; r.open = look.open;
      parts.forEach((p, i) => { if (p.role === 'yeux') images[i]!.setVisible(p.id === look.eyes); else if (p.id === 'cri') images[i]!.setVisible(look.open); else if (p.id === 'bouche') images[i]!.setVisible(!look.open); });
    }
    if (r.tint !== s.tint || r.solid !== s.solid) {
      r.tint = s.tint; r.solid = s.solid;
      for (const img of images) if (s.tint === null) img.clearTint().setTintMode(Phaser.TintModes.MULTIPLY); else img.setTint(s.tint).setTintMode(s.solid ? Phaser.TintModes.FILL : Phaser.TintModes.MULTIPLY);
    }
    r.root.setPosition(body.x, body.y).setAngle(body.angle).setScale(body.scaleX * (body.flipX ? -1 : 1), body.scaleY).setDepth(body.depth).setAlpha(body.alpha).setVisible(true);
    return true;
  }
}
