import type Phaser from 'phaser';
import { TILE } from '../core/map';
import { Rng } from '../core/rng';
import type { World } from '../core/world';
import type { Zone } from '../core/zone';
import { toScreen, toWorld } from './iso';
import { PLANTS } from './nature-art';

type Img = Phaser.GameObjects.Image;
type P = { x: number; y: number };
interface Plant { img: Img; x: number; y: number; flex: number; bend: number; speed: number; soft: boolean; cut: boolean }
/** Bête au sol ou oiseau sur une haie. `t` : 0 au repos, positif quand elle file, négatif quand elle attend de revenir. */
interface Critter { img: Img; bird: boolean; x: number; y: number; vx: number; vy: number; t: number; hop: number; turn: number }
interface Mote { img: Img; x: number; y: number; seed: number; kind: 'pollen' | 'brin' | 'papillon' | 'neige' | 'sable' }
interface Bit { img: Img; t: number; life: number; x: number; y: number; vx: number; vy: number; spin: number; size: number }

const FLYING = new Set(['luciole', 'mouette', 'meduse']);
const REACH = 46;

/** Tous les points d'intérêt d'une zone : rien n'y pousse, pour ne rien cacher. */
function landmarks(node: unknown, depth = 0, out: P[] = []): P[] {
  if (typeof node !== 'object' || node === null || depth > 5) return out;
  const o = node as Record<string, unknown>;
  if (typeof o.x === 'number' && typeof o.y === 'number') out.push({ x: o.x, y: o.y });
  if (typeof o.tx === 'number' && typeof o.ty === 'number') out.push({ x: (o.tx + 0.5) * TILE, y: (o.ty + 0.5) * TILE });
  for (const [key, value] of Object.entries(o)) if (key !== 'map' && key !== 'rooms' && key !== 'spawns') landmarks(value, depth + 1, out);
  return out;
}

/** La vie du décor : plantes, bêtes, vent, eau et traces. Rien ici ne touche aux règles du jeu. */
export class NatureView {
  private readonly plants: Plant[] = [];
  private readonly critters: Critter[] = [];
  private readonly water: { x: number; y: number; k: number }[] = [];
  private readonly rustles: { img: Img; t: number }[] = [];
  private readonly motes: Mote[] = [];
  private readonly clouds: Img[] = [];
  private readonly bits: Bit[] = [];
  private readonly prints: { img: Img; t: number }[] = [];
  private readonly splashes: { x: number; y: number; t: number }[] = [];
  private readonly pond: Phaser.GameObjects.Graphics;
  private walls: readonly Img[] = [];
  private spots: P[] = [];
  private perches: P[] = [];
  private region: string | null = null;
  /** Là où l'air se voit : pas dans le vide autour de la zone. */
  land: ((x: number, y: number) => boolean) | null = null;
  /** Décor allégé tant que la machine peine : le combat passe avant. `strain` monte ou descend avec la cadence. */
  light = false;
  /** Le temps qu'il fait : force du vent, et rien ne vole sous la pluie. */
  wind = 1;
  dry = true;
  private strain = 0;
  private print = 0;
  private fish = 4;
  private jump: { img: Img; x: number; y: number; t: number } | null = null;

  constructor(private readonly scene: Phaser.Scene, private readonly floor: number) {
    this.pond = scene.add.graphics().setDepth(floor + 0.12);
    for (let i = 0; i < 70; i++) this.bits.push({ img: scene.add.image(0, 0, 'brin_potager').setDepth(98000).setVisible(false), t: 0, life: 1, x: 0, y: 0, vx: 0, vy: 0, spin: 0, size: 1 });
    for (let i = 0; i < 110; i++) this.prints.push({ img: scene.add.image(0, 0, 'pas').setDepth(floor + 0.15).setVisible(false), t: 0 });
    for (let i = 0; i < 2; i++) this.clouds.push(scene.add.image(0, 0, 'ombre_nuage').setDepth(floor + 0.05).setVisible(false));
    this.jump = { img: scene.add.image(0, 0, 'poisson_saut').setVisible(false), x: 0, y: 0, t: 0 };
  }

  /** Nouvelle zone. `place` crée une image que la scène détruira elle-même. */
  settle(zone: Zone | null, seed: number, walls: readonly Img[], place: (key: string, x: number, y: number) => Img): void {
    this.plants.length = this.critters.length = this.water.length = this.rustles.length = this.splashes.length = 0;
    this.spots = []; this.perches = []; this.walls = walls;
    for (const m of this.motes) m.img.destroy();
    this.motes.length = 0;
    for (const b of this.bits) { b.t = 0; b.img.setVisible(false); }
    for (const p of this.prints) { p.t = 0; p.img.setVisible(false); }
    for (const c of this.clouds) c.setVisible(false);
    this.pond.clear(); this.jump!.t = 0; this.jump!.img.setVisible(false);
    this.region = zone ? (zone.id in PLANTS ? zone.id : 'potager') : null;
    if (!zone || !this.region) return;
    // Un hasard à part : la zone elle-même ne change pas.
    const rng = new Rng((seed ^ 0x51f15e) >>> 0), map = zone.map, keep = landmarks(zone);
    const list = PLANTS[this.region]!, tall = list.filter((p) => p.tall), low = list.filter((p) => !p.tall);
    const high = (i: number, j: number) => map.isSolid(i, j) && !map.isLow(i, j);
    for (let ty = 0; ty < map.height; ty++) for (let tx = 0; tx < map.width; tx++) {
      const cx = (tx + 0.5) * TILE, cy = (ty + 0.5) * TILE;
      if (map.isFence(tx, ty)) continue;
      if (map.isWater(tx, ty)) { this.water.push({ x: cx, y: cy, k: rng.next() * 6 }); continue; }
      if (map.isSolid(tx, ty)) { if (!map.isSolid(tx + 1, ty) || !map.isSolid(tx, ty + 1)) this.perches.push({ x: cx, y: cy }); continue; }
      const back = high(tx - 1, ty), side = high(tx, ty - 1), front = high(tx + 1, ty) || high(tx, ty + 1);
      if (!back && !side && !front) this.spots.push({ x: cx, y: cy });
      if (keep.some((p) => Math.abs(p.x - cx) < 80 && Math.abs(p.y - cy) < 80)) continue;
      const roll = rng.next(), edge = back || side;
      if (edge ? roll > 0.42 : roll > 0.065) continue;
      const n = edge ? 1 + (rng.next() < 0.35 ? 1 : 0) : 1 + Math.floor(rng.next() * 3);
      for (let i = 0; i < n; i++) {
        const def = (edge && i === 0 ? tall : low)[Math.floor(rng.next() * (edge && i === 0 ? tall : low).length)]!;
        const along = (rng.next() - 0.5) * TILE * 0.7, near = -TILE * (0.36 - i * 0.12);
        const x = edge ? cx + (back ? near : along) : cx + (rng.next() - 0.5) * TILE * 0.8, y = edge ? cy + (back ? along : near) : cy + (rng.next() - 0.5) * TILE * 0.8;
        const img = place(def.key, x, y), size = 0.8 + rng.next() * 0.35;
        img.setOrigin(0.5, 0.95).setDepth(img.y).setScale(size).setFlipX(def.key !== 'pl_fanion' && rng.next() < 0.5).setVisible(false);
        this.plants.push({ img, x, y, flex: def.flex, bend: 0, speed: 0, soft: def.flex > 0.75 && def.key !== 'pl_palme', cut: false });
      }
    }
    const inside = new Uint8Array(map.width * map.height);
    for (let ty = 0; ty < map.height; ty++) for (let tx = 0; tx < map.width; tx++) if (!map.isSolid(tx, ty)) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (tx + i >= 0 && ty + j >= 0 && tx + i < map.width && ty + j < map.height) inside[(ty + j) * map.width + tx + i] = 1;
    this.land = (x, y) => { const p = toWorld(x, y), i = Math.floor(p.x / TILE), j = Math.floor(p.y / TILE); return i >= 0 && j >= 0 && i < map.width && j < map.height && inside[j * map.width + i] === 1; };
    const rooms = zone.rooms.length;
    if (!zone.boss) for (let i = 0; i < Math.min(9, 2 + rooms); i++) this.addCritter(place, false);
    for (let i = 0; i < Math.min(14, 3 + rooms); i++) this.addCritter(place, true);
    const add = (kind: Mote['kind'], key: string, count: number, size: number, alpha: number) => {
      for (let i = 0; i < count; i++) this.motes.push({ img: this.scene.add.image(0, 0, key).setDepth(kind === 'sable' ? this.floor + 0.4 : 97000).setScale(size * (0.7 + Math.random() * 0.6)).setAlpha(alpha), x: Math.random() * 4000, y: Math.random() * 4000, seed: Math.random() * 100, kind });
    };
    if (this.region === 'neiges') add('neige', 'brin_neiges', 46, 0.5, 0.75);
    else if (this.region === 'plage') { add('sable', 'pollen', 26, 0.8, 0.7); add('pollen', 'pollen', 10, 0.8, 0.6); }
    else { add('pollen', 'pollen', 22, 0.9, 0.75); add('brin', 'brin_potager', 9, 0.75, 0.9); add('papillon', 'papillon', 4, 0.85, 1); }
  }

  private addCritter(place: (key: string, x: number, y: number) => Img, bird: boolean): void {
    const at = this.pick(bird);
    if (!at) return;
    const img = place(bird ? `oiseau_${this.region}` : `bete_${this.region}`, at.x, at.y);
    this.critters.push({ img: img.setOrigin(0.5, 0.95), bird, x: at.x, y: at.y, vx: 0, vy: 0, t: 0, hop: Math.random() * 9, turn: 0 });
  }

  private pick(bird: boolean): P | null {
    const list = bird ? this.perches : this.spots;
    return list[Math.floor(Math.random() * list.length)] ?? null;
  }

  /** Un coup, un choc ou une explosion : tout frémit autour, et l'herbe se coupe. */
  shake(x: number, y: number, r: number, cut: boolean): void {
    if (!this.region) return;
    const from = toScreen(x, y);
    let leaves = 14;
    for (const p of this.plants) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d > r + 14) continue;
      p.speed += (p.img.x >= from.x ? 1 : -1) * 420 * (1 - d / (r + 40)) * p.flex;
      if (cut && p.soft && !p.cut) {
        p.cut = true;
        p.img.setCrop(0, p.img.frame.height * 0.66, p.img.frame.width, p.img.frame.height * 0.34);
        for (let i = 0; i < 4 && leaves > 0; i++, leaves--) this.bit(p.img.x, p.img.y - 14, 170);
      } else if (leaves > 0) { leaves--; this.bit(p.img.x, p.img.y - 30, 90); }
    }
    for (const c of this.critters) if (c.t === 0 && Math.hypot(c.x - x, c.y - y) < r + 170) this.flee(c, x, y);
    for (const w of this.walls) {
      if (Math.abs(w.x - from.x) > r * 1.3 || Math.abs(w.y - from.y) > r * 0.75) continue;
      if (this.rustles.length > 24 || this.rustles.some((q) => q.img === w)) continue;
      this.rustles.push({ img: w, t: 0.4 });
      if (leaves-- > 0) this.bit(w.x + (Math.random() - 0.5) * 50, w.y - 40, 70);
    }
  }

  private bit(x: number, y: number, force: number): void {
    const b = this.bits.find((q) => q.t <= 0);
    if (!b) return;
    b.life = b.t = 0.7 + Math.random() * 0.5;
    b.x = x; b.y = y; b.vx = (Math.random() - 0.5) * force * 1.6; b.vy = -force * (0.4 + Math.random() * 0.8); b.spin = (Math.random() - 0.5) * 700; b.size = 0.6 + Math.random() * 0.5;
    b.img.setTexture(`brin_${this.region}`).setVisible(true);
  }

  /** Trace de pas, sur la neige et le sable. */
  step(x: number, y: number, side: number, size: number): void {
    if (this.region !== 'neiges' && this.region !== 'plage') return;
    const p = this.prints[this.print = (this.print + 1) % this.prints.length]!, q = toScreen(x, y);
    p.t = 4;
    p.img.setPosition(q.x + side * 6 * size, q.y + side * 2).setScale(size).setTint(this.region === 'neiges' ? 0x7f9cc4 : 0xa07850).setVisible(true);
  }

  private flee(c: Critter, x: number, y: number): void {
    const a = Math.atan2(c.y - y, c.x - x) + (Math.random() - 0.5) * 0.7, v = c.bird ? 330 : 300;
    c.vx = Math.cos(a) * v; c.vy = Math.sin(a) * v; c.t = 0.001;
  }

  render(world: World, hx: number, hy: number, clock: number, dt: number): void {
    if (!this.region) return;
    const view = this.scene.cameras.main.worldView, hero = toScreen(hx, hy);
    const seen = (x: number, y: number, m: number) => x > view.x - m && x < view.right + m && y > view.y - m && y < view.bottom + m;
    const bodies: { x: number; y: number; r: number; sx: number }[] = [{ x: hx, y: hy, r: REACH, sx: hero.x }];
    for (const e of world.enemies) {
      if (!e.alive || e.state === 'sleep' || e.hidden) continue;
      const p = toScreen(e.x, e.y);
      if (!seen(p.x, p.y, 60)) continue;
      bodies.push({ x: e.x, y: e.y, r: REACH + e.def.radius * 0.5, sx: p.x });
      // Chacun laisse ses pas, au rythme de sa marche.
      if (dt > 0 && !FLYING.has(e.kind) && !e.boss?.buried && Math.hypot(e.x - e.px, e.y - e.py) > 0.4) {
        const now = Math.sin(clock * 9 + e.id), was = Math.sin((clock - dt) * 9 + e.id);
        if (now > 0 !== was > 0) this.step(e.x, e.y, now > 0 ? 1 : -1, Math.min(2, e.def.radius / 20));
      }
    }
    this.renderPlants(bodies, clock, dt, seen);
    this.renderCritters(bodies, clock, dt);
    this.renderWater(clock, dt, seen);
    this.renderAir(view, clock, dt);
    for (let i = this.rustles.length - 1; i >= 0; i--) {
      const r = this.rustles[i]!;
      r.t -= dt;
      if (r.t <= 0) { r.img.setAngle(0); this.rustles.splice(i, 1); } else r.img.setAngle(Math.sin(r.t * 48) * r.t * 5);
    }
    if (dt <= 0) return;
    for (const b of this.bits) {
      if (b.t <= 0) continue;
      b.t -= dt;
      if (b.t <= 0) { b.img.setVisible(false); continue; }
      b.vy = Math.min(70, b.vy + 420 * dt); b.vx *= Math.exp(-2.2 * dt);
      b.x += (b.vx + Math.sin(clock * 7 + b.spin) * 26) * dt; b.y += b.vy * dt;
      b.img.setPosition(b.x, b.y).setAngle(b.spin * b.t).setScale(b.size).setAlpha(Math.min(1, b.t * 3));
    }
    for (const p of this.prints) {
      if (p.t <= 0) continue;
      p.t -= dt;
      if (p.t <= 0) p.img.setVisible(false); else p.img.setAlpha(Math.min(0.5, p.t * 0.25));
    }
  }

  private renderPlants(bodies: readonly { x: number; y: number; r: number; sx: number }[], clock: number, dt: number, seen: (x: number, y: number, m: number) => boolean): void {
    const k = Math.min(dt, 0.033);
    for (const p of this.plants) {
      const on = seen(p.img.x, p.img.y, 110);
      if (p.img.visible !== on) p.img.setVisible(on);
      if (!on) continue;
      // Des rafales traversent l'écran de gauche à droite.
      const gust = Math.max(0, Math.sin(clock * 0.7 - p.img.x * 0.0022)) ** 3;
      let goal = (Math.sin(clock * 1.9 + p.img.x * 0.012 + p.img.y * 0.02) * 3.5 + gust * 9) * p.flex * Math.min(2.2, 0.4 + this.wind * 0.6);
      for (const b of bodies) {
        const dx = p.x - b.x, dy = p.y - b.y;
        if (Math.abs(dx) > b.r || Math.abs(dy) > b.r) continue;
        const d = Math.hypot(dx, dy);
        if (d < b.r) goal += (p.img.x >= b.sx ? 1 : -1) * 34 * (1 - d / b.r) * Math.min(1, p.flex);
      }
      p.speed += (goal - p.bend) * 130 * k; p.speed *= Math.exp(-7 * k);
      p.bend = Math.max(-55, Math.min(55, p.bend + p.speed * k));
      p.img.setAngle(p.bend);
    }
  }

  private renderCritters(bodies: readonly { x: number; y: number }[], clock: number, dt: number): void {
    for (const c of this.critters) {
      if (c.t < 0) {
        // Parti : il reviendra ailleurs, hors de vue.
        c.t += dt;
        if (c.t < 0) continue;
        c.t = 0;
        const at = this.pick(c.bird), q = at && toScreen(at.x, at.y), v = this.scene.cameras.main.worldView;
        if (!at || !q || (q.x > v.x - 60 && q.x < v.right + 60 && q.y > v.y - 60 && q.y < v.bottom + 60)) { c.t = -1; continue; }
        c.x = at.x; c.y = at.y;
        c.img.setVisible(true).setAlpha(1).setScale(1).setAngle(0);
        if (c.bird) c.img.setTexture(`oiseau_${this.region}`);
      }
      const p = toScreen(c.x, c.y);
      if (c.t > 0) {
        c.t += dt; c.x += c.vx * dt; c.y += c.vy * dt;
        const left = c.vx - c.vy < 0, end = c.bird ? 2 : 1.3;
        if (c.bird) c.img.setTexture(`oiseau_${this.region}_vol`).setPosition(p.x, p.y - 42 - c.t * 230).setDepth(98500).setScale(1, 0.75 + Math.abs(Math.sin(clock * 22)) * 0.45);
        else c.img.setPosition(p.x, p.y - Math.abs(Math.sin(c.t * 13)) * 17).setDepth(p.y).setAngle(Math.sin(c.t * 13) * 10);
        c.img.setFlipX(left).setAlpha(Math.min(1, (end - c.t) * 2.5));
        if (c.t > end) { c.t = -8 - Math.random() * 14; c.img.setVisible(false); }
        continue;
      }
      for (const b of bodies) if (Math.hypot(b.x - c.x, b.y - c.y) < (c.bird ? 165 : 135)) { this.flee(c, b.x, b.y); break; }
      // Au repos : petits sauts, coups de tête, demi-tours.
      c.hop -= dt;
      if (c.hop < -0.3) { c.hop = 0.8 + Math.random() * 3; if (Math.random() < 0.4) c.turn = 1 - c.turn; }
      const jump = c.hop < 0 ? Math.sin((-c.hop / 0.3) * Math.PI) : 0;
      c.img.setPosition(p.x, p.y - (c.bird ? 42 : 0) - jump * 8).setDepth(p.y + (c.bird ? 34 : 0)).setFlipX(c.turn === 1).setScale(1, 1 + Math.sin(clock * 5 + c.x) * 0.03);
    }
  }

  private renderWater(clock: number, dt: number, seen: (x: number, y: number, m: number) => boolean): void {
    this.pond.clear();
    if (this.water.length === 0) return;
    const near: P[] = [];
    for (const w of this.water) {
      const p = toScreen(w.x, w.y);
      if (!seen(p.x, p.y, 60)) continue;
      near.push(w);
      const k = (clock * 0.32 + w.k) % 1, x = p.x + Math.sin(w.k * 9) * 20, y = p.y + Math.cos(w.k * 7) * 8;
      this.pond.lineStyle(2.5, 0xffffff, 0.42 * (1 - k)).strokeEllipse(x, y, 8 + k * 38, 4 + k * 19);
      // Un reflet qui glisse.
      const s = Math.sin(clock * 1.3 + w.k * 5);
      this.pond.fillStyle(0xffffff, 0.25 + 0.25 * s).fillEllipse(p.x - 20 + s * 9, p.y + 9, 15, 3);
    }
    const j = this.jump!;
    this.fish -= dt;
    if (this.fish <= 0 && near.length > 0) {
      const at = near[Math.floor(Math.random() * near.length)]!;
      this.fish = 4 + Math.random() * 7; j.x = at.x; j.y = at.y; j.t = 0.75;
      j.img.setVisible(true).setFlipX(Math.random() < 0.5);
      this.splashes.push({ x: at.x, y: at.y, t: 0.7 });
    }
    if (j.t > 0) {
      j.t -= dt;
      const k = 1 - j.t / 0.75, p = toScreen(j.x, j.y), way = j.img.flipX ? -1 : 1;
      j.img.setPosition(p.x + way * (k - 0.5) * 34, p.y - Math.sin(k * Math.PI) * 40).setAngle(way * (-50 + k * 110)).setDepth(p.y + 40);
      if (j.t <= 0) { j.img.setVisible(false); this.splashes.push({ x: j.x, y: j.y, t: 0.7 }); }
    }
    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const s = this.splashes[i]!, p = toScreen(s.x, s.y);
      s.t -= dt;
      if (s.t <= 0) { this.splashes.splice(i, 1); continue; }
      const k = 1 - s.t / 0.7;
      this.pond.lineStyle(3, 0xffffff, 1 - k).strokeEllipse(p.x, p.y, 12 + k * 44, 6 + k * 22);
    }
  }

  private renderAir(view: Phaser.Geom.Rectangle, clock: number, dt: number): void {
    const fps = this.scene.game.loop.actualFps;
    this.strain = Math.max(-6, Math.min(2, this.strain + (fps < 42 ? dt : fps > 54 ? -dt : 0)));
    if (this.strain >= 2) this.light = true; else if (this.strain <= -6) this.light = false;
    const wide = view.width + 120, high = view.height + 120;
    const wrap = (v: number, from: number, size: number) => from - 60 + ((((v - from + 60) % size) + size) % size);
    const wind = 22 + Math.max(0, Math.sin(clock * 0.7)) ** 3 * 120 + (this.wind - 1) * 95;
    for (const [i, m] of this.motes.entries()) {
      if (this.light && i % 2 === 1) { m.img.setVisible(false); continue; }
      if (!this.dry && m.kind !== 'neige') { m.img.setVisible(false); continue; }
      const s = clock + m.seed;
      if (m.kind === 'neige') { m.x += (wind * 0.8 + Math.sin(s * 1.4) * 22) * dt; m.y += (62 + (m.seed % 9) * 7) * dt; }
      else if (m.kind === 'sable') { m.x += (wind * 2.6 + 26) * dt; m.y += Math.sin(s * 2) * 9 * dt; m.img.setAlpha(Math.min(0.75, wind / 150)).setScale(1 + wind / 45, 0.35); }
      else if (m.kind === 'brin') { m.x += (wind + 18) * dt; m.y += (26 + Math.sin(s * 2.2) * 34) * dt; m.img.setAngle(Math.sin(s * 2.2) * 70 + m.seed * 9); }
      else if (m.kind === 'papillon') { m.x += Math.sin(s * 0.5) * 70 * dt; m.y += Math.sin(s * 0.83 + m.seed) * 48 * dt; m.img.setScale(0.25 + Math.abs(Math.sin(s * 11)) * 0.65, 0.85).setAngle(Math.sin(s * 0.5) * 18); }
      else { m.x += (wind * 0.35 + Math.sin(s * 0.9) * 14) * dt; m.y += Math.sin(s * 0.7 + m.seed) * 16 * dt; m.img.setAlpha(0.4 + Math.sin(s * 1.7) * 0.35); }
      // Hors champ d'un côté, il revient de l'autre : le décor paraît habité partout.
      m.x = wrap(m.x, view.x, wide); m.y = wrap(m.y, view.y, high);
      m.img.setVisible(this.land!(m.x, m.y + 30)).setPosition(m.x, m.y + (m.kind === 'papillon' ? Math.sin(s * 5) * 6 : 0));
    }
    // Ombres de nuages : très larges, très douces, et sous tout le reste.
    this.clouds.forEach((c, i) => {
      const w = view.width + 1900, h = view.height + 900, x = clock * 26 + i * w * 0.5, y = i * h * 0.45 + clock * 5;
      c.setPosition(view.x - 950 + ((((x - view.x) % w) + w) % w), view.y - 450 + ((((y - view.y) % h) + h) % h)).setScale(2.6 - i * 0.6, 2.3 - i * 0.5).setAlpha(this.region === 'neiges' ? 0.24 : 0.36).setVisible(!this.light);
    });
  }
}

/** Écharpe du héros : quelques points reliés, tirés par le vent et la course. */
export class Scarf {
  private readonly nodes: P[] = [];
  private readonly g: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) { this.g = scene.add.graphics(); }

  render(x: number, y: number, facing: number, depth: number, color: number, clock: number, dt: number, shown: boolean): void {
    const g = this.g.clear(), n = 6, gap = 6.5;
    if (!shown) { this.nodes.length = 0; return; }
    if (this.nodes.length === 0 || Math.hypot(this.nodes[0]!.x - x, this.nodes[0]!.y - y) > 160) { this.nodes.length = 0; for (let i = 0; i < n; i++) this.nodes.push({ x: x - facing * i * gap, y: y + i * 2 }); }
    this.nodes[0]!.x = x; this.nodes[0]!.y = y;
    for (let i = 1; i < n; i++) {
      const p = this.nodes[i]!, q = this.nodes[i - 1]!;
      p.x += (-facing * 46 + Math.sin(clock * 6 - i) * 24) * dt; p.y += (58 + Math.sin(clock * 8 - i * 1.1) * 60) * dt;
      const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy) || 1;
      if (d > gap) { p.x = q.x + (dx / d) * gap; p.y = q.y + (dy / d) * gap; }
      else if (dt > 0 && d < gap * 0.6) p.x -= facing * 20 * dt;
    }
    g.setDepth(depth);
    for (const [extra, tint] of [[5, 0x2b1d3a], [0, color]] as const) for (let i = 1; i < n; i++) {
      const a = this.nodes[i - 1]!, b = this.nodes[i]!, w = 5.5 + i * 0.7 + extra;
      g.lineStyle(w, tint, 1).lineBetween(a.x, a.y, b.x, b.y).fillStyle(tint, 1).fillCircle(b.x, b.y, w / 2);
    }
  }
}
