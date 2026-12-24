import type { Character, HeroStats } from '../core/items';
import type { PassiveNode } from '../core/passives';
import { fill, T } from '../i18n';
import { modText, statChanges, statValue } from '../i18n/items';
import { DATA } from '../data';
import { STATS } from '../data/schemas';
import ICONES from '../dragon/images/icones.png';
import { ICON, iconIndex, iconSpot } from './icons';
import { uiScale } from './panels';

const SIZES = { start: 28, small: 17, notable: 27, keystone: 33 };
/** Ni rouge-orangé (danger), ni rose framboise (vie). */
const SECTORS: Record<string, string> = { vigueur: '#8fd16a', force: '#f2c14e', fureur: '#e8a0d8', vitesse: '#7fd8e8', rempart: '#b4bfd6', esprit: '#8fa4ff' };

const icons = new Image(), faded = document.createElement('canvas');
icons.src = ICONES;
/** Les icônes des nœuds hors de portée, en gris. */
function gray(): HTMLCanvasElement {
  if (faded.width !== icons.naturalWidth && icons.naturalWidth) {
    faded.width = icons.naturalWidth; faded.height = icons.naturalHeight;
    const c = faded.getContext('2d')!;
    c.filter = 'grayscale(.45) brightness(.88)';
    c.drawImage(icons, 0, 0);
  }
  return faded;
}
/** Icône centrée sur un nœud. */
function glyph(g: CanvasRenderingContext2D, name: string, x: number, y: number, size: number, lit: boolean): void {
  const i = iconIndex(name), from = lit ? icons : gray();
  if (i < 0 || !icons.naturalWidth || !from.width) return;
  const at = iconSpot(i);
  // De près, des pixels nets ; de loin, une image réduite qui reste lisible.
  g.imageSmoothingEnabled = size * g.getTransform().a < ICON;
  g.drawImage(from, at.x, at.y, ICON, ICON, x - size / 2, y - size / 2, size, size);
}

/** Arbre passif : une grande carte qu'on fait glisser et qu'on agrandit. */
export class PassivesPanel {
  readonly root = document.createElement('div');
  private readonly canvas = document.createElement('canvas');
  private readonly side = document.createElement('aside');
  /** Nœuds que prendrait un clic sur le nœud survolé. */
  private path: string[] = [];
  private readonly tooltip = document.createElement('div');
  private character: Character | null = null;
  private hover: PassiveNode | null = null;
  private x = 0;
  private y = 0;
  private zoom = 0;
  private drag: { x: number; y: number; moved: boolean } | null = null;

  constructor(parent: HTMLElement) {
    this.root.className = 'panel tree';
    this.root.hidden = this.tooltip.hidden = true;
    this.tooltip.className = 'tooltip';
    const title = document.createElement('h3');
    title.textContent = T.passives.title;
    const body = document.createElement('div');
    body.className = 'tree-body';
    body.append(this.canvas, this.side);
    this.root.append(title, body);
    parent.append(this.root, this.tooltip);
    const c = this.canvas;
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('mousedown', (e) => { if (e.button === 0) this.drag = { x: e.clientX, y: e.clientY, moved: false }; });
    window.addEventListener('mousemove', (e) => {
      if (this.root.hidden) return;
      const d = this.drag;
      if (d && (d.moved || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5)) {
        this.x -= (e.clientX - d.x) / this.scale; this.y -= (e.clientY - d.y) / this.scale;
        this.drag = { x: e.clientX, y: e.clientY, moved: true };
        this.clamp();
        this.tooltip.hidden = true;
        this.draw();
      } else this.point(e);
    });
    window.addEventListener('mouseup', (e) => {
      const d = this.drag;
      this.drag = null;
      if (this.root.hidden) return;
      if (e.button === 0 && d && !d.moved) this.act(e, false);
      if (e.button === 2 && e.target === c) this.act(e, true);
    });
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      const before = this.locate(e);
      this.zoom = Math.max(0.3, Math.min(1.6, this.zoom * Math.exp(-e.deltaY * 0.0012)));
      const after = this.locate(e);
      this.x += before.x - after.x; this.y += before.y - after.y;
      this.clamp();
      this.draw();
    }, { passive: false });
    window.addEventListener('resize', () => !this.root.hidden && this.fit());
  }

  open(character: Character): void {
    if (character !== this.character) this.zoom = 0;
    this.character = character;
    if (this.zoom === 0) {
      this.home();
    }
    this.root.hidden = false;
    this.refresh();
    this.fit();
  }

  /** Cadre entre le centre et le départ de la classe. */
  private home(): void {
    const start = this.character!.tree.get(this.character!.start)!;
    this.x = start.x * 2.4; this.y = start.y * 2.4;
    this.zoom = 0.95;
  }

  /** Pixels d'écran par unité de l'arbre, taille d'interface comprise. */
  private get scale(): number {
    return this.zoom * uiScale();
  }

  private overview(): void {
    this.x = this.y = 0;
    this.zoom = Math.max(0.3, Math.min(this.canvas.clientWidth, this.canvas.clientHeight) / 2000);
  }

  close(): void {
    this.root.hidden = this.tooltip.hidden = true;
    this.hover = this.drag = null;
  }

  private fit(): void {
    const ratio = (devicePixelRatio || 1) * uiScale();
    this.canvas.width = Math.round(this.canvas.clientWidth * ratio);
    this.canvas.height = Math.round(this.canvas.clientHeight * ratio);
    this.draw();
  }

  private clamp(): void {
    this.x = Math.max(-900, Math.min(900, this.x));
    this.y = Math.max(-900, Math.min(900, this.y));
  }

  private locate(e: MouseEvent): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left - r.width / 2) / this.scale + this.x, y: (e.clientY - r.top - r.height / 2) / this.scale + this.y };
  }

  private under(e: MouseEvent): PassiveNode | null {
    if (e.target !== this.canvas) return null;
    const p = this.locate(e);
    for (const n of this.character!.tree.values()) if (Math.hypot(n.x - p.x, n.y - p.y) < SIZES[n.kind] + 5) return n;
    return null;
  }

  private act(e: MouseEvent, refund: boolean): void {
    const n = this.under(e);
    const c = this.character!;
    if (!n || !(refund ? c.refund(n.id) : c.takePath(n.id))) return;
    this.refresh();
    this.draw();
    this.point(e);
  }

  private line(tag: 'h4' | 'h5' | 'p' | 'b', text: string, cls = ''): HTMLElement {
    const e = document.createElement(tag);
    e.textContent = text;
    e.className = cls;
    return e;
  }

  /** Volet : points, repères, total des bonus acquis. */
  private refresh(): void {
    const c = this.character!;
    const p = T.passives;
    const button = (label: string, onClick: () => void) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.addEventListener('click', () => { b.blur(); onClick(); this.draw(); });
      return b;
    };
    const legend = document.createElement('ul');
    ['mine', 'open', 'far', 'notable', 'keystone'].forEach((cls, i) => {
      const li = document.createElement('li');
      const mark = document.createElement('span');
      mark.className = `mark ${cls}`;
      li.append(mark, p.legends[i]!);
      legend.append(li);
    });
    const nodes = [...c.passives].map((id) => c.tree.get(id)!);
    const sums = STATS.flatMap((s) => {
      const v = nodes.flatMap((n) => n.mods).reduce((a, m) => a + (m.stat === s ? m.value : 0), 0);
      return v === 0 ? [] : [this.line('p', `+${statValue(s, v)} ${T.stats[s]}`)];
    });
    const keys = nodes.flatMap((n) => (n.keystone ? [this.line('p', `${p.keystones[n.keystone].name} : ${p.keystones[n.keystone].text}`, 'power')] : []));
    this.side.replaceChildren(
      this.line('b', fill(p.points, { n: c.points }), c.points > 0 ? 'points ready' : 'points'),
      this.line('p', `${fill(T.level, { n: c.level })} · ${fill(p.seeds, { n: c.seeds })}`, 'dim'),
      ...(c.maxed ? [this.line('p', c.renown > 0 ? `${fill(T.renown, { n: c.renown })} : ${c.fame().map((m) => `+${statValue(m.stat, m.value)} ${T.stats[m.stat]}`).join(', ')}` : p.renown, 'dim')] : []),
      ...this.specialization(),
      button(p.home, () => this.home()), button(p.all, () => this.overview()),
      this.line('p', p.hint, 'dim'),
      this.line('h5', p.owned), ...(nodes.length > 0 ? [...sums, ...keys] : [this.line('p', p.none, 'dim')]), this.line('h5', p.legend), legend,
    );
  }

  /** Les deux voies de la classe, visibles dès le début pour s'y préparer. */
  private specialization(): HTMLElement[] {
    const c = this.character!;
    const s = T.passives.specialization;
    const open = c.level >= c.specializationLevel;
    const cards = c.paths.map((id) => {
      const def = DATA.specializations[id]!;
      const text = s.list[id as keyof typeof s.list];
      const mine = c.specialization === id;
      const card = document.createElement('div');
      card.className = `voie${mine ? ' mine' : ''}`;
      card.dataset.voie = id;
      card.append(this.line('b', text.name), this.line('p', text.style, 'dim'));
      // La voie écartée se résume à son nom : la place va à celle qu'on joue.
      if (!c.specialization || mine) {
        def.traits.forEach((t, i) => card.append(this.line('p', `${fill(s.at, { n: t.level })} : ${text.traits[i]}`, c.level >= t.level ? 'trait on' : 'trait')));
      }
      if (open && !mine) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = c.specialization ? fill(s.change, { n: c.specializationCost }) : s.pick;
        b.disabled = !c.canSpecialize(id);
        b.addEventListener('click', () => { if (c.specialize(id)) { this.refresh(); this.draw(); } });
        card.append(b);
      }
      return card;
    });
    const note = c.specialization ? '' : open ? s.choose : fill(s.locked, { n: c.specializationLevel });
    return [this.line('h5', s.title), ...(note ? [this.line('p', note, open ? 'better' : 'dim')] : []), ...cards];
  }

  private point(e: MouseEvent): void {
    const n = this.under(e);
    const c = this.character!;
    if (n !== this.hover || (n && c.passives.has(n.id))) {
      this.hover = n;
      this.path = n ? c.pathTo(n.id) : [];
      this.draw();
    }
    const t = this.tooltip;
    t.hidden = n === null;
    const takeable = this.path.length > 0 && this.path.length <= c.points;
    this.canvas.style.cursor = n && (takeable || c.canRefund(n.id)) ? 'pointer' : 'grab';
    if (!n) return;
    const p = T.passives;
    const sector = p.sectors[n.sector as keyof typeof p.sectors];
    const key = n.keystone && p.keystones[n.keystone];
    const name = key ? key.name : n.kind === 'notable' ? p.notables[n.name as keyof typeof p.notables] : n.kind === 'start' ? p.starts[n.name as keyof typeof p.starts] : modText(n.mods[0]!);
    t.className = `tooltip ${n.kind === 'keystone' ? 'unique' : n.kind === 'notable' ? 'rare' : ''}`;
    t.replaceChildren(this.line('h4', name), this.line('p', n.kind === 'start' ? p.start : `${p[n.kind]} · ${sector}`, 'dim'));
    if (n.kind !== 'small') t.append(...n.mods.map((m) => this.line('p', modText(m))));
    if (key) t.append(this.line('p', key.text, 'power'));
    if (n.kind === 'start') return this.place(e);
    const owned = c.passives.has(n.id);
    const next: HeroStats = owned ? c.previewNodes([n.id], true) : c.previewNodes(this.path);
    if (!owned) {
      t.append(this.line('p', p.result, 'dim compare'), ...statChanges(c.stats, next).map((x) => this.line('p', x.text, x.better ? 'better' : 'worse')));
      const missing = this.path.length - c.points;
      t.append(this.line('p', missing > 0 ? fill(p.missing, { n: missing }) : fill(this.path.length > 1 ? p.takePath : p.take, { n: this.path.length }), missing > 0 ? 'worse action' : 'action'));
    } else {
      const can = c.canRefund(n.id);
      const poor = c.seeds < c.refundCost;
      t.append(this.line('p', can ? fill(p.refund, { cost: c.refundCost }) : poor ? fill(p.poor, { cost: c.refundCost, n: c.seeds }) : p.locked, can ? 'action' : 'worse action'));
    }
    this.place(e);
  }

  private place(e: MouseEvent): void {
    const t = this.tooltip;
    t.style.left = `${Math.min(e.clientX + 18, innerWidth - t.getBoundingClientRect().width - 8) / uiScale()}px`;
    t.style.top = `${Math.max(8, Math.min(e.clientY + 18, innerHeight - t.getBoundingClientRect().height - 8)) / uiScale()}px`;
  }

  private draw(): void {
    const c = this.character!;
    const g = this.canvas.getContext('2d')!;
    const ratio = (devicePixelRatio || 1) * uiScale();
    const w = this.canvas.width / ratio, h = this.canvas.height / ratio;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, w, h);
    g.translate(w / 2, h / 2);
    g.scale(this.zoom, this.zoom);
    g.translate(-this.x, -this.y);
    // Un fond par secteur : on voit d'un coup d'œil où l'on est.
    const wedge = Math.PI / 3;
    Object.values(SECTORS).forEach((color, i) => {
      g.globalAlpha = 0.09;
      g.fillStyle = color;
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 985, wedge * (i - 0.5), wedge * (i + 0.5)); g.closePath(); g.fill();
    });
    g.globalAlpha = 1;
    const route = new Set(this.path);
    const affordable = this.path.length <= c.points;
    const owned = (id: string) => id === c.start || c.passives.has(id);
    for (const n of c.tree.values()) {
      for (const l of n.links) {
        if (l < n.id) continue;
        const o = c.tree.get(l)!;
        const both = owned(n.id) && owned(l);
        const planned = (route.has(n.id) || owned(n.id)) && (route.has(l) || owned(l)) && !both;
        g.strokeStyle = both ? '#ffe27a' : planned ? (affordable ? '#ffffff' : '#ff8fb0') : '#4d4668';
        g.lineWidth = both || planned ? 7 : 3;
        g.beginPath(); g.moveTo(n.x, n.y); g.lineTo(o.x, o.y); g.stroke();
      }
    }
    for (const n of c.tree.values()) {
      const r = SIZES[n.kind], color = SECTORS[n.sector]!;
      const mine = owned(n.id), open = c.canTake(n.id);
      g.globalAlpha = 1;
      g.beginPath();
      if (n.kind === 'keystone') for (let i = 0; i < 6; i++) g.lineTo(n.x + Math.cos((i / 6) * Math.PI * 2) * r, n.y + Math.sin((i / 6) * Math.PI * 2) * r);
      else if (n.kind === 'notable') for (let i = 0; i < 4; i++) g.lineTo(n.x + Math.cos((i / 4) * Math.PI * 2) * r, n.y + Math.sin((i / 4) * Math.PI * 2) * r);
      else g.arc(n.x, n.y, r, 0, Math.PI * 2);
      g.closePath();
      g.fillStyle = mine ? '#4a2a1e' : route.has(n.id) ? '#3a2f5c' : '#141022';
      g.fill();
      if (mine) { g.globalAlpha = 0.35; g.fillStyle = color; g.fill(); g.globalAlpha = 1; }
      g.lineWidth = open || n === this.hover ? 5 : 3.5;
      g.strokeStyle = mine ? '#f8e6a0' : open || (route.has(n.id) && affordable) ? '#ffffff' : color;
      g.stroke();
      const symbol = n.keystone ? 'keystone' : n.kind === 'start' ? (n.name === 'briselame' ? 'arme' : n.name!) : n.mods[0]!.stat;
      glyph(g, symbol, n.x, n.y, r * (n.kind === 'notable' ? 1.2 : 1.55), mine || open || route.has(n.id));
    }
    g.globalAlpha = 1;
    // Noms des secteurs et des nœuds marquants, lisibles de loin.
    g.textAlign = 'center';
    g.lineJoin = 'round';
    const text = (label: string, x: number, y: number, size: number, color: string) => {
      g.font = `700 ${size}px system-ui, sans-serif`;
      g.lineWidth = 5; g.strokeStyle = '#0a0612'; g.strokeText(label, x, y);
      g.fillStyle = color; g.fillText(label, x, y);
    };
    const p = T.passives;
    // De loin, seuls les noms importants restent, en plus gros.
    const k = Math.max(1, 0.8 / this.zoom), far = this.zoom < 0.5;
    const nodes = [...c.tree.values()];
    // Un nom se pose sous son nœud, ou ailleurs autour s'il devait en cacher un autre.
    const name = (label: string, n: (typeof nodes)[number], r: number, size: number, color: string) => {
      g.font = `700 ${size}px system-ui, sans-serif`;
      const half = g.measureText(label).width / 2 + 1;
      const spots: [number, number][] = [[0, r + size], [0, -r - size * 0.4], [half + r + 2, size * 0.35], [-half - r - 2, size * 0.35]];
      let best = spots[0]!, least = Infinity;
      for (const [i, spot] of spots.entries()) {
        const x = n.x + spot[0], y = n.y + spot[1] - size * 0.35;
        let hidden = i * 0.5;
        for (const o of nodes) {
          if (o === n) continue;
          const s = SIZES[o.kind], dx = s + half - Math.abs(o.x - x), dy = s + size * 0.55 - Math.abs(o.y - y);
          if (dx > 0 && dy > 0) hidden += 4 + Math.min(dx, dy);
        }
        if (hidden < least) { least = hidden; best = spot; }
      }
      text(label, n.x + best[0], n.y + best[1], size, color);
    };
    for (const n of nodes) {
      if (n.kind === 'start' && !far) name(p.starts[n.name as keyof typeof p.starts], n, 32, 16, '#fff8ee');
      if (n.kind === 'notable' && !far) name(p.notables[n.name as keyof typeof p.notables], n, 28, 16, '#ffe27a');
      if (n.keystone) name(p.keystones[n.keystone].name, n, 37, 17 * k, '#5fe0c0');
    }
    Object.entries(p.sectors).forEach(([id, label], i) => text(label, Math.cos((i / 6) * Math.PI * 2) * 1010, Math.sin((i / 6) * Math.PI * 2) * 1010, 30 * k, SECTORS[id]!));
  }
}
