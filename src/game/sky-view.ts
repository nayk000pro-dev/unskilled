import Phaser from 'phaser';
import { TILE } from '../core/map';
import { Rng } from '../core/rng';
import type { World } from '../core/world';
import type { Zone } from '../core/zone';
import { toScreen, toWorld } from './iso';
import { blob, INK, make } from './textures';

type Img = Phaser.GameObjects.Image;
export type WeatherId = 'soleil' | 'averse' | 'soir' | 'orage' | 'nuit' | 'flocons' | 'blizzard' | 'aurore' | 'couchant' | 'ondee' | 'vent';
interface Weather { tint: number; alpha: number; /** Multiplie le vent des plantes et des particules. */ wind: number; /** Pluie, neige ou sable chassés par le vent : nombre de traits, pente et couleur. */ rain: number; slope: number; streak: number; rays: boolean; lit: boolean; storm: boolean; fog: number; aurora: boolean; dry: boolean; sea: number }

const BASE: Weather = { tint: 0xffffff, alpha: 0, wind: 1, rain: 0, slope: -0.2, streak: 0xd4e6ff, rays: false, lit: false, storm: false, fog: 0, aurora: false, dry: true, sea: 0x6f62b4 };
export const WEATHERS: Record<WeatherId, Weather> = {
  soleil: { ...BASE, tint: 0xfff0b0, alpha: 0.07, rays: true, sea: 0x7f86d8 },
  averse: { ...BASE, tint: 0x24407a, alpha: 0.2, wind: 1.6, rain: 80, dry: false, sea: 0x4c5c94 },
  soir: { ...BASE, tint: 0xa0509a, alpha: 0.18, wind: 0.7, lit: true, sea: 0xa066a8 },
  orage: { ...BASE, tint: 0x181848, alpha: 0.28, wind: 2.4, rain: 130, slope: -0.42, lit: true, storm: true, dry: false, sea: 0x3e3f78 },
  nuit: { ...BASE, tint: 0x12124c, alpha: 0.35, wind: 0.6, lit: true, sea: 0x3d3f86 },
  flocons: { ...BASE, sea: 0x7f9ad0 },
  blizzard: { ...BASE, tint: 0x5f7fb8, alpha: 0.24, wind: 3.6, rain: 170, slope: -2.6, streak: 0xffffff, fog: 0.5, sea: 0x8fa6d4 },
  aurore: { ...BASE, tint: 0x141a5c, alpha: 0.33, wind: 0.6, lit: true, aurora: true, sea: 0x3f5a94 },
  couchant: { ...BASE, tint: 0xb84a94, alpha: 0.15, wind: 0.8, rays: true, lit: true, sea: 0xb0709c },
  ondee: { ...BASE, tint: 0x1f5f80, alpha: 0.17, wind: 1.8, rain: 100, dry: false, sea: 0x4a7ea0 },
  vent: { ...BASE, tint: 0xffe2a8, alpha: 0.1, wind: 3, rain: 46, slope: 7, streak: 0xfff0cc, fog: 0.4, sea: 0x9a86a8 },
};
const SKIES: Record<string, WeatherId[]> = {
  potager: ['soleil', 'averse', 'soir', 'orage', 'nuit'],
  neiges: ['flocons', 'blizzard', 'aurore'],
  plage: ['soleil', 'couchant', 'ondee', 'vent', 'nuit'],
};
const FLASHES = 26, LAMPS = 46;

export function makeSkyTextures(scene: Phaser.Scene): void {
  make(scene, 'lueur_blanche', 128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  make(scene, 'rai', 256, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 256, 0); for (const [k, a] of [[0, 0], [0.3, 0.5], [0.5, 0.8], [0.7, 0.45], [1, 0]] as const) g.addColorStop(k, `rgba(255,240,180,${a})`);
    c.fillStyle = g; c.fillRect(0, 0, 256, 256); c.globalCompositeOperation = 'destination-in';
    const v = c.createLinearGradient(0, 0, 0, 256); v.addColorStop(0, 'rgba(0,0,0,1)'); v.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = v; c.fillRect(0, 0, 256, 256);
  });
  make(scene, 'brume', 512, 200, (c) => { for (const [x, y, r] of [[120, 110, 100], [230, 85, 110], [330, 115, 115], [420, 95, 85]] as const) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 512, 200); } });
  // Mer de nuages, loin sous l'île : à plat, sans trait, pour rester derrière.
  make(scene, 'nuage_loin', 460, 170, (c) => {
    c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); for (const [x, y, r] of [[80, 115, 45], [150, 85, 62], [240, 70, 66], [325, 92, 54], [390, 118, 40]] as const) { c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); } c.rect(80, 100, 310, 58); c.fill();
    c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(255,255,255,.95)'; c.beginPath(); for (const [x, y, r] of [[145, 72, 46], [232, 55, 52], [318, 80, 40]] as const) { c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); } c.fill();
    // Le bas s'efface : pas de bord droit.
    c.globalCompositeOperation = 'destination-in'; const g = c.createLinearGradient(0, 60, 0, 156); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 460, 170);
  });
  make(scene, 'etoile_loin', 18, 18, (c) => { c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(9, 0); c.quadraticCurveTo(9.5, 8.5, 18, 9); c.quadraticCurveTo(9.5, 9.5, 9, 18); c.quadraticCurveTo(8.5, 9.5, 0, 9); c.quadraticCurveTo(8.5, 8.5, 9, 0); c.fill(); });
  make(scene, 'rideau_aurore', 256, 256, (c) => {
    for (let x = 0; x < 256; x++) { const k = 0.35 + 0.35 * Math.sin((x / 256) * Math.PI * 6) + 0.25 * Math.sin((x / 256) * Math.PI * 14 + 1), top = 30 + 24 * Math.sin((x / 256) * Math.PI * 4); const g = c.createLinearGradient(0, top, 0, 250), e = Math.sin((x / 255) * Math.PI); g.addColorStop(0, 'rgba(170,120,255,0)'); g.addColorStop(0.35, `rgba(150,160,255,${0.35 * k * e})`); g.addColorStop(0.8, `rgba(110,255,200,${0.8 * k * e})`); g.addColorStop(1, 'rgba(110,255,200,0)'); c.fillStyle = g; c.fillRect(x, top, 1, 256 - top); }
  });
  make(scene, 'flaque_pluie', 110, 58, (c) => { c.fillStyle = 'rgba(70,96,160,.42)'; c.beginPath(); c.ellipse(50, 30, 46, 21, 0, 0, 7); c.ellipse(80, 36, 26, 14, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(220,236,255,.55)'; c.beginPath(); c.ellipse(36, 22, 15, 4, -0.15, 0, 7); c.fill(); });

  // Petites humeurs au-dessus des têtes.
  const bubble = (key: string, w: number, draw: (c: CanvasRenderingContext2D) => void) => make(scene, key, w, 44, (c) => { c.lineWidth = 3.5; c.beginPath(); c.moveTo(w / 2 - 5, 32); c.lineTo(w / 2, 41); c.lineTo(w / 2 + 6, 32); c.closePath(); c.fillStyle = '#ffffff'; c.fill(); c.stroke(); blob(c, w / 2, 19, w / 2 - 3, 15, '#ffffff'); c.fillRect(w / 2 - 4, 28, 9, 6); draw(c); });
  const word = (text: string, w: number) => (c: CanvasRenderingContext2D) => { c.fillStyle = INK; c.font = 'bold 20px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, 20); };
  bubble('humeur_surprise', 38, word('!', 38));
  bubble('humeur_rire', 56, word('hé hé', 56));
  bubble('humeur_peur', 44, (c) => { c.lineWidth = 3; c.beginPath(); c.moveTo(11, 19); for (let i = 1; i <= 5; i++) c.lineTo(11 + i * 4.4, i % 2 ? 13 : 24); c.stroke(); });
  make(scene, 'fantome', 40, 46, (c) => {
    c.lineWidth = 3; c.beginPath(); c.moveTo(6, 40); c.lineTo(6, 20); c.quadraticCurveTo(6, 4, 20, 4); c.quadraticCurveTo(34, 4, 34, 20); c.lineTo(34, 40); c.quadraticCurveTo(30, 34, 26, 40); c.quadraticCurveTo(20, 46, 16, 39); c.quadraticCurveTo(11, 34, 6, 40); c.closePath(); c.fillStyle = '#ffffff'; c.fill(); c.stroke();
    c.lineWidth = 2.5; for (const x of [14, 26]) { c.beginPath(); c.arc(x, 18, 3.4, 0.2, 2.9); c.stroke(); } blob(c, 20, 27, 2.6, 3, '#b8a8dc');
  });
}

/** Le ciel d'une zone : météo, heure, lumières et mer de nuages. Rien ici ne touche aux règles du jeu. */
export class SkyView {
  private readonly tint: Phaser.GameObjects.Rectangle;
  private readonly rainy: Phaser.GameObjects.Graphics;
  private readonly wet: Phaser.GameObjects.Graphics;
  /** Les couches de tracés, pour qui veut les redessiner. */
  readonly pens: Phaser.GameObjects.Graphics[];
  private readonly zap: Phaser.GameObjects.Graphics;
  private readonly sea: Img[] = [];
  private readonly stars: Img[] = [];
  private readonly rays: Img[] = [];
  private readonly banks: Img[] = [];
  private readonly curtains: Img[] = [];
  private readonly lamps: Img[] = [];
  private readonly flashes: { img: Img; t: number; life: number; size: number; x: number; y: number }[] = [];
  private readonly drops: { x: number; y: number; k: number }[] = [];
  private readonly rings: { x: number; y: number; t: number }[] = [];
  private readonly flies: { x: number; y: number; k: number }[] = [];
  /** Un éclair vient de tomber. */
  onStrike: () => void = () => {};
  /** Force des éclairs, selon le réglage des secousses et éclairs d'écran. */
  bright = 1;
  private strike = 6;
  private glare = 0;
  private last: WeatherId | null = null;
  private zone: Zone | null = null;
  private used = 0;
  weather: Weather = BASE;
  id: WeatherId | null = null;

  constructor(private readonly scene: Phaser.Scene, floor: number) {
    const add = (key: string, depth: number, glow = false) => { const img = scene.add.image(0, 0, key).setDepth(depth).setVisible(false); return glow ? img.setBlendMode(Phaser.BlendModes.ADD) : img; };
    this.tint = scene.add.rectangle(0, 0, 10, 10, 0, 0).setOrigin(0).setDepth(96000).setVisible(false);
    this.wet = scene.add.graphics().setDepth(floor + 0.13);
    this.rainy = scene.add.graphics().setDepth(97200);
    this.zap = scene.add.graphics().setDepth(97300);
    this.pens = [this.rainy, this.zap];
    for (let i = 0; i < 8; i++) this.sea.push(add('nuage_loin', floor - 3));
    for (let i = 0; i < 26; i++) this.stars.push(add('etoile_loin', floor - 4));
    for (let i = 0; i < 2; i++) this.curtains.push(add('rideau_aurore', 96050, true));
    for (let i = 0; i < 3; i++) this.rays.push(add('rai', 96100, true).setOrigin(0.5, 0));
    for (let i = 0; i < 4; i++) this.banks.push(add('brume', 96200));
    for (let i = 0; i < LAMPS; i++) this.lamps.push(add('lueur_blanche', 96300, true));
    for (let i = 0; i < FLASHES; i++) this.flashes.push({ img: add('lueur_blanche', 96400, true), t: 0, life: 1, size: 1, x: 0, y: 0 });
  }

  /** Tire le temps qu'il fait, jamais deux fois le même d'affilée. Un boss garde un ciel clair. */
  settle(zone: Zone | null, seed: number, place: (key: string, x: number, y: number) => Img, floor: number, forced?: WeatherId): void {
    this.zone = zone;
    for (const list of [this.sea, this.stars, this.rays, this.banks, this.curtains, this.lamps]) for (const img of list) img.setVisible(false);
    for (const f of this.flashes) { f.t = 0; f.img.setVisible(false); }
    this.tint.setVisible(false); this.rainy.clear(); this.wet.clear(); this.zap.clear();
    this.drops.length = this.rings.length = this.flies.length = 0;
    this.glare = 0; this.strike = 4 + Math.random() * 6;
    this.weather = BASE; this.id = null;
    if (!zone) return;
    const rng = new Rng((seed ^ 0x3c6ef3) >>> 0), all = SKIES[zone.id] ?? SKIES.potager!;
    const list = all.filter((id) => (zone.boss ? !WEATHERS[id].storm && !WEATHERS[id].fog && WEATHERS[id].alpha < 0.3 : id !== this.last));
    this.id = this.last = forced ?? list[Math.floor(rng.next() * list.length)]!;
    const w = (this.weather = WEATHERS[this.id]);
    this.tint.setFillStyle(w.tint, 1).setAlpha(w.alpha).setVisible(w.alpha > 0);
    for (let i = 0; i < w.rain; i++) this.drops.push({ x: Math.random() * 4000, y: Math.random() * 4000, k: 0.7 + Math.random() * 0.6 });
    if (w.lit && zone.id !== 'neiges') for (let i = 0; i < 16; i++) this.flies.push({ x: Math.random() * 4000, y: Math.random() * 4000, k: Math.random() * 50 });
    if (!w.dry) for (let ty = 0; ty < zone.map.height; ty++) for (let tx = 0; tx < zone.map.width; tx++) if (!zone.map.isSolid(tx, ty) && rng.next() < 0.035) place('flaque_pluie', (tx + 0.5) * TILE, (ty + 0.5) * TILE).setDepth(floor + 0.03).setFlipX(rng.next() < 0.5).setScale(0.7 + rng.next() * 0.5);
  }

  /** Un éclat de lumière bref : coup, explosion, coffre… Plus fort quand il fait sombre. */
  flash(x: number, y: number, size: number, color: number, life = 0.28): void {
    if (!this.zone) return;
    const f = this.flashes.find((q) => q.t <= 0);
    if (!f) return;
    f.t = f.life = life; f.size = size / 64; f.x = x; f.y = y;
    f.img.setTint(color).setVisible(true);
  }

  private lamp(x: number, y: number, size: number, color: number, alpha: number): void {
    const img = this.lamps[this.used];
    if (!img) return;
    this.used++;
    img.setPosition(x, y).setScale(size / 64, (size / 64) * 0.75).setTint(color).setAlpha(alpha).setVisible(true);
  }

  render(world: World, hx: number, hy: number, clock: number, dt: number, light: boolean, land: (x: number, y: number) => boolean): void {
    if (!this.zone) return;
    const w = this.weather, view = this.scene.cameras.main.worldView, wide = view.width + 160, high = view.height + 160;
    const wrap = (v: number, from: number, size: number) => from - 80 + ((((v - from + 80) % size) + size) % size);
    const seen = (x: number, y: number) => x > view.x - 90 && x < view.right + 90 && y > view.y - 90 && y < view.bottom + 90;
    if (w.alpha > 0) this.tint.setPosition(view.x - 20, view.y - 20).setSize(view.width + 40, view.height + 40);

    // Sous l'île, les nuages glissent moins vite que le sol : le vide devient un gouffre.
    this.sea.forEach((c, i) => {
      if (light && i > 3) { c.setVisible(false); return; }
      const far = 0.35 + (i % 3) * 0.14, sw = view.width + 1000, sh = view.height + 420, x = i * 397 + clock * (9 + (i % 3) * 7) * w.wind - view.x * far, y = i * 211 - view.y * far;
      c.setPosition(view.x - 500 + (((x % sw) + sw) % sw), view.y - 210 + (((y % sh) + sh) % sh)).setScale((0.75 + (i % 3) * 0.35) * (i % 2 ? -1 : 1), 0.7 + (i % 3) * 0.25).setTint(w.sea).setAlpha(0.28 + (i % 3) * 0.1).setVisible(true);
    });
    if (w.lit) this.stars.forEach((s, i) => s.setPosition(view.x + (((i * 263 - view.x * 0.06) % view.width) + view.width) % view.width, view.y + (((i * 151 - view.y * 0.06) % view.height) + view.height) % view.height).setScale(0.35 + (i % 4) * 0.17).setAlpha(0.35 + Math.sin(clock * 2 + i * 2.3) * 0.35).setVisible(true));
    if (w.aurora) this.curtains.forEach((c, i) => c.setPosition(view.centerX + (i ? 260 : -240) + Math.sin(clock * 0.3 + i * 2) * 90, view.y + 150 + i * 50).setScale(4.6 + Math.sin(clock * 0.45 + i) * 0.5, 1.9).setAlpha(0.28 + Math.sin(clock * 0.8 + i * 2) * 0.1).setVisible(true));
    if (w.rays) this.rays.forEach((r, i) => r.setPosition(view.x + view.width * (0.22 + i * 0.33) + Math.sin(clock * 0.21 + i * 2) * 60, view.y - 60).setAngle(24).setScale(0.8 + i * 0.25, (view.height + 260) / 256).setAlpha((this.id === 'couchant' ? 0.2 : 0.26) + Math.sin(clock * 0.6 + i * 1.9) * 0.1).setVisible(!light || i === 1));
    if (w.fog > 0) this.banks.forEach((b, i) => {
      const bw = view.width + 1300, x = i * 610 + clock * (90 + i * 26) * w.wind * 0.5 - view.x * 0.9;
      b.setPosition(view.x - 650 + (((x % bw) + bw) % bw), view.y + view.height * (0.15 + i * 0.25)).setScale(2.2, 1.3).setAlpha(w.fog * (0.65 + Math.sin(clock * 0.7 + i) * 0.35)).setTint(this.id === 'vent' ? 0xf3d9a4 : 0xffffff).setVisible(!light || i < 2);
    });
    this.renderRain(view, dt, light, wide, high, wrap);

    // Ce qui éclaire : le héros, les tirs, le portail, les coffres, et les yeux du décor.
    this.used = 0;
    if (w.lit) {
      const h = toScreen(hx, hy);
      if (!world.hero.dead) this.lamp(h.x, h.y - 16, 190, 0xffdf9c, 0.42 + Math.sin(clock * 7) * 0.03);
      const e = this.zone.exit, q = toScreen(e.x, e.y);
      if (world.exitOpen && seen(q.x, q.y)) this.lamp(q.x, q.y - 10, 200, 0x9fe8ff, 0.6);
      this.zone.chests.forEach((c, i) => { const p = toScreen(c.x, c.y); if (!world.openedChests.has(i) && seen(p.x, p.y)) this.lamp(p.x, p.y - 12, 90, 0xffd75e, 0.5 + Math.sin(clock * 3 + i) * 0.12); });
      for (const f of this.flies) {
        f.x = wrap(f.x + Math.sin(clock * 0.8 + f.k) * 40 * dt, view.x, wide); f.y = wrap(f.y + Math.cos(clock * 0.6 + f.k * 2) * 30 * dt, view.y, high);
        const a = Math.max(0, Math.sin(clock * 1.7 + f.k * 3));
        if (a > 0.05 && land(f.x, f.y + 30)) { this.lamp(f.x, f.y, 17, 0xe8ff8a, a); this.lamp(f.x, f.y, 5, 0xffffff, a); }
      }
    }
    for (const s of world.projectiles) {
      if (!s.active || (light && !w.lit)) continue;
      const p = toScreen(s.x, s.y);
      if (seen(p.x, p.y)) this.lamp(p.x, p.y - 20, s.owner === 'enemy' ? 46 : 38, s.owner === 'enemy' ? 0xff8a4a : 0xfff3c4, w.lit ? 0.7 : 0.35);
    }
    for (let i = this.used; i < this.lamps.length; i++) if (this.lamps[i]!.visible) this.lamps[i]!.setVisible(false);
    for (const f of this.flashes) {
      if (f.t <= 0) continue;
      f.t -= dt;
      if (f.t <= 0) { f.img.setVisible(false); continue; }
      const k = f.t / f.life, p = toScreen(f.x, f.y);
      f.img.setPosition(p.x, p.y - 20).setScale(f.size * (1.25 - k * 0.35), f.size * (1.25 - k * 0.35) * 0.75).setAlpha(k * (w.lit ? 0.75 : 0.42));
    }
  }

  private renderRain(view: Phaser.Geom.Rectangle, dt: number, light: boolean, wide: number, high: number, wrap: (v: number, from: number, size: number) => number): void {
    if (this.drops.length === 0) return;
    const g = this.rainy.clear(), { slope, streak, dry } = this.weather, len = 26 / Math.hypot(1, slope), speed = 1150 / Math.hypot(1, slope);
    g.lineStyle(dry ? 3.5 : 2, streak, dry ? 0.8 : 0.5);
    for (let i = 0; i < this.drops.length; i++) {
      if (light && i % 2) continue;
      const d = this.drops[i]!, v = speed * d.k, l = dry ? len * 0.9 : len;
      d.x = wrap(d.x + v * slope * dt, view.x, wide); d.y = wrap(d.y + v * dt, view.y, high);
      g.lineBetween(d.x, d.y, d.x + l * d.k * slope, d.y + l * d.k);
    }
    if (dry) return;
    if (Math.random() < dt * this.drops.length * 0.5 && this.rings.length < 40) { const x = view.x + Math.random() * view.width, y = view.y + Math.random() * view.height, p = toWorld(x, y); if (!this.zone!.map.tallAt(p.x, p.y)) this.rings.push({ x, y, t: 0.35 }); }
    this.wet.clear();
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]!;
      r.t -= dt;
      if (r.t <= 0) { this.rings.splice(i, 1); continue; }
      const k = 1 - r.t / 0.35;
      this.wet.lineStyle(2, 0xe4f0ff, 0.75 * (1 - k)).strokeEllipse(r.x, r.y, 5 + k * 17, 2.5 + k * 8);
    }
    if (!this.weather.storm) return;
    // L'éclair tombe loin, dans le vide ou sur une haie, jamais là où l'on marche. Une seule lueur, douce.
    this.strike -= dt; this.glare = Math.max(0, this.glare - dt * 2.2);
    if (this.strike <= 0) {
      this.strike = 7 + Math.random() * 9;
      for (let i = 0; i < 20; i++) {
        const x = view.x + view.width * (0.08 + Math.random() * 0.84), y = view.y + view.height * (0.12 + Math.random() * 0.45), p = toWorld(x, y);
        if (!this.zone!.map.tallAt(p.x, p.y)) continue;
        this.glare = this.bright; this.onStrike(); this.zap.clear();
        const pts = Array.from({ length: 9 }, (_, k) => ({ x: x + (k === 8 ? 0 : (Math.random() - 0.5) * 70) + (8 - k) * 9, y: view.y - 40 + ((y - view.y + 40) * k) / 8 }));
        for (const [size, color, a] of [[14, 0xb9c8ff, 0.35], [5, 0xffffff, 1]] as const) this.zap.lineStyle(size, color, a).strokePoints(pts.map((q) => new Phaser.Math.Vector2(q.x, q.y)));
        break;
      }
    }
    this.zap.setAlpha(this.glare > 0.55 * this.bright ? this.glare : 0);
    this.tint.setFillStyle(this.glare > 0.3 ? 0xaab8ff : this.weather.tint, 1).setAlpha(this.glare > 0.3 ? 0.1 + this.glare * 0.1 : this.weather.alpha * (1 - this.glare));
  }
}
