import * as exact from './exact';
import type { AttackDef } from '../data/schemas';
import type { Enemy } from './types';
import type { World } from './world';

/** Façon de se battre d'un monstre : ce qui le distingue des autres même sans attaquer. Réglages dans `manner` de `monsters.json`. */
export interface Way {
  main: AttackDef;
  /** Attente avant de recommencer son manège. */
  rest: number;
  /** Totem : celui qui le porte et l'étage ; pour le porteur, ceux qu'il porte. */
  on?: Enemy | undefined;
  tier?: number | undefined;
  stack?: Enemy[] | undefined;
  /** Entre 0 et 1 : il grimpe encore sur la tour. */
  climb?: number;
  /** Boule : ce qu'elle a ramassé de neige, de 0 à 1, et son rayon de départ. */
  grown: number;
  girth: number;
  /** Attaques à lancer l'une après l'autre : par qui, et dans quel sens. */
  queue?: { at: number; who: Enemy; angle: number | null }[] | undefined;
  /** Souffle encore, sans rien faire. */
  tired?: number | undefined;
  /** Vient de pincer : il regagne sa place. */
  back?: number;
  /** Faux renard : temps restant. */
  fake?: number;
  /** Marmotte : sous terre, temps restant. */
  under?: number | undefined;
  /** Congère : vers où elle se protège, et vrai une fois sa glace cassée. */
  face?: number;
  cracked?: boolean;
  /** Noix : sur le dos. */
  over?: boolean;
  /** Rentré dans sa coquille : temps restant. */
  shell?: number | undefined;
  /** Envoyé valser d'un coup. */
  kick?: { vx: number; vy: number; t: number; hit: Set<number> } | undefined;
  /** Boule : cap et vitesse. */
  heading?: number | undefined;
  pace: number;
  /** Épouvantail : temps passé sous le regard du héros, et vrai s'il ne bouge plus. */
  stared: number;
  still?: boolean;
  /** Bonhomme : a perdu sa boule du bas. */
  shed?: boolean;
  /** Tirs déjà partis d'un balayage. */
  shots?: number;
  /** Déjà renversés pendant cette charge. */
  bowled?: Set<number>;
  steer?: { x: number; y: number; speed: number } | undefined;
}

export const wayOf = (w: World, main: AttackDef, girth: number): Way => ({ main, rest: w.rng.range(0.4, 1.6), pace: 1, stared: 0, grown: 0, girth });

/** Remet tout à plat, quand le héros est tombé. */
export function calm(e: Enemy): void {
  if (!e.way) return;
  e.def.attack = e.way.main;
  Object.assign(e.way, { on: undefined, tier: undefined, stack: undefined, shell: undefined, kick: undefined, heading: undefined, steer: undefined, queue: undefined, tired: undefined, under: undefined, back: 0, over: false, grown: 0, pace: 1, stared: 0, still: false, rest: 1 });
  if (e.def.manner?.kind === 'roll') e.def.radius = e.way.girth;
}

const say = (w: World, what: 'stack' | 'topple' | 'shut' | 'kick' | 'bowl' | 'shed' | 'ring' | 'smoke' | 'puff' | 'dig' | 'emerge' | 'land' | 'spark' | 'tumble' | 'crack' | 'gas' | 'thud', e: Enemy) => w.events.push({ type: 'antic', what, x: e.x, y: e.y, id: e.id });
/** Sonné : il chancelle et encaisse plus. */
const daze = (e: Enemy, seconds: number) => { e.state = 'stagger'; e.t = seconds; e.healTarget = null; e.dazed = Math.max(e.dazed ?? 0, seconds); };

/** Le totem s'écroule, de ses propres mains ou d'un coup : tout le monde est sonné. */
export function topple(w: World, e: Enemy, forward = false): void {
  const stack = e.way?.stack, m = e.def.manner;
  if (!stack || !e.way || m?.kind !== 'totem') return;
  e.way.stack = undefined;
  e.def.attack = e.way.main;
  for (const [i, o] of stack.entries()) {
    if (!o.alive || !o.way) continue;
    const a = forward ? e.angle : e.angle + (i % 2 ? 2.2 : -2.2), far = forward ? m.floor * (i + 1) : 26 + i * 8;
    o.way.on = o.way.tier = undefined;
    o.x = e.x + exact.cos(a) * far; o.y = e.y + exact.sin(a) * far;
    w.collide(o, o.def.radius);
    o.px = o.x; o.py = o.y;
    o.way.rest = m.every;
    daze(o, m.stun);
  }
  e.way.rest = m.every;
  if (e.alive) daze(e, m.stun);
  say(w, 'topple', e);
}

/** Avant tout le reste : porté par un autre, ou en train de valser. Vrai s'il n'a rien d'autre à faire. */
export function carried(w: World, e: Enemy, dt: number): boolean {
  const way = e.way;
  if (!way) return false;
  way.rest -= dt;
  if (way.back) way.back = Math.max(0, way.back - dt);
  if (way.queue) {
    // Le signal passe de l'un à l'autre, même si celui qui l'a donné est occupé.
    const h = w.hero;
    for (const q of way.queue) {
      q.at -= dt;
      if (q.at > 0 || !q.who.alive || q.who.state !== 'approach' || h.dead) continue;
      const m = q.who.def.manner, a = q.angle ?? exact.atan2(h.y - q.who.y, h.x - q.who.x);
      q.who.def.attack = m?.kind === 'ring' ? m.attack : q.who.way!.main;
      q.who.way!.back = 2;
      w.announce(q.who, exact.cos(a), exact.sin(a));
    }
    way.queue = way.queue.filter((q) => q.at > 0);
    if (way.queue.length === 0) way.queue = undefined;
  }
  if (way.fake !== undefined && (way.fake -= dt) <= 0) { e.alive = false; say(w, 'puff', e); return true; }
  if (way.under !== undefined) return burrowed(w, e, dt);
  if (e.def.manner?.kind === 'wall' && !way.cracked) {
    const to = exact.atan2(w.hero.y - e.y, w.hero.x - e.x), off = exact.atan2(exact.sin(to - (way.face ??= to)), exact.cos(to - way.face));
    way.face += Math.max(-1, Math.min(1, off * 6)) * e.def.manner.turn * dt;
  }
  if (way.on) {
    if (!way.on.alive) { way.on = way.tier = undefined; daze(e, 0.9); return false; }
    way.climb = Math.min(1, (way.climb ?? 0) + dt * 2.6);
    const k = Math.min(1, dt * 12);
    e.x += (way.on.x - e.x) * k; e.y += (way.on.y - e.y) * k; e.vx = e.vy = 0;
    if (way.climb >= 1) { e.x = way.on.x; e.y = way.on.y; }
    e.state = 'approach'; e.angle = way.on.angle;
    return true;
  }
  if (way.stack) {
    way.stack = way.stack.filter((o) => o.alive);
    way.stack.forEach((o, i) => { o.way!.tier = i + 1; });
    if (way.stack.length === 0) { way.stack = undefined; e.def.attack = way.main; }
  }
  if (!way.kick) return false;
  const k = way.kick;
  k.t -= dt;
  const x = e.x + k.vx * dt, y = e.y + k.vy * dt;
  e.x = x; e.y = y; e.vx = e.vy = 0;
  w.collide(e, e.def.radius);
  // Rebondit contre les murs.
  if (Math.abs(e.x - x) > 1) k.vx = Math.abs(k.vx) * Math.sign(e.x - x);
  if (Math.abs(e.y - y) > 1) k.vy = Math.abs(k.vy) * Math.sign(e.y - y);
  bowl(w, e, k.hit, e.def.radius, exact.atan2(k.vy, k.vx), 0.25, 1.1);
  if (k.t <= 0) { way.kick = undefined; daze(e, 1.3); }
  return true;
}

/** Sous terre : un autre trou s'ouvre, et la marmotte en sort. */
function burrowed(w: World, e: Enemy, dt: number): boolean {
  const way = e.way!, m = e.def.manner;
  way.under! -= dt;
  if (m?.kind !== 'mole' || way.under! > 0) { e.vx = e.vy = 0; return true; }
  way.under = undefined;
  way.rest = m.up;
  e.cooldown = Math.min(e.cooldown, 0.35);
  say(w, 'emerge', e);
  return false;
}

/** Renverse les monstres ordinaires sur son passage. */
function bowl(w: World, e: Enemy, hit: Set<number>, radius: number, angle: number, share: number, stun: number): void {
  for (const o of w.enemies) {
    if (o === e || !o.alive || o.boss || o.elite || o.treasure || o.def.rooted || o.hidden || o.state === 'sleep' || hit.has(o.id) || exact.hypot(o.x - e.x, o.y - e.y) > radius + o.def.radius) continue;
    hit.add(o.id);
    if (o.way?.on) continue;
    if (o.way?.stack) topple(w, o);
    const side = exact.sin(exact.atan2(o.y - e.y, o.x - e.x) - angle) >= 0 ? 1 : -1;
    o.vx += (exact.cos(angle) * 0.6 - exact.sin(angle) * side) * 620;
    o.vy += (exact.sin(angle) * 0.6 + exact.cos(angle) * side) * 620;
    if (o.way?.shell) o.way.shell = undefined;
    daze(o, stun);
    say(w, 'bowl', o);
    w.harm(o, o.def.life * share, 'bleed');
  }
}

/** Une charge qui bouscule les copains. */
export function plough(w: World, e: Enemy): void {
  const m = e.def.manner;
  if (m?.kind !== 'bowl' || !e.way || e.def.attack.kind !== 'charge') return;
  bowl(w, e, (e.way.bowled ??= new Set()), e.def.attack.width / 2, e.angle, m.share, m.stun);
}

/**
 * Avant d'attaquer ou de marcher. `held` : il s'en tient à son manège. `own` : il garde l'attaque choisie ici.
 * `free` : il se bat comme les autres. `way.steer` remplace la marche vers le héros.
 */
export function manage(w: World, e: Enemy, nx: number, ny: number, d: number, direct: boolean, dt: number): 'held' | 'own' | 'free' {
  const way = e.way, m = e.def.manner;
  if (!way || !m) return 'free';
  way.steer = undefined;
  way.bowled = undefined;
  way.over = false;
  if (!way.stack) e.def.attack = way.main;
  if (e.elite) return 'free';
  switch (m.kind) {
    case 'totem': {
      if (way.stack) { e.def.attack = tall(m, way.stack.length + 1); return 'own'; }
      if (way.rest > 0 || !direct || d < m.near || d > m.far || e.state !== 'approach') return 'free';
      const pals = w.enemies.filter((o) => o !== e && o.alive && o.kind === e.kind && o.pack === e.pack && o.state === 'approach' && !o.elite && !o.hidden && o.way && !o.way.on && !o.way.stack && exact.hypot(o.x - e.x, o.y - e.y) < m.gather)
        .sort((a, b) => exact.hypot(a.x - e.x, a.y - e.y) - exact.hypot(b.x - e.x, b.y - e.y)).slice(0, m.size - 1);
      if (pals.length < 2) { way.rest = 0.5; return 'free'; }
      way.stack = pals;
      pals.forEach((o, i) => { o.way!.on = e; o.way!.tier = i + 1; o.way!.climb = -i * 0.45; o.def.attack = o.way!.main; });
      e.def.attack = tall(m, pals.length + 1);
      // Le temps que tout le monde grimpe.
      e.cooldown = Math.max(e.cooldown, 0.6 + pals.length * 0.2);
      say(w, 'stack', e);
      return 'own';
    }
    case 'roll': {
      if (!direct) { way.heading = undefined; way.pace = 1; return 'free'; }
      const to = exact.atan2(ny, nx);
      way.heading ??= to;
      // Lancée, elle ne tourne presque plus quand elle passe près du héros.
      const off = exact.atan2(exact.sin(to - way.heading), exact.cos(to - way.heading)), grip = e.cooldown > 0.35 && d < 170 ? 0.15 : 1;
      way.heading += Math.max(-1, Math.min(1, off * 4)) * m.turn * grip * dt;
      way.pace = Math.min(m.speed, way.pace + dt * 1.6);
      swell(e, m, way.grown + dt / m.ripe);
      way.steer = { x: exact.cos(way.heading), y: exact.sin(way.heading), speed: way.pace };
      const a = way.main, s = e.moves && e.def.second!;
      if (a.kind !== 'charge' || (s && e.moves!.wait <= 0 && d >= s.near && d <= s.far)) return 'free';
      // Plus elle est grosse, plus le couloir est large.
      e.def.attack = { ...a, width: Math.round(a.width * (1 + way.grown * m.swell)), damage: a.damage * (1 + way.grown * 0.35) };
      return 'own';
    }
    case 'ring': return ring(w, e, way, m, nx, ny, d, direct, dt);
    case 'shell': {
      if (way.shell !== undefined) {
        way.shell -= dt;
        if (way.shell > 0) return 'held';
        // Il ressort en tirant.
        way.shell = undefined;
        way.rest = m.every;
        e.cooldown = 0;
        if (e.moves) e.moves.wait = 0;
        return 'free';
      }
      if (!direct || d > m.within || way.rest > 0) return 'free';
      way.shell = m.seconds;
      say(w, 'shut', e);
      return 'held';
    }
    case 'statue': {
      const h = w.hero, seen = direct && d < 520 && exact.cos(h.aim) * -nx + exact.sin(h.aim) * -ny > m.cone;
      way.stared = seen ? way.stared + dt : Math.max(0, way.stared - dt * 2);
      way.still = seen && way.stared < m.patience;
      if (way.still) {
        // Sous le regard, il fait semblant de rien, sauf si on vient à portée.
        const a = e.def.attack;
        return d <= a.triggerRange ? 'free' : 'held';
      }
      if (!seen && direct && d > e.def.radius + 30) way.steer = { x: nx, y: ny, speed: m.speed };
      return 'free';
    }
    case 'convoy': {
      const file = w.enemies.filter((o) => o.alive && o.kind === e.kind && o.pack === e.pack && !o.elite && !o.hidden && o.state !== 'sleep' && exact.hypot(o.x - e.x, o.y - e.y) < 420), i = file.indexOf(e);
      if (file.length < 2 || !direct) return 'free';
      if (i > 0) {
        // Dans les pas de celui de devant.
        const o = file[i - 1]!, a = o.way!.heading ?? o.angle, x = o.x - exact.cos(a) * m.gap - e.x, y = o.y - exact.sin(a) * m.gap - e.y, l = exact.hypot(x, y) || 1;
        way.heading = l > 6 ? exact.atan2(y, x) : a;
        way.steer = { x: x / l, y: y / l, speed: Math.min(m.speed * 1.35, l / 14) };
        e.cooldown = Math.max(e.cooldown, 0.3);
        return 'own';
      }
      // Le premier glisse en grands virages autour du héros.
      const to = exact.atan2(ny, nx) + (d < 230 ? (e.id % 2 ? 1.5 : -1.5) : (e.id % 2 ? 0.5 : -0.5));
      way.heading ??= to;
      way.heading += Math.max(-1, Math.min(1, exact.atan2(exact.sin(to - way.heading), exact.cos(to - way.heading)) * 4)) * m.turn * dt;
      way.steer = { x: exact.cos(way.heading), y: exact.sin(way.heading), speed: m.speed };
      const a = way.main;
      if (e.cooldown <= 0 && d <= a.triggerRange && !way.queue) {
        // Chacun chargera à son tour, sur le héros tel qu'il sera à ce moment-là.
        way.queue = file.slice(1, 4).map((who, k) => ({ at: (k + 1) * m.beat, who, angle: null }));
        return 'own';
      }
      return e.moves && e.moves.wait <= 0 ? 'free' : 'own';
    }
    case 'decoys': {
      if (way.fake !== undefined) {
        // Un faux ne fait que courir autour.
        const side = e.id % 2 ? 1 : -1, close = d > 190 ? 0.6 : -0.4;
        way.steer = { x: -ny * side + nx * close, y: nx * side + ny * close, speed: 1.5 };
        e.cooldown = 9;
        return 'own';
      }
      if (way.rest > 0 || d > m.within || !direct) return 'free';
      way.rest = m.every;
      const turn = exact.atan2(-ny, -nx), spots = Array.from({ length: m.count + 1 }, (_, i) => { const a = turn + (i - m.count / 2) * 0.75; return { x: w.hero.x + exact.cos(a) * Math.max(d, 130), y: w.hero.y + exact.sin(a) * Math.max(d, 130) }; }).filter((p) => w.isFree(p.x, p.y, e.def.radius) && (!w.zone || w.zone.map.clear(e.x, e.y, p.x, p.y)));
      if (spots.length < 2) return 'free';
      say(w, 'puff', e);
      const mine = w.rng.int(0, spots.length - 1);
      for (const [i, p] of spots.entries()) {
        if (i === mine) { e.x = e.px = p.x; e.y = e.py = p.y; continue; }
        const o = w.spawn(e.kind, p.x, p.y);
        o.def = { ...o.def, life: 1, armour: 0, xp: 0, loot: 0 };
        o.life = 1;
        o.way!.fake = m.seconds;
        Object.assign(o, { mother: e.id, pack: e.pack, homeX: e.homeX, homeY: e.homeY, moves: undefined });
        w.events.push({ type: 'antic', what: 'puff', x: p.x, y: p.y, id: o.id });
      }
      return 'held';
    }
    case 'mole': {
      way.steer = { x: 0, y: 0, speed: 0 };
      if (way.rest > 0 && direct && d < m.far * 1.5) return 'free';
      if (way.rest > 0) { way.steer = undefined; return 'free'; }
      // Un trou en vue du héros, pas trop près de lui.
      for (let i = 0; i < 12; i++) {
        const a = w.rng.range(0, Math.PI * 2), far = w.rng.range(m.near, m.far), x = w.hero.x + exact.cos(a) * far, y = w.hero.y + exact.sin(a) * far;
        if (!w.isFree(x, y, e.def.radius + 6) || (w.zone && !w.zone.map.clear(x, y, w.hero.x, w.hero.y, 20))) continue;
        say(w, 'dig', e);
        e.x = e.px = x; e.y = e.py = y;
        way.under = m.under;
        return 'held';
      }
      way.rest = 1;
      return 'free';
    }
    case 'soar': {
      if (way.tired !== undefined) {
        if ((way.tired -= dt) > 0) return 'held';
        way.tired = undefined;
        way.rest = m.every;
      }
      if (way.rest <= 0) { way.tired = m.land; e.dazed = m.land; say(w, 'land', e); return 'held'; }
      if (!direct || d > m.radius * 1.8) return 'free';
      const side = e.id % 2 ? 1 : -1, close = Math.max(-1, Math.min(1, (d - m.radius) / 60)), x = -ny * side + nx * close, y = nx * side + ny * close, l = exact.hypot(x, y) || 1;
      way.steer = { x: x / l, y: y / l, speed: m.speed };
      return 'free';
    }
    case 'arc': {
      if (way.tired !== undefined) {
        if ((way.tired -= dt) > 0) return 'held';
        way.tired = undefined;
      }
      if (way.rest > 0 || !direct || d > m.reach * 1.3) return 'free';
      const pal = w.enemies.find((o) => o !== e && o.alive && o.kind === e.kind && !o.elite && !o.hidden && o.state === 'approach' && o.way && o.way.rest <= 0 && exact.hypot(o.x - e.x, o.y - e.y) < m.reach && exact.hypot(o.x - e.x, o.y - e.y) > 90 && (!w.zone || w.zone.map.clear(e.x, e.y, o.x, o.y)));
      if (!pal) return 'free';
      for (const o of [e, pal]) { o.way!.rest = m.every; o.way!.tired = m.attack.telegraph + m.live; o.cooldown = Math.max(o.cooldown, m.attack.telegraph + m.live + 0.4); }
      const t = m.attack.telegraph;
      w.hazards.push({ x: e.x, y: e.y, t, telegraph: t, radius: 0, inner: 0, damage: m.attack.damage, type: m.attack.type, arc: { x: pal.x, y: pal.y, width: m.width, left: m.live, from: e, to: pal } });
      w.events.push({ type: 'telegraph', x: (e.x + pal.x) / 2, y: (e.y + pal.y) / 2 });
      return 'free';
    }
    case 'wall': {
      if (way.cracked) way.steer = direct && d > e.def.radius + 60 ? { x: nx, y: ny, speed: m.speed } : undefined;
      return 'free';
    }
    case 'cover': {
      const h = w.hero;
      let best: Enemy | null = null;
      for (const o of w.enemies) if (o !== e && o.alive && o.kind !== e.kind && !o.way?.on && !o.hidden && o.state !== 'sleep' && exact.hypot(o.x - e.x, o.y - e.y) < 420 && (!best || o.def.radius > best.def.radius)) best = o;
      if (!best || !direct) return 'free';
      const x = best.x - h.x, y = best.y - h.y, l = exact.hypot(x, y) || 1, far = best.def.radius + 48, gx = best.x + (x / l) * far - e.x, gy = best.y + (y / l) * far - e.y, g = exact.hypot(gx, gy) || 1;
      way.steer = { x: gx / g, y: gy / g, speed: Math.min(m.speed, g / 25) };
      return 'free';
    }
    default: return 'free';
  }
}

/** La tour s'abat d'autant plus loin qu'elle est haute. */
const tall = (m: Extract<NonNullable<Enemy['def']['manner']>, { kind: 'totem' }>, floors: number): AttackDef => {
  const a = m.attack;
  return a.kind === 'timber' ? { ...a, length: 40 + m.floor * floors, triggerRange: m.floor * floors } : a;
};

/** La boule grossit ou rapetisse. */
function swell(e: Enemy, m: { swell: number }, to: number): void {
  e.way!.grown = Math.max(0, Math.min(1, to));
  e.def.radius = e.way!.girth * (1 + e.way!.grown * m.swell * 0.6);
}

/** Les crabes se répartissent en cercle, puis pincent par paires, face à face, en faisant le tour. Ensuite ils soufflent. */
function ring(w: World, e: Enemy, way: Way, m: Extract<NonNullable<Enemy['def']['manner']>, { kind: 'ring' }>, nx: number, ny: number, d: number, direct: boolean, dt: number): 'held' | 'own' | 'free' {
  if (way.tired !== undefined) {
    if ((way.tired -= dt) > 0) return 'held';
    way.tired = undefined;
  }
  const h = w.hero;
  if (!direct || d > m.radius * 2.2) return 'free';
  const pals = w.enemies.filter((o) => o.alive && o.kind === e.kind && o.pack === e.pack && !o.elite && !o.hidden && o.state !== 'sleep' && exact.hypot(o.x - h.x, o.y - h.y) < m.radius * 2.2);
  if (pals.length < 3) return 'free';
  const at = (o: Enemy) => exact.atan2(o.y - h.y, o.x - h.x), mine = at(e), full = Math.PI * 2;
  if (!pals.some((o) => o.way!.queue) && pals[0] === e && way.rest <= 0) {
    // Le premier donne le signal.
    const ready = pals.filter((o) => o.state === 'approach' && exact.hypot(o.x - h.x, o.y - h.y) < m.radius * 1.4).sort((a, b) => at(a) - at(b)), half = Math.floor(ready.length / 2);
    // Il attend que le cercle soit bien fermé, mais pas indéfiniment.
    const open = ready.some((o, i) => (at(ready[(i + 1) % ready.length]!) - at(o) + full) % full > 2.2);
    if (ready.length < 3 || (open && way.rest > -2.5)) { if (ready.length < 3) way.rest = 0.3; }
    else {
      const pairs = Math.min(m.pairs, Math.max(1, half));
      way.queue = [];
      for (let i = 0; i < pairs; i++) for (const who of [ready[i]!, ready[(i + half) % ready.length]!]) if (!way.queue.some((q) => q.who === who)) way.queue.push({ at: i * m.beat + 0.02, who, angle: null });
      const last = pairs * m.beat + m.attack.telegraph;
      for (const o of pals) { o.way!.rest = m.every + last; o.cooldown = Math.max(o.cooldown, last); w.delay(last + 0.35, 'ring', () => { if (o.alive && o.state !== 'windup') { o.way!.tired = m.rest; o.dazed = m.rest; } }); }
      say(w, 'ring', e);
    }
  }
  // S'écarte de ses voisins, à droite comme à gauche, et tourne avec tout le monde.
  let ahead = full, behind = full;
  for (const o of pals) if (o !== e) { const g = (at(o) - mine + full * 2) % full; ahead = Math.min(ahead, g); behind = Math.min(behind, full - g); }
  const spin = (e.pack % 2 ? 0.35 : -0.35) + Math.max(-1, Math.min(1, (ahead - behind) * 1.5));
  // Il ne recule que pour regagner sa place après avoir pincé : il ne faut pas avoir à lui courir après.
  const close = Math.max(way.back ? -0.8 : -0.12, Math.min(1, (d - m.radius) / 40));
  const x = ny * spin + nx * close, y = -nx * spin + ny * close, l = exact.hypot(x, y);
  way.steer = l > 0.08 ? { x: x / l, y: y / l, speed: m.speed * Math.min(1, l) } : { x: 0, y: 0, speed: 0 };
  return 'own';
}

/** Part des dégâts arrêtée par sa façon de se tenir. */
export function guarded(e: Enemy, nx: number, ny: number): number {
  const m = e.def.manner, way = e.way;
  if (!way || e.elite) return 0;
  if (m?.kind === 'shell') return way.shell ? m.guard : 0;
  return m?.kind === 'wall' && !way.cracked && way.face !== undefined && e.state !== 'stagger' && -nx * exact.cos(way.face) - ny * exact.sin(way.face) > 0.35 ? m.guard : 0;
}

/** Sa charge est finie : il se retourne tout seul s'il a manqué son coup, et une boule repart sur sa lancée. */
export function landed(w: World, e: Enemy, crashed: boolean): void {
  const way = e.way, m = e.def.manner;
  if (!way || !m || e.elite) return;
  if (m.kind === 'roll') {
    way.heading = e.angle; way.pace = m.speed;
    if (crashed) { swell(e, m, 0); e.dazed = e.t; say(w, 'thud', e); }
  }
  if (m.kind === 'tumble' && !e.struck && e.def.attack === way.main) { daze(e, Math.max(m.seconds, crashed ? e.t : 0)); way.over = true; say(w, 'tumble', e); }
}

/** Il vient d'être vaincu. */
export function fallen(w: World, e: Enemy): void {
  const m = e.def.manner;
  if (m?.kind !== 'gas' || e.elite) return;
  const a = m.attack, { x, y } = e;
  w.hazards.push({ x, y, t: a.telegraph, telegraph: a.telegraph, radius: a.radius, inner: 0, damage: a.damage, type: a.type });
  w.events.push({ type: 'telegraph', x, y });
  w.delay(a.telegraph, 'gaz', () => {
    say(w, 'gas', e);
    for (const o of [...w.enemies]) if (o.alive && !o.boss && !o.elite && !o.treasure && o.state !== 'sleep' && exact.hypot(o.x - x, o.y - y) < a.radius + o.def.radius) w.harm(o, o.def.life * m.share, 'poison');
  });
}

/** Il vient d'encaisser un coup, et il est encore debout. */
export function jostled(w: World, e: Enemy, heavy: boolean, nx: number, ny: number): void {
  const way = e.way, m = e.def.manner;
  if (!way || !m || e.elite) return;
  if (heavy && (way.stack || way.on)) { topple(w, way.on ?? e); return; }
  if (way.stack) {
    // Un petit coup décroche celui du dessus. Tous reçoivent le même coup : un seul compte.
    const o = way.stack.pop()!;
    o.way!.on = o.way!.tier = undefined;
    o.x = e.x + nx * 46; o.y = e.y + ny * 46; o.px = o.x; o.py = o.y;
    w.collide(o, o.def.radius);
    o.way!.rest = 5;
    daze(o, 0.9);
    say(w, 'puff', o);
    if (way.stack.length === 0) { way.stack = undefined; way.rest = 5; if (e.state === 'windup') { e.state = 'stagger'; e.t = 0.4; } e.def.attack = way.main; }
    return;
  }
  if (m.kind === 'roll') { swell(e, m, way.grown - (heavy ? 1 : 0.4)); if (e.state === 'stagger') way.heading = exact.atan2(ny, nx); }
  if (m.kind === 'soar' && heavy && way.tired === undefined) way.rest = 0;
  if (m.kind === 'wall' && heavy && !way.cracked) { way.cracked = true; daze(e, 1); say(w, 'crack', e); }
  if (m.kind === 'seeds' && way.rest <= 0) {
    way.rest = m.every;
    const turn = w.rng.range(0, Math.PI * 2);
    for (let i = 0; i < m.count; i++) {
      const a = turn + (i / m.count) * Math.PI * 2, x = e.x + exact.cos(a) * m.spread, y = e.y + exact.sin(a) * m.spread;
      if (w.isFree(x, y, 10)) w.hazards.push({ x, y, t: m.attack.telegraph + i * 0.12, telegraph: m.attack.telegraph, radius: m.attack.radius, inner: 0, damage: m.attack.damage, type: m.attack.type });
    }
    w.events.push({ type: 'telegraph', x: e.x, y: e.y });
  }
  const kicked = (m.kind === 'shell' && way.shell !== undefined) || (m.kind === 'balloon' && heavy && way.rest <= 0);
  if (kicked && !way.kick) {
    way.shell = undefined;
    way.rest = m.every;
    way.kick = { vx: nx * m.kick, vy: ny * m.kick, t: m.time, hit: new Set() };
    e.state = 'approach'; e.vx = e.vy = 0;
    say(w, 'kick', e);
  }
  if (m.kind === 'shed' && !way.shed && e.life <= e.def.life * m.at) {
    // Sa boule du bas s'en va vivre sa vie ; ce qui reste court et tape vite.
    way.shed = true;
    const quick = (a: AttackDef): AttackDef => ({ ...a, telegraph: a.telegraph * m.quick, recover: a.recover * m.quick, ...('damage' in a && { damage: a.damage * m.quick }) }) as AttackDef;
    way.main = quick(way.main);
    e.def = { ...e.def, attack: way.main, speed: e.def.speed * m.speed, steadfast: false, splits: e.def.splits && { ...e.def.splits, count: e.def.splits.count - 1 } };
    const o = w.spawn(m.monster, e.x - nx * 20, e.y - ny * 20);
    Object.assign(o, { pack: e.pack, homeX: e.homeX, homeY: e.homeY, vx: -ny * 420, vy: nx * 420, cooldown: 1 });
    w.collide(o, o.def.radius);
    e.state = 'stagger'; e.t = 0.6;
    say(w, 'shed', e);
  }
}

/** Balayage : les tirs annoncés partent l'un après l'autre. Vrai quand c'est fini. */
export function sweep(w: World, e: Enemy, lanes: number[], dt: number): boolean {
  const a = e.def.attack;
  if (a.kind !== 'shoot' || !a.sweep || !e.way) return true;
  e.t -= dt;
  const due = Math.min(lanes.length, Math.floor((1 - Math.max(0, e.t) / a.sweep) * (lanes.length - 1) + 1));
  while ((e.way.shots ?? 0) < due) {
    w.fireProjectile(e.x, e.y, lanes[e.way.shots ?? 0]!, a.speed, a.range / a.speed, { owner: 'enemy', radius: a.radius, damage: a.damage, type: a.type });
    e.way.shots = (e.way.shots ?? 0) + 1;
    w.events.push({ type: 'shoot', x: e.x, y: e.y });
  }
  if (e.t > 0) return false;
  // Surchauffe : il fume, sans défense.
  e.dazed = a.recover;
  say(w, 'smoke', e);
  return true;
}
