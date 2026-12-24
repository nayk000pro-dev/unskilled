import Phaser from 'phaser';
import type { Item } from '../core/items';
import { peeks, quiet, type Riddle } from '../core/secrets';
import type { World } from '../core/world';
import { ICON_SHEET } from '../dragon';
import { itemFrame } from '../ui/panels';
import { toScreen } from './iso';
import { BELLS, REGIONS } from './secret-art';

type Image = Phaser.GameObjects.Image;
type Place = (key: string, x: number, y: number) => Image;
type Write = (text: string, x: number, y: number, color: string) => Phaser.GameObjects.Text;
/** Petit effet qui s'envole : `h` hauteur de départ. */
type Puff = (key: string, x: number, y: number, h: number, tint: number, scale: number) => void;

/** Secrets : fente dans la haie, salle cachée, carillon et nains. */
export class SecretView {
  private skin = 'potager';
  private crack: Image | null = null;
  private shake = 0;
  private room: Image[] = [];
  private main: Image | null = null;
  private spots: Image[] = [];
  /** Regard fixe de chaque nain immobile. */
  private stares: number[] = [];
  /** Ce qui se cache sous les pots et les seaux. */
  private under: Image[] = [];
  private wares: { icon: Image; label: Phaser.GameObjects.Text }[] = [];
  private swing = 0;
  private write!: Write;
  private place!: Place;

  /** `floor` : sol de la salle cachée, invisible tant qu'elle est murée. */
  settle(w: World, place: Place, write: Write, wall: Image | null, floor: Image | null, ground: number): void {
    this.skin = (REGIONS as readonly string[]).includes(w.zone?.id ?? '') ? w.zone!.id : 'potager';
    this.crack = this.main = null;
    this.room = []; this.spots = []; this.under = []; this.wares = []; this.shake = this.swing = 0;
    this.write = write; this.place = place;
    const { hideout: h, riddle: r } = w;
    const prop = (key: string, x: number, y: number) => { const i = place(key, x, y); return i.setOrigin(0.5, 0.86).setDepth(i.y); };
    if (h) {
      this.crack = wall?.setTexture(`faille_${this.skin}`) ?? null;
      if (floor) this.room.push(floor);
      if (h.kind === 'tresor') { this.room.push(prop('tas_or', h.x - 62, h.y + 26), prop('tas_or', h.x + 34, h.y - 60)); this.main = prop('coffre', h.x, h.y); }
      if (h.kind === 'source') this.main = prop('source', h.x, h.y);
      if (h.kind === 'gouter') this.main = prop('table_gouter', h.x, h.y).setOrigin(0.5, 0.62);
      if (h.kind === 'magot') this.room.push(prop('tas_or', h.x - 70, h.y - 40), prop('tas_or', h.x + 60, h.y - 66), prop('tas_or', h.x - 50, h.y + 66));
      if (h.kind === 'bibliotheque') { for (const [x, y] of [[-128, -128], [-20, -150], [-150, -20]] as const) this.room.push(prop('rayons', h.x + x, h.y + y)); this.main = prop('grimoire', h.x, h.y); }
      if (h.kind === 'pinata') { this.room.push(prop('potence', h.x - 26, h.y + 26).setOrigin(0.22, 0.95)); this.main = prop('pinata', h.x, h.y).setOrigin(0.5, 0); }
      if (this.main) this.room.push(this.main);
      const glow = place('lueur', h.x, h.y).setDepth(ground + 0.2).setScale(1.7).setAlpha(0.55);
      this.room.push(glow);
      for (const i of this.room) i.setVisible(h.open);
    }
    if (r) {
      this.stares = r.spots.map((_, i) => Math.floor(r.x * 7 + i * 5) % 4);
      this.spots = r.spots.map((s, i) => prop({ carillon: `cloche_${this.skin}_${i}`, intrus: `nain_${this.skin}_0`, bonneteau: 'pot_retourne', lanternes: 'lanterne_0', paires: 'seau_retourne' }[r.kind], s.x, s.y).setOrigin(0.5, 0.94));
      if (r.kind === 'bonneteau') this.under = [prop('navet', r.x, r.y).setScale(0.72)];
      if (r.kind === 'paires') this.under = r.spots.map((s, i) => prop(`cache_${r.code![i]}`, s.x, s.y));
      if (r.kind === 'carillon') prop('pupitre', r.x, r.y);
    }
  }

  jolt(): void { this.shake = 0.3; }
  whack(): void { this.swing = 1; }
  reveal(w: World, name: (item: Item) => { text: string; color: string }): void {
    for (const i of this.room) i.setVisible(true);
    this.wares = w.hideout!.wares.map((o) => {
      const { text, color } = name(o.item), base = this.place('socle', o.x, o.y), p = toScreen(o.x, o.y);
      base.setOrigin(0.5, 0.72).setDepth(p.y);
      return { icon: this.place(ICON_SHEET, o.x, o.y).setFrame(itemFrame(o.item)).setScale(2).setDepth(p.y + 1), label: this.write(text, p.x, p.y - 82, color) };
    });
  }

  render(w: World, clock: number, dt: number, marks: Phaser.GameObjects.Graphics, puff: Puff): void {
    const { hideout: h, riddle: r, hero } = w, often = (rate: number) => dt > 0 && Math.random() < dt * rate;
    this.shake = Math.max(0, this.shake - dt);
    if (h && !h.open && this.crack) {
      const p = toScreen(h.door.x, h.door.y);
      this.crack.setPosition(p.x + Math.sin(clock * 70) * this.shake * 16, p.y);
      // Un courant d'air et un peu de lumière passent par la fente.
      if (often(1.5 + h.hits * 2)) puff(Math.random() < 0.5 ? 'eclat' : 'poussiere', h.door.x + (Math.random() - 0.5) * 30, h.door.y + (Math.random() - 0.5) * 30, 34, 0xffe9a0, 0.3);
    }
    if (h?.open && Math.hypot(h.x - hero.x, h.y - hero.y) < 700) {
      if (h.kind === 'tresor') this.main!.setTexture(h.taken ? 'coffre_ouvert' : 'coffre');
      if (h.kind === 'source') { this.main!.setTexture(h.taken ? 'source_vide' : 'source'); if (!h.taken && often(7)) puff('eclat', h.x + (Math.random() - 0.5) * 80, h.y + (Math.random() - 0.5) * 80, 20, 0x9ff0ff, 0.25); }
      if (h.kind === 'bibliotheque') { this.main!.setTexture(h.taken ? 'grimoire_lu' : 'grimoire'); if (!h.taken && often(5)) puff('eclat', h.x + (Math.random() - 0.5) * 50, h.y + (Math.random() - 0.5) * 50, 60, 0xe6b8ff, 0.3); }
      if (h.kind === 'pinata') {
        // Elle se balance un peu, et beaucoup après un coup.
        this.swing *= Math.exp(-1.6 * dt);
        const p = toScreen(h.x, h.y), left = h.t / w.data.secrets.kinds.pinata.seconds;
        this.main!.setVisible(!h.taken).setPosition(p.x + 24, p.y - 148).setAngle(Math.sin(clock * 9) * this.swing * 32 + Math.sin(clock * 1.8) * 3);
        marks.fillStyle(0x1e1432, 0.3).fillEllipse(p.x + 20, p.y, 74, 26);
        if (h.whacks > 0 && !h.taken) marks.lineStyle(8, 0xffe27a, 0.9).strokePoints(ring(h.x, h.y, 74, left), false);
      }
      this.wares.forEach(({ icon, label }, i) => {
        const o = h.wares[i]!, p = toScreen(o.x, o.y), on = o.state === 'open';
        icon.setVisible(on).setPosition(p.x, p.y - 46 + Math.sin(clock * 3 + i) * 4).setScale(1.6);
        label.setVisible(on);
        if (o.held > 0) marks.lineStyle(8, 0xffe27a, 1).strokePoints(ring(o.x, o.y, 52, o.held / w.data.events.altar.hold), false);
      });
      if (h.kind === 'gouter') {
        if (often(2)) puff('poussiere', h.x + 14, h.y - 14, 60, 0xffffff, 0.35);
        // Le temps passé à table.
        if (h.t > 0 && !h.taken) marks.lineStyle(7, 0xffe27a, 0.9).strokePoints(ring(h.x, h.y, w.data.secrets.kinds.gouter.reach, h.t / w.data.secrets.kinds.gouter.wait), false);
      }
    }
    if (!r || Math.hypot(r.x - hero.x, r.y - hero.y) > 1000) return;
    if (r.kind === 'carillon') {
      const calm = r.state !== 'won' && quiet(w, r);
      if (r.state === 'idle' && calm) marks.lineStyle(4, 0xffe27a, 0.35 + Math.sin(clock * 3) * 0.2).strokePoints(ring(r.x, r.y, 60, 1), true);
      r.spots.forEach((s, i) => {
        const g = r.glow[i]!, img = this.spots[i]!, p = toScreen(s.x, s.y);
        img.setAngle(Math.sin(clock * 26) * g * 13 + Math.sin(clock * 1.7 + i) * 1.5).setScale(1 + g * 0.22).setAlpha(r.state === 'won' || r.state !== 'play' || g > 0 ? 1 : 0.72);
        if (g > 0) marks.fillStyle(BELLS[i]!, g * 0.7).fillEllipse(p.x, p.y, 170 * (1.3 - g * 0.3), 85 * (1.3 - g * 0.3));
        else if (r.state === 'listen') marks.lineStyle(4, BELLS[i]!, 0.75).strokePoints(ring(s.x, s.y, 38, 1), true);
      });
      return;
    }
    if (r.kind === 'bonneteau') { this.pots(w, r, dt, marks); return; }
    if (r.kind === 'lanternes') {
      r.spots.forEach((s, i) => {
        const p = toScreen(s.x, s.y), on = r.lit[i] === 1;
        this.spots[i]!.setTexture(`lanterne_${on ? 1 : 0}`);
        if (on) marks.fillStyle(0xffe27a, 0.26 + Math.sin(clock * 5 + i) * 0.05).fillEllipse(p.x, p.y, 128, 62);
      });
      return;
    }
    if (r.kind === 'paires') {
      r.spots.forEach((s, i) => {
        // Un seau soulevé reste en l'air au-dessus de ce qu'il cachait.
        const p = toScreen(s.x, s.y), img = this.spots[i]!, up = r.up[i] || r.state === 'won', y = p.y - (up ? 46 : 0);
        img.setY(img.y + (y - img.y) * Math.min(1, dt * 14)).setAlpha(up ? 0.55 : 1);
        this.under[i]!.setVisible(up || img.y < p.y - 6).setPosition(p.x, p.y).setScale(r.paired[i] ? 1 + Math.sin(clock * 5 + i) * 0.06 : 1);
      });
      return;
    }
    r.spots.forEach((s, i) => {
      const img = this.spots[i]!;
      if (r.broken[i]) { if (i === r.odd) img.setVisible(false); else img.setTexture('nain_debris'); return; }
      let look = this.stares[i]!;
      if (peeks(w, r, i)) {
        // Lui seul te suit du regard, et cligne des yeux.
        const a = toScreen(s.x, s.y), b = toScreen(hero.x, hero.y), dx = b.x - a.x, dy = (b.y - a.y) * 1.4;
        look = (clock + i) % 2.6 < 0.13 ? 4 : Math.abs(dx) > Math.abs(dy) * 0.8 ? (dx < 0 ? 1 : 2) : dy < 0 ? 3 : 0;
      } else if (i === r.odd) look = 0;
      img.setTexture(`nain_${this.skin}_${look}`);
    });
  }

  /** Les pots glissent l'un devant l'autre, puis se soulèvent pour montrer. */
  private pots(w: World, r: Riddle, dt: number, marks: Phaser.GameObjects.Graphics): void {
    r.pots.forEach((slot, k) => {
      const s = r.spots[slot]!, img = this.spots[k]!;
      let { x, y } = s;
      if (r.swap && (r.swap.a === k || r.swap.b === k)) {
        const to = r.spots[r.pots[r.swap.a === k ? r.swap.b : r.swap.a]!]!, t = r.swap.t / r.swap.time, e = t * t * (3 - 2 * t), arc = Math.sin(e * Math.PI) * 46 * (r.swap.a === k ? 1 : -1);
        x += (to.x - x) * e + arc; y += (to.y - y) * e + arc;
      }
      const p = toScreen(x, y), up = (r.show > 0.25 || r.state === 'won') && r.lifted === k, lift = up ? 54 : 0;
      const h = (img.getData('h') as number | undefined) ?? 0, at = h + (lift - h) * Math.min(1, dt * 14);
      img.setData('h', at).setPosition(p.x, p.y - at).setDepth(p.y);
      if (k === r.odd) this.under[0]!.setPosition(p.x, p.y - 2).setDepth(p.y - 1).setVisible(at > 3);
      if (r.state === 'listen') marks.lineStyle(4, 0xffe27a, 0.7).strokePoints(ring(s.x, s.y, 42, 1), true);
    });
    if (r.state === 'idle' && quiet(w, r)) marks.lineStyle(4, 0xffe27a, 0.45).strokePoints(ring(r.x, r.y, 60, 1), true);
  }
}

/** Cercle au sol, entier ou en partie. */
function ring(x: number, y: number, radius: number, part: number): Phaser.Math.Vector2[] {
  return Array.from({ length: 33 }, (_, i) => { const a = -Math.PI / 2 + (i / 32) * Math.PI * 2 * part, p = toScreen(x + Math.cos(a) * radius, y + Math.sin(a) * radius); return new Phaser.Math.Vector2(p.x, p.y); });
}
/** Bornes de la salle cachée, en cases. */
export function bounds(cells: readonly { tx: number; ty: number }[]): { tx: number; ty: number; size: number } {
  const xs = cells.map((c) => c.tx), ys = cells.map((c) => c.ty), tx = Math.min(...xs), ty = Math.min(...ys);
  return { tx, ty, size: Math.max(Math.max(...xs) - tx, Math.max(...ys) - ty) + 1 };
}
