import * as exact from './exact';
import type { GameData } from '../data';
import type { Character } from './items';
import { additions, settled } from './quests';
import type { Rng } from './rng';
import type { Hero, Obstacle } from './types';
import type { Zone } from './zone';

export type ActorKind = 'folk' | 'enfant' | 'musicien' | 'chien' | 'poule' | 'poussin' | 'chat' | 'pingouin' | 'crabe' | 'voleur';
/** Ce que fait un personnage arrêté. L'affichage lui met l'outil en main. */
export type Act = '' | 'salue' | 'balaie' | 'arrose' | 'graines' | 'dort' | 'regarde' | 'goute' | 'saute' | 'luth' | 'danse' | 'mange' | 'grelotte' | 'boules' | 'bronze' | 'ballon';
/** Événements du refuge : tout le monde se retrouve autour du puits, un navet vient voler, il neige et les boules volent, ou un ballon passe de main en main. */
export type Fete = 'ronde' | 'soupe' | 'etoiles' | 'voleur' | 'neige' | 'plage';
/** Villageois ou animal qui vit au refuge. Il ne gêne jamais le héros. */
export interface Actor {
  id: string; kind: ActorKind; x: number; y: number; px: number; py: number; toX: number; toY: number; wait: number; walking: boolean;
  /** Vers la droite ou la gauche de l'écran. */
  face: 1 | -1;
  /** Réplique affichée : `chat.<dialogue>.<ligne>`, `<sujet>.<n>`… Le texte est choisi par l'affichage. */
  say: string; sayT: number;
  /** Sursaut en cours, en secondes. */
  hop: number;
  act: Act; /** Geste à faire en arrivant. */ then: Act;
  /** A déjà salué le héros. */
  met: boolean;
  /** Absent pour l'instant. */
  gone: boolean;
}
type Camp = 'neiges' | 'plage';
interface Talk { a: Actor; b: Actor; index: number; line: number; t: number }

const SPEED: Record<ActorKind, number> = { folk: 62, enfant: 112, musicien: 52, chien: 125, poule: 42, poussin: 62, chat: 70, pingouin: 48, crabe: 66, voleur: 150 };
/** Occupations préférées de chacun. */
const HABITS: Record<string, readonly Act[]> = {
  margote: ['graines', 'graines', 'balaie'], anselme: ['arrose'], prune: ['saute', 'arrose'], gedeon: ['dort', 'balaie'], celeste: ['regarde', 'dort'], barnabe: ['goute', 'balaie'], josephine: ['grelotte', 'grelotte', 'regarde'], marcel: ['bronze', 'bronze', 'dort'],
  basile: ['luth'], noisette: ['saute'], colin: ['saute'],
};
export const human = (a: Actor): boolean => a.kind === 'folk' || a.kind === 'enfant' || a.kind === 'musicien';
const PARTY = 13, THIEF = 16;
const LINE = 2.6;
/** Conversations écrites (`village.chats`), puis celles qui parlent des Neiges et de la Plage. Chacune a quatre répliques. */
export const TALKS = 10, SNOW_TALKS = 4, BEACH_TALKS = 4;
/** Ce que fait un visiteur à son campement, et son animal. */
const CAMPING: Record<Camp, { act: Act; pet: 'pingouin' | 'crabe'; fete: Fete; home: readonly [number, number]; den: readonly [number, number]; wait: readonly [number, number] }> = {
  neiges: { act: 'grelotte', pet: 'pingouin', fete: 'neige', home: [-95, 45], den: [-60, 100], wait: [20, -110] },
  plage: { act: 'bronze', pet: 'crabe', fete: 'plage', home: [96, -12], den: [-2, 82], wait: [100, 10] },
};
/** Une passe du ballon de plage dure ce temps, en secondes. */
export const PASS = 0.85;

/** Petite vie du refuge : promenades, bavardages, animaux, réactions au héros. */
export class Life {
  readonly actors: Actor[] = [];
  private talk: Talk | null = null;
  private gossip = 4;
  private last = -1;
  /** Prochain événement, puis événement en cours. */
  private next: number;
  fete: { kind: Fete; t: number } | null = null;
  private lastFete: Fete | null = null;
  /** Ballon de plage en l'air : d'où il part, vers qui (`null` : le héros), et depuis quand. */
  ball: { x: number; y: number; to: Actor | null; tx: number; ty: number; t: number } | null = null;
  private robbed = false;
  private hello = 0.6;
  private tag = { it: 0, t: 14, rest: false };
  private readonly night: boolean;
  /** Visiteurs présents et leur région. */
  private readonly visitors: ReadonlyMap<string, Camp>;
  /** Un visiteur à qui le héros n'a encore rien promis. */
  private readonly stranger: (id: string) => boolean;
  private readonly every: readonly [number, number];
  constructor(private readonly zone: Zone, private readonly obstacles: readonly Obstacle[], data: GameData, c: Character, private readonly rng: Rng) {
    const v = zone.village!, near = (dx: number, dy: number) => ({ x: v.well.x + dx, y: v.well.y + dy });
    this.next = data.village.life.first; this.every = data.village.life.every;
    this.night = (c.village.visits + 3) % 4 === 1 || (c.village.visits + 3) % 4 === 2;
    this.stranger = (id) => this.visitors.has(id) && (c.village.told[id] ?? 0) === 0 && !c.village.quests.some((q) => q.who === id);
    this.visitors = new Map(Object.entries(data.quests.visitors).filter(([, r]) => v.camps[r as Camp]) as [string, Camp][]);
    // Tant qu'on ne lui a rien promis, un visiteur attend le héros à l'entrée.
    settled(data, c).forEach((id, i) => {
      if (!data.quests.visitors[id]) this.add(id, 'folk', v.spots[i]!);
      const region = this.visitors.get(id);
      if (!region) return;
      const { home, wait } = CAMPING[region], camp = v.camps[region]!;
      this.add(id, 'folk', this.stranger(id) ? { x: zone.start.x + wait[0], y: zone.start.y + wait[1] } : { x: camp.x + home[0], y: camp.y + home[1] });
    });
    this.add('basile', 'musicien', near(-105, 75));
    this.add('noisette', 'enfant', near(120, 90)); this.add('colin', 'enfant', near(60, 190));
    this.add('chien', 'chien', near(150, 170));
    this.add('voleur', 'voleur', near(0, 0)); this.get('voleur')!.gone = true;
    const yard = v.places.find((p) => p.id === 'jardin')!.npc;
    for (const what of additions(data, c)) if (what === 'poule' || what === 'chat') this.add(what, what, { x: yard.x + rng.range(20, 160), y: yard.y + rng.range(-20, 60) });
    for (const region of this.visitors.values()) {
      const { pet, den } = CAMPING[region], camp = v.camps[region]!;
      if (additions(data, c).includes(pet)) this.add(pet, pet, { x: camp.x + den[0], y: camp.y + den[1] });
    }
    // Trois poussins, un seul cadeau.
    if (additions(data, c).includes('poussin')) for (let i = 0; i < 3; i++) this.add('poussin', 'poussin', { x: yard.x + 60 + i * 22, y: yard.y + 40 });
  }

  private add(id: string, kind: ActorKind, at: { x: number; y: number }): void {
    this.actors.push({ id, kind, x: at.x, y: at.y, px: at.x, py: at.y, toX: at.x, toY: at.y, wait: this.rng.range(0.5, 5), walking: false, face: 1, say: '', sayT: 0, hop: 0, act: '', then: '', met: false, gone: false });
  }

  /** Un villageois arrive après une reconstruction. */
  welcome(data: GameData, c: Character): void {
    settled(data, c).forEach((id, i) => { if (!data.quests.visitors[id] && !this.get(id)) this.add(id, 'folk', this.zone.village!.spots[i]!); });
  }

  get(id: string): Actor | undefined {
    return this.actors.find((a) => a.id === id);
  }

  speak(a: Actor, say: string, seconds = 3.2): void {
    a.say = say;
    a.sayT = seconds;
  }

  /** Le chemin est libre, sans mur ni maison en travers. */
  private open(x0: number, y0: number, x1: number, y1: number): boolean {
    if (!this.zone.map.clear(x0, y0, x1, y1, 14) || !this.zone.map.clear(x1 - 14, y1, x1 + 14, y1, 14)) return false;
    const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy || 1;
    return this.obstacles.every((o) => {
      const k = Math.max(0, Math.min(1, ((o.x - x0) * dx + (o.y - y0) * dy) / l));
      return exact.hypot(o.x - x0 - dx * k, o.y - y0 - dy * k) > o.r + 14;
    });
  }

  /** Le héros est déjà connu : pas de nouvelles salutations. */
  settle(): void {
    for (const a of this.actors) a.met = true;
    this.next = Math.max(this.next, 10);
  }

  private go(a: Actor, x: number, y: number, then: Act = ''): boolean {
    if (!this.open(a.x, a.y, x, y)) return false;
    a.toX = x; a.toY = y; a.walking = true; a.act = ''; a.then = then;
    return true;
  }

  private wander(a: Actor): void {
    const v = this.zone.village!, small = !human(a), region = this.visitors.get(a.id), camp = region && v.camps[region];
    if (region && this.stranger(a.id)) { a.act = CAMPING[region].act; a.wait = 4; return; }
    a.act = '';
    a.then = human(a) ? this.rng.pick([...(HABITS[a.id] ?? ['balaie'])]) : '';
    for (let t = 0; t < (a.kind === 'voleur' ? 40 : 14); t++) {
      // Le visiteur reste surtout près de son campement.
      const around = small ? a : region && this.rng.next() < 0.6 && Object.assign(a, { then: CAMPING[region].act }) ? camp! : this.rng.pick([...v.spots, v.well, ...v.places.map((p) => p.npc), a]), d = a.kind === 'voleur' ? 340 : small ? 110 : 130;
      const x = around.x + this.rng.range(-d, d), y = around.y + this.rng.range(-d, d);
      // Personne ne stationne sur le portail.
      if (exact.hypot(x - this.zone.exit.x, y - this.zone.exit.y) < 110 || !this.open(a.x, a.y, x, y)) continue;
      a.toX = x; a.toY = y; a.walking = true;
      return;
    }
    a.wait = 1;
  }

  /** `hero` peut effrayer d'une roulade. Renvoie le sort du navet voleur, une fois. */
  step(hero: Hero, dt: number): { caught: boolean; x: number; y: number } | null {
    this.hello -= dt;
    const thief = this.events(hero, dt);
    this.play(dt);
    const talking = this.talk, party = this.fete !== null && this.fete.kind !== 'voleur';
    for (const a of this.actors) {
      a.px = a.x; a.py = a.y;
      if (a.gone) continue;
      a.hop = Math.max(0, a.hop - dt);
      if (a.sayT > 0 && (a.sayT -= dt) <= 0) a.say = '';
      const dx = hero.x - a.x, dy = hero.y - a.y, d = exact.hypot(dx, dy) || 1;
      if (hero.roll && d < 85 && a.hop <= 0 && a.kind !== 'voleur') {
        // Une roulade dans les pieds : on sursaute, les animaux filent.
        a.hop = 0.45;
        if (talking && (talking.a === a || talking.b === a)) this.hush();
        this.speak(a, `${human(a) ? 'hey' : a.kind}.${this.rng.int(0, 3)}`, 1.6);
        a.act = '';
        if (!human(a) && a.kind !== 'chien') for (const k of [150, 80]) {
          const x = a.x - (dx / d) * k, y = a.y - (dy / d) * k;
          if (this.open(a.x, a.y, x, y)) { a.toX = x; a.toY = y; a.walking = true; break; }
        }
      }
      if (!a.met && human(a) && d < 330 && this.hello <= 0 && !this.fete) {
        // Un signe de la main à l'arrivée, chacun son tour.
        a.met = true; a.walking = false; a.wait = 2.2; a.act = 'salue';
        a.face = dx - dy >= 0 ? 1 : -1;
        this.hello = 0.9;
        this.speak(a, `${a.kind === 'folk' ? 'salut' : a.kind}.${this.rng.int(0, 3)}`, 2.2);
      }
      if (a.kind === 'folk' && d < 85 && !(party && !a.walking)) {
        // Poli, il s'arrête et se tourne vers le héros.
        a.walking = false;
        if (a.act !== 'salue' || a.wait < 0.1) a.act = '';
        a.wait = Math.max(a.wait, 0.8);
        a.face = dx - dy >= 0 ? 1 : -1;
        if (talking && (talking.a === a || talking.b === a)) this.hush();
        continue;
      }
      if (a.kind === 'chien' && d > 115 && d < 620 && !a.walking && (a.wait -= dt) <= 0) {
        // Le chien ne quitte pas le héros, et tourne un peu autour.
        const turn = exact.atan2(-dy, -dx) + this.rng.range(-0.9, 0.9);
        if (this.go(a, hero.x + exact.cos(turn) * 85, hero.y + exact.sin(turn) * 85) && this.rng.next() < 0.3) this.speak(a, `chien.${this.rng.int(0, 3)}`, 1.4);
      }
      if (a.kind === 'chat' && d < 220 && d > 60 && !a.walking && a.wait < 1 && this.open(a.x, a.y, hero.x - (dx / d) * 45, hero.y - (dy / d) * 45)) {
        // Le chat suit le héros, quand il en a envie.
        a.toX = hero.x - (dx / d) * 45; a.toY = hero.y - (dy / d) * 45; a.walking = true;
      }
      if (talking && (talking.a === a || talking.b === a)) {
        const o = talking.a === a ? talking.b : talking.a;
        a.face = o.x - o.y - (a.x - a.y) >= 0 ? 1 : -1;
        continue;
      }
      if (!a.walking) {
        if ((a.wait -= dt) <= 0) this.wander(a);
        continue;
      }
      const gx = a.toX - a.x, gy = a.toY - a.y, g = exact.hypot(gx, gy);
      const move = SPEED[a.kind] * (a.hop > 0 || (!human(a) && a.kind !== 'chien' && a.kind !== 'voleur' && a.sayT > 0) ? 2.6 : this.fete && a.kind === 'folk' ? 1.6 : 1) * dt;
      if (g <= move) { a.x = a.toX; a.y = a.toY; a.walking = false; a.act = a.then; a.wait = a.kind === 'voleur' ? 0 : a.kind === 'chien' ? 0.3 : a.act === '' ? this.rng.range(1.5, 4) : this.rng.range(3.5, 7); continue; }
      a.x += (gx / g) * move; a.y += (gy / g) * move;
      if (Math.abs(gx - gy) > 4) a.face = gx - gy >= 0 ? 1 : -1;
    }
    this.chatter(dt);
    return thief;
  }

  /** Les enfants jouent à chat, puis reprennent leur souffle. */
  private play(dt: number): void {
    const kids = this.actors.filter((a) => a.kind === 'enfant'), g = this.tag;
    if (kids.length < 2 || this.fete || kids.some((a) => !a.met && a.act === 'salue')) return;
    if ((g.t -= dt) <= 0) { g.rest = !g.rest; g.t = g.rest ? this.rng.range(5, 9) : this.rng.range(14, 22); }
    if (g.rest) return;
    const it = kids[g.it]!, run = kids[1 - g.it]!;
    for (const a of kids) if (a.act !== 'salue') a.wait = Math.min(a.wait, a === it ? 0.5 : 0.1);
    if (exact.hypot(it.x - run.x, it.y - run.y) < 34 && it.hop <= 0 && run.hop <= 0) {
      run.hop = 0.45; g.it = 1 - g.it;
      this.speak(it, `touche.${this.rng.int(0, 3)}`, 1.3);
      run.walking = false; run.wait = 1.1; run.act = '';
    } else if (it.wait <= 0.5 && run.hop <= 0) this.go(it, run.x + 1, run.y + 1);
  }

  /** Lance un événement. Tous se retrouvent autour du puits, sauf pour le navet voleur. */
  start(kind: Fete): void {
    this.hush();
    this.fete = { kind, t: kind === 'voleur' ? THIEF : PARTY };
    this.lastFete = kind;
    const v = this.zone.village!, folk = this.actors.filter((a) => a.kind === 'folk');
    if (kind === 'voleur') {
      const a = this.get('voleur')!, from = this.rng.pick(v.spots);
      Object.assign(a, { gone: false, x: from.x, y: from.y, px: from.x, py: from.y, walking: false, wait: 0, hop: 0.45 });
      this.robbed = true;
      this.speak(a, `voleur.${this.rng.int(0, 2)}`, 2);
      const near = folk.sort((p, q) => exact.hypot(p.x - a.x, p.y - a.y) - exact.hypot(q.x - a.x, q.y - a.y))[0];
      if (near) this.speak(near, `alerte.${this.rng.int(0, 2)}`, 3);
      return;
    }
    const all = this.actors.filter(human), act: Act = kind === 'ronde' ? 'danse' : kind === 'soupe' ? 'mange' : kind === 'neige' ? 'boules' : kind === 'plage' ? 'ballon' : 'regarde';
    this.speak(folk.find((a) => this.visitors.has(a.id) && CAMPING[this.visitors.get(a.id)!].fete === kind) || this.rng.pick(folk), `${kind}.${this.rng.int(0, 2)}`, 3.4);
    all.forEach((a, i) => {
      a.met = true; a.walking = false; a.wait = PARTY + 1;
      const own: Act = a.kind === 'musicien' && kind !== 'neige' && kind !== 'plage' ? 'luth' : act;
      a.act = '';
      // Chacun sa place dans le cercle. Si le chemin est barré, la suivante ; sinon on fait la fête sur place.
      for (let k = 0; k < 8; k++) {
        const turn = ((i + k * 0.5) / all.length) * Math.PI * 2;
        if (this.go(a, v.well.x + exact.cos(turn) * 125, v.well.y + exact.sin(turn) * 125, own)) return;
      }
      a.act = own;
    });
  }

  private events(hero: Hero, dt: number): { caught: boolean; x: number; y: number } | null {
    const f = this.fete;
    if (!f) {
      if ((this.next -= dt) > 0) return null;
      const kinds = (['ronde', 'soupe', this.night ? 'etoiles' : 'ronde', 'voleur', ...[...this.visitors.values()].map((r) => CAMPING[r].fete)] as Fete[]).filter((k) => k !== this.lastFete && !(k === 'voleur' && this.robbed));
      this.start(this.rng.pick(kinds));
      return null;
    }
    f.t -= dt;
    const over = () => { this.fete = null; this.next = this.rng.range(this.every[0], this.every[1]); };
    if (f.kind !== 'voleur') {
      const well = this.zone.village!.well;
      for (const a of this.actors) if (human(a)) {
        if (!a.walking) a.face = well.x - well.y - (a.x - a.y) >= 0 ? 1 : -1;
        if (f.t <= 0) { a.act = ''; a.wait = this.rng.range(0.4, 2.5); }
        else if (a.walking) a.wait = f.t;
        else a.wait = Math.max(a.wait, f.t);
      }
      if (f.kind === 'plage') this.pass(hero, dt);
      if (f.t <= 0) { over(); this.ball = null; }
      return null;
    }
    const thief = this.get('voleur')!, d = exact.hypot(hero.x - thief.x, hero.y - thief.y);
    // Il file dès que le héros approche ; les villageois lui courent après.
    if (d < 150 && thief.walking && (thief.toX - thief.x) * (hero.x - thief.x) + (thief.toY - thief.y) * (hero.y - thief.y) > 0) thief.walking = false;
    for (const a of this.actors) if (a.kind === 'folk' && !(a.sayT > 0 && a.say.startsWith('alerte')) && (a.id === 'barnabe' || a === this.actors[0])) this.go(a, thief.x + 1, thief.y + 1);
    if (d < 46) { thief.gone = true; over(); return { caught: true, x: thief.x, y: thief.y }; }
    if (f.t <= 0) { thief.gone = true; over(); return { caught: false, x: thief.x, y: thief.y }; }
    return null;
  }

  /** Le ballon va de l'un à l'autre, dès que deux joueurs sont en place. Le héros joue aussi s'il est près du puits. */
  private pass(hero: Hero, dt: number): void {
    const well = this.zone.village!.well, b = this.ball;
    if (b) {
      if (b.to) { b.tx = b.to.x; b.ty = b.to.y; } else { b.tx = hero.x; b.ty = hero.y; }
      if ((b.t += dt) < PASS) return;
      if (b.to) b.to.hop = 0.45;
    }
    const ready: (Actor | null)[] = this.actors.filter((a) => human(a) && !a.walking && a.act === 'ballon');
    if (exact.hypot(hero.x - well.x, hero.y - well.y) < 260) ready.push(null);
    const from = b ? b.to : ready.find((a) => a !== null), next = ready.filter((a) => a !== from);
    if (from === undefined || next.length === 0) { this.ball = null; return; }
    const at = from ?? hero, to = this.rng.pick(next), goal = to ?? hero;
    if (from) from.face = goal.x - goal.y - (at.x - at.y) >= 0 ? 1 : -1;
    this.ball = { x: at.x, y: at.y, to, tx: goal.x, ty: goal.y, t: 0 };
  }

  private hush(): void {
    if (!this.talk) return;
    for (const a of [this.talk.a, this.talk.b]) { a.act = ''; a.say = ''; a.sayT = 0; a.wait = 1.5; }
    this.talk = null;
    this.gossip = 6;
  }

  /** De temps en temps, deux villageois proches se parlent. */
  private chatter(dt: number): void {
    const t = this.talk;
    if (this.fete) return;
    if (t) {
      if ((t.t -= dt) > 0) return;
      if (++t.line >= 4) { this.hush(); return; }
      this.speak(t.line % 2 ? t.b : t.a, `chat.${t.index}.${t.line}`, LINE);
      t.t = LINE;
      return;
    }
    if ((this.gossip -= dt) > 0) return;
    this.gossip = 1;
    const folk = this.actors.filter((a) => a.kind === 'folk' && !a.walking && a.sayT <= 0 && a.act !== 'dort' && !this.stranger(a.id));
    for (const a of folk) for (const b of folk) {
      const d = exact.hypot(a.x - b.x, a.y - b.y);
      if (a === b || d > 190 || d < 40) continue;
      // Les dernières conversations parlent des Neiges et de la Plage, une fois leurs visiteurs arrivés.
      const { neiges, plage } = this.zone.village!.camps, list = [...Array(TALKS + SNOW_TALKS + BEACH_TALKS).keys()].filter((i) => i !== this.last && (i < TALKS || (i < TALKS + SNOW_TALKS ? neiges : plage)));
      const index = this.rng.pick(list);
      this.last = index;
      a.act = b.act = '';
      this.talk = { a, b, index, line: -1, t: 0 };
      return;
    }
    // Personne à côté : l'un va voir un autre.
    const [a, b] = [folk[0], this.actors.filter((x) => x.kind === 'folk').at(-1)];
    if (a && b && a !== b && this.rng.next() < 0.3 && this.open(a.x, a.y, b.x + 50, b.y - 30)) { a.toX = b.x + 50; a.toY = b.y - 30; a.walking = true; }
  }
}
