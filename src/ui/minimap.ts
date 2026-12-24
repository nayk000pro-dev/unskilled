import type { World } from '../core/world';

const COLORS = { start: '#8b9cb8', normal: '#6bb877', chest: '#f2c14e', exit: '#6fc8ff' };

/** Carte des salles visitées et de leurs voisines, avec la même orientation que le jeu. */
export class Minimap {
  private readonly canvas = document.createElement('canvas');
  large = false;

  constructor(parent: HTMLElement) {
    this.canvas.className = 'minimap';
    parent.append(this.canvas);
  }

  toggle(): void {
    this.large = !this.large;
    this.canvas.classList.toggle('large', this.large);
  }

  update(w: World): void {
    const zone = w.zone;
    // Inutile dans l'antre d'un boss, qui tient en une salle.
    this.canvas.hidden = zone === null || zone.boss !== null || w.peaceful;
    if (!zone || zone.boss || w.peaceful) return;
    // La tour de Tremblin montre d'avance les coffres et la sortie.
    const scouted = w.character.village.levels.tour >= 1;
    const size = this.large ? 520 : 190;
    if (this.canvas.width !== size / 2) { this.canvas.width = size / 2; this.canvas.height = size * 0.3; this.canvas.style.width = `${size}px`; }
    const c = this.canvas.getContext('2d')!;
    c.setTransform(0.5, 0, 0, 0.5, 0, 0);
    c.clearRect(0, 0, size, size);
    const cell = this.large ? 62 : 30;
    // Projection isométrique centrée sur le héros.
    const project = (x: number, y: number) => {
      const dx = (x - w.hero.x) / zone.roomSize, dy = (y - w.hero.y) / zone.roomSize;
      return { x: size / 2 + (dx - dy) * cell, y: size * 0.3 + (dx + dy) * cell * 0.5 };
    };
    const quad = (gx: number, gy: number, inset: number) => {
      c.beginPath();
      for (const [dx, dy] of [[inset, inset], [1 - inset, inset], [1 - inset, 1 - inset], [inset, 1 - inset]] as const) {
        const p = project((gx + dx) * zone.roomSize, (gy + dy) * zone.roomSize);
        c.lineTo(p.x, p.y);
      }
      c.closePath();
    };
    c.lineWidth = this.large ? 7 : 4;
    c.strokeStyle = '#cfe8d2';
    for (const i of w.visited) {
      const r = zone.rooms[i]!;
      for (const l of r.links) {
        const o = zone.rooms[l]!;
        const a = project((r.gx + 0.5) * zone.roomSize, (r.gy + 0.5) * zone.roomSize), b = project((o.gx + 0.5) * zone.roomSize, (o.gy + 0.5) * zone.roomSize);
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
      }
    }
    c.lineWidth = 2;
    c.strokeStyle = '#2b1d3a';
    zone.rooms.forEach((r, i) => {
      const seen = w.visited.has(i);
      const told = scouted && (r.kind === 'chest' || r.kind === 'exit');
      if (!seen && !told && !r.links.some((l) => w.visited.has(l))) return;
      quad(r.gx, r.gy, 0.12);
      c.globalAlpha = seen ? 0.9 : told ? 0.75 : 0.45;
      c.fillStyle = seen || told ? COLORS[r.kind] : '#574892';
      c.fill(); c.stroke();
      c.globalAlpha = 1;
    });
    // Ce que les villageois ont perdu.
    for (const f of w.finds) {
      const q = project(f.x, f.y);
      c.beginPath(); c.arc(q.x, q.y, this.large ? 8 : 5, 0, Math.PI * 2);
      c.fillStyle = '#ffffff'; c.fill(); c.stroke();
      c.beginPath(); c.arc(q.x, q.y, this.large ? 3.5 : 2, 0, Math.PI * 2); c.fillStyle = '#2b1d3a'; c.fill();
    }
    // Événements : l'autel dès que sa salle est vue, la meute dorée et le navet dès qu'ils sont réveillés.
    const star = (x: number, y: number, color: string) => {
      const q = project(x, y), r = this.large ? 11 : 7;
      c.beginPath();
      for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 - Math.PI / 2, d = i % 2 ? r * 0.45 : r; c.lineTo(q.x + Math.cos(a) * d, q.y + Math.sin(a) * d); }
      c.closePath(); c.fillStyle = color; c.fill(); c.stroke();
    };
    const known = (p: { x: number; y: number }) => w.visited.has(zone.rooms.findIndex((r) => r.gx === Math.floor(p.x / zone.roomSize) && r.gy === Math.floor(p.y / zone.roomSize)));
    const { altar, ball, camp, race, cart, match: volley, hunt, hideout, riddle } = w, GREY = '#6d6590';
    // La salle cachée n'apparaît qu'une fois ouverte.
    if (hideout?.open) {
      c.beginPath(); c.lineWidth = this.large ? 7 : 4; c.strokeStyle = '#cfe8d2';
      const a = project(hideout.door.x, hideout.door.y), b = project(hideout.x, hideout.y); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
      c.lineWidth = 2; c.strokeStyle = '#2b1d3a';
      star(hideout.x, hideout.y, '#c58cff');
    }
    if (riddle && known(riddle)) star(riddle.x, riddle.y, riddle.state === 'won' || riddle.state === 'lost' ? GREY : '#c58cff');
    if (ball && known(ball)) star(ball.x, ball.y, '#ffffff');
    if (camp && known(camp)) star(camp.x, camp.y, camp.state === 'lost' ? GREY : '#ffe27a');
    if (race && known(race)) {
      // La piste entière se voit dès que son départ est connu, pour la reconnaître avant de courir.
      const live = race.state === 'open' || race.state === 'running';
      if (live) {
        c.save(); c.beginPath(); for (const p of race.track) { const q = project(p.x, p.y); c.lineTo(q.x, q.y); }
        c.setLineDash([5, 5]); c.strokeStyle = '#a9c8ff'; c.stroke(); c.restore();
        star(race.end.x, race.end.y, '#ffffff');
      }
      star(race.runner.x, race.runner.y, live ? '#8fb8ff' : GREY);
    }
    if (cart && (cart.state === 'running' || known(cart))) {
      const live = cart.state === 'open' || cart.state === 'running';
      if (live) {
        c.save(); c.beginPath(); for (const p of cart.track) { const q = project(p.x, p.y); c.lineTo(q.x, q.y); }
        c.setLineDash([5, 5]); c.strokeStyle = '#ffc4da'; c.stroke(); c.restore();
        const end = cart.track[cart.track.length - 1]!;
        star(end.x, end.y, '#ffffff');
      }
      star(cart.x, cart.y, live ? '#ffc4da' : GREY);
    }
    if (volley && known(volley)) star(volley.court.x, volley.court.y, volley.state === 'open' || volley.state === 'running' ? '#ffe27a' : GREY);
    if (hunt && known(hunt)) star(hunt.x, hunt.y, hunt.state === 'open' ? '#9fdcf5' : GREY);
    if (altar && known(altar)) star(altar.x, altar.y, altar.state === 'open' || altar.state === 'running' ? '#e6b8ff' : GREY);
    for (const e of w.enemies) if (e.alive && e.state !== 'sleep' && (e.treasure || (e.golden && e.elite))) star(e.x, e.y, '#f7cf4a');
    const p = project(w.hero.x, w.hero.y);
    c.beginPath(); c.arc(p.x, p.y, this.large ? 6 : 4, 0, Math.PI * 2);
    c.fillStyle = '#ffffff'; c.fill(); c.stroke();
  }
}
