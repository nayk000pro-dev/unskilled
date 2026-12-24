import { salvage } from '../src/core/crafting';
import type { Character } from '../src/core/items';
import { sheltered } from '../src/core/boss';
import { altarMood, stands } from '../src/core/events';
import { onCourt } from '../src/core/shore';
import { flip, quiet, wareNear } from '../src/core/secrets';
import { shaded } from '../src/core/summer';
import { warmth } from '../src/core/winter';
import { IDLE, type Commands } from '../src/core/types';
import { World } from '../src/core/world';
import { generateLair, generateZone, stageAt, stretchAt } from '../src/core/zone';
import { DATA } from '../src/data';
import type { StatId } from '../src/data/schemas';

/** Joueur automatique correct sans être brillant : il sort des zones annoncées et suit son chemin. */
export function playZone(seed: number, level: number, character: Character, maxSeconds = 900, boss = false, risk = false, miss = 0, wagers = false, secrets = false, given?: () => World) {
  const region = stretchAt(DATA, level).zone;
  const make = () => (given ? given().zone! : boss ? generateLair(DATA, region, seed, level) : generateZone(DATA, region, seed, level, risk));
  const w = given?.() ?? new World(DATA, seed, { zone: make(), level, character }), zone = w.zone!;
  const nav = make().map;
  let bossSeconds = 0, stuck = 0, seenX = 0, seenY = 0;
  let deaths = 0, hurt = 0, fights = 0, engaged = 0;
  const used: Record<string, number> = {}, seen: Record<string, number> = {};
  const h = w.hero;
  const goals = () => {
    const rest = zone.rooms.map((r, i) => {
      // Certaines salles ont une haie en leur milieu : on vise juste à côté.
      const p = { i, x: (r.gx + 0.5) * zone.roomSize, y: (r.gy + 0.5) * zone.roomSize, k: r.kind };
      const { x, y } = p;
      while (nav.solidAt(p.x, p.y) && p.y < y + zone.roomSize / 2) p.y += 62;
      for (let k = 0; nav.solidAt(p.x, p.y) && k < 80; k++) { p.x = x + Math.cos(k * 0.785) * 62 * (1 + Math.floor(k / 8)); p.y = y + Math.sin(k * 0.785) * 62 * (1 + Math.floor(k / 8)); }
      return p;
    })
      .filter((r) => !w.visited.has(r.i) && r.k !== 'exit').sort((a, b) => a.i - b.i);
    if (wagers && w.race?.state === 'running') return w.race.end;
    if (wagers && w.camp?.state === 'running') return w.camp;
    if (wagers && w.cart?.state === 'running') return w.cart;
    if (wagers && w.hunt?.state === 'running') return w.hunt.spots.filter((s) => s.state === 'open').sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0]!;
    const known = (p: { x: number; y: number }) => w.visited.has(zone.rooms.findIndex((r) => r.gx === Math.floor(p.x / zone.roomSize) && r.gy === Math.floor(p.y / zone.roomSize)));
    const altar = wagers ? stands(w).find((s) => s.state === 'open' && known(s) && altarMood(w, s) !== 'poor') ?? null : null;
    if (wagers && !altar && w.ball && known(w.ball) && zone.map.distanceAt(w.ball.x, w.ball.y) < 40) return w.ball;
    if (altar) {
      const cell = (v: number) => Math.floor(v / zone.roomSize);
      const guard = w.enemies.find((e) => !e.treasure && cell(e.x) === cell(altar.x) && cell(e.y) === cell(altar.y));
      return guard ?? altar;
    }
    // Chercheur de secrets : une fois la salle vide, il casse la haie, entre, et joue le carillon sans se tromper.
    const { hideout: den, riddle: rid } = w;
    if (den?.open && nav.isSolid(den.door.tx, den.door.ty)) { for (const c of den.cells) nav.set(c.tx, c.ty, false); nav.refresh(); }
    if (secrets && den && !den.taken && !den.spoiled && known({ x: den.door.x + (den.door.x - den.x) * 0.16, y: den.door.y + (den.door.y - den.y) * 0.16 })) {
      if (!den.open) return den.door;
      if (den.kind === 'vitrine') return den.wares[0]!;
      return den;
    }
    if (secrets && rid && (rid.state === 'idle' || rid.state === 'play' || rid.state === 'listen') && known(rid) && quiet(w, rid)) {
      if (rid.kind === 'intrus') return rid.spots[rid.odd]!;
      if (rid.kind === 'bonneteau') return rid.state === 'listen' ? rid.spots[rid.pots[rid.odd]!]! : rid;
      if (rid.kind === 'lanternes') for (let m = 1; m < 32; m++) { const hits = [0, 1, 2, 3, 4].filter((k) => m & (1 << k)); if (hits.reduce(flip, rid.lit).every((v) => v === 1)) return rid.spots[hits[0]!]!; }
      if (rid.kind === 'paires') { const open = rid.up.findIndex((u, k) => u && !rid.paired[k]); return rid.show > 0 ? rid : rid.spots[rid.code!.findIndex((c, k) => !rid.up[k] && (open < 0 || c === rid.code![open]))]!; }
      return rid.state === 'listen' ? rid.spots[rid.melody[rid.at]!]! : rid;
    }
    const chest = zone.chests.find((_, i) => !w.openedChests.has(i));
    return rest[0] ?? chest ?? (w.boss ? { x: w.boss.x, y: w.boss.y } : zone.exit);
  };
  let last: string | null = null;
  // Part des attaques annoncées qu'il ne voit pas venir : un vrai joueur n'esquive pas tout.
  const blind = (id: number, i: number) => miss > 0 && ((id * 7919 + Math.floor(i / 90) * 104729) % 1000) / 1000 < miss;
  for (let i = 0; i < maxSeconds * 60 && !w.finished; i++) {
    const foes = w.enemies.filter((e) => e.state !== 'sleep');
    if (foes.length) { fights++; engaged += foes.length; }
    const match = wagers && w.match?.state === 'running' ? w.match : null;
    const racing = wagers && (w.race?.state === 'running' || match !== null);
    const near = racing ? undefined : foes.filter((e) => (['aventurier', 'briselame', 'faucheuse'].includes(character.hero.id) ? zone.map.clear(h.x, h.y, e.x, e.y, 10) : zone.map.sees(h.x, h.y, e.x, e.y))).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0];
    const cmd: Commands = { ...IDLE, slots: [false, false, false, false, false] };
    const slots = cmd.slots as boolean[];
    let mx = 0, my = 0;
    if (near) {
      const dx = near.x - h.x, dy = near.y - h.y, d = Math.hypot(dx, dy) || 1;
      cmd.aimX = near.x; cmd.aimY = near.y;
      if (character.hero.id === 'encriere') {
        // Elle reste loin, prépare le terrain sous l'ennemi, puis le raye.
        const turn = Math.floor(i / 180) % 2 ? 1 : -1;
        const back = d < 160 ? -1 : d > 290 ? 1 : 0;
        mx = (dx / d) * back + (-dy / d) * turn * 0.5; my = (dy / d) * back + (dx / d) * turn * 0.5;
        if (!zone.map.clear(h.x, h.y, h.x + mx * 60, h.y + my * 60, 16)) { mx = (-dy / d) * -turn; my = (dx / d) * -turn; }
        const pack = foes.filter((e) => Math.hypot(e.x - near.x, e.y - near.y) < 130).length;
        cmd.attack = d < 380;
        if (i % 8 === 0) {
          const ready = (id: string) => (h.cooldowns[id] ?? 0) <= 0;
          const zones = w.runes.filter((r) => Math.hypot(r.x - near.x, r.y - near.y) < 150).length + w.storms.filter((s) => Math.hypot(s.x - near.x, s.y - near.y) < 100).length;
          if (d < 100 && ready('saut_page')) slots[4] = true;
          else if (w.minions.length < (character.has('inkPack') ? 3 : 2) && ready('gribouillis') && h.mana > 14) slots[2] = true;
          else if (zones >= 1 && h.fury > 25 && ready('rature') && d < 360) slots[3] = true;
          else if (ready('flaque') && h.mana > 25 && (pack >= 2 || near.elite)) slots[1] = true;
          else if (ready('rune') && h.mana > 18 && (pack >= 2 || near.elite)) slots[0] = true;
        }
      } else if (character.hero.id === 'faucheuse') {
        // Elle garde l'ennemi au bout de sa lame, marque, puis récolte.
        const turn = Math.floor(i / 160) % 2 ? 1 : -1, reach = 98 + near.def.radius * 0.5;
        const back = d < reach - 18 ? -0.8 : d > reach + 14 ? 1 : 0;
        mx = (dx / d) * back + (back === 1 ? 0 : (-dy / d) * turn * 0.35); my = (dy / d) * back + (back === 1 ? 0 : (dx / d) * turn * 0.35);
        if (!zone.map.clear(h.x, h.y, h.x + mx * 60, h.y + my * 60, 16)) { mx = (dx / d) * (d > 60 ? 1 : 0); my = (dy / d) * (d > 60 ? 1 : 0); }
        cmd.attack = d < reach + 34;
        if (i % 8 === 0) {
          const ready = (id: string) => (h.cooldowns[id] ?? 0) <= 0;
          const within = (r: number) => foes.filter((e) => Math.hypot(e.x - h.x, e.y - h.y) < r);
          const shades = within(270).reduce((a, e) => a + (e.shade?.n ?? 0), 0);
          if (d < 60 && ready('pas_ombre') && h.mana > 10) slots[4] = true;
          else if (shades >= (near.elite ? 3 : 4) && ready('recolte') && h.fury > 25) slots[2] = true;
          else if (within(170).length >= 3 && ready('ronde') && h.fury > 55 && !w.shadow.dance) slots[3] = true;
          else if (d > 120 && d < 260 && ready('main_ombre') && h.mana > 14) slots[1] = true;
          else if (d < 280 && ready('faux_volante') && h.mana > 14) slots[0] = true;
        }
      } else if (character.hero.id === 'tisse_vent') {
        // Elle tourne autour de sa cible sans la laisser approcher, et tire dès qu'elle la voit.
        const turn = Math.floor(i / 150) % 2 ? 1 : -1;
        const back = d < 170 ? -1 : d > 280 ? 1 : 0;
        mx = (dx / d) * back + (-dy / d) * turn * 0.7; my = (dy / d) * back + (dx / d) * turn * 0.7;
        if (!zone.map.clear(h.x, h.y, h.x + mx * 60, h.y + my * 60, 16)) { mx = (-dy / d) * -turn; my = (dx / d) * -turn; }
        const pack = foes.filter((e) => Math.hypot(e.x - near.x, e.y - near.y) < 110).length;
        cmd.attack = d < 400;
        if (i % 8 === 0) {
          const ready = (id: string) => (h.cooldowns[id] ?? 0) <= 0;
          if (d < 110 && ready('pas_de_brise')) slots[4] = true;
          else if (pack >= 3 && h.fury > 40) slots[3] = true;
          else if (h.fury > 70) slots[1] = true;
          else if (d < 300 && ready('volee') && pack >= 2) slots[0] = true;
          else if (d < 230 && ready('piege') && h.mana > 25) slots[2] = true;
        }
      } else if (d > near.def.radius + 50) { mx = dx / d; my = dy / d; } else cmd.attack = true;
      const close = character.hero.id !== 'briselame' ? 0 : foes.filter((e) => Math.hypot(e.x - h.x, e.y - h.y) < 110).length;
      if (i % 8 === 0) {
        // Avec une spécialisation, il joue sa voie : garder la Fureur, ou faire éclater ses fissures.
        if (w.fissures.length >= 3 && close >= 1) slots[(h.cooldowns.enclume ?? 0) > 0 ? 4 : 3] = true;
        else if (h.unleashed > 0 ? close >= 2 : close >= 3 && h.fury > 50 && !character.has('unleash')) slots[2] = true;
        else if (close >= 2 && i % 16 === 0) slots[4] = true;
        else if (d > 120 && d < 260 && character.hero.id === 'briselame') slots[1] = true;
        else if (close >= 1 && i % 48 === 0 && w.fissures.length === 0) slots[3] = true;
        else if (close >= 1) slots[0] = true;
        else if (close >= 2) slots[3] = true;
      }
      if (h.attack?.skill === 'toupie' && close > (h.unleashed > 0 ? 1 : 0)) slots[2] = true;
    } else {
      const cool = h.heat > 0.8 || (h.sweaty && shaded(w, h)) ? (zone.shade ?? []).filter((s) => w.visited.has(zone.rooms.findIndex((r) => r.gx === Math.floor(s.x / zone.roomSize) && r.gy === Math.floor(s.y / zone.roomSize)))).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0] : undefined;
      const g = cool ?? goals();
      nav.flowTo(g.x, g.y);
      const n = Math.hypot(g.x - h.x, g.y - h.y) < 70 ? g : nav.next(h.x, h.y) ?? g;
      const rap = secrets && (g === w.hideout?.door || (g === w.hideout && w.hideout.kind === 'pinata') || w.riddle?.spots.includes(g as never)) && Math.hypot(g.x - h.x, g.y - h.y) < 75;
      const d = Math.hypot(n.x - h.x, n.y - h.y) || 1;
      mx = (n.x - h.x) / d; my = (n.y - h.y) / d;
      const ready = wagers && !racing ? stands(w).find((s) => altarMood(w, s) === 'ready') : undefined;
      if (rap) { mx = my = 0; cmd.aimX = g.x; cmd.aimY = g.y; cmd.attack = true; }
      if (secrets && w.hideout?.wares.includes(g as never) && wareNear(w) === g && altarMood(w, g as never) === 'ready') { mx = my = 0; cmd.attack = w.hideout.wares[0]!.armed; }
      if (secrets && (g === w.hideout || g === w.riddle) && Math.hypot(g.x - h.x, g.y - h.y) < 50) mx = my = 0;
      if (ready) { mx = my = 0; cmd.attack = ready.armed; }
      if (racing && !match && w.race!.count <= 0) { cmd.roll = true; const k = g === w.race!.end && Math.hypot(g.x - h.x, g.y - h.y) < 70; if (k) cmd.roll = false; }
      if (wagers && !racing && g === w.ball) { const k = Math.hypot(g.x - h.x, g.y - h.y); cmd.aimX = g.x; cmd.aimY = g.y; if (k < w.ball.r + 60) { mx = my = 0; cmd.attack = true; } }
      if (wagers && w.camp?.state === 'running' && Math.hypot(w.camp.x - h.x, w.camp.y - h.y) < 60) mx = my = 0;
    }
    if (wagers && w.cart?.state === 'running' && !near && Math.hypot(w.cart.x - h.x, w.cart.y - h.y) < 60) mx = my = 0;
    if (match) {
      // Il court sous le ballon et frappe, plus ou moins bien, vers un coin au hasard.
      const b = match.ball, back = onCourt(match.court, 85, 0), to = b?.by === 'seal' && b.t > 0.2 ? { x: b.toX, y: b.toY } : back, d = Math.hypot(to.x - h.x, to.y - h.y);
      mx = d > 12 ? (to.x - h.x) / d : 0; my = d > 12 ? (to.y - h.y) / d : 0;
      const luck = ((match.rally * 37 + match.mine * 11 + match.theirs * 53 + seed * 7) % 100) / 100, aim = onCourt(match.court, luck < 0.5 ? -150 : -50, luck * 100 % 2 < 1 ? 85 : -85);
      cmd.aimX = aim.x; cmd.aimY = aim.y; slots.fill(false); cmd.roll = false;
      cmd.attack = b?.by === 'seal' && b.time - b.t < 0.08 + luck * 0.3;
    }
    // Pendant le blizzard, il ne quitte pas la chaleur.
    if (wagers && w.camp?.state === 'running') { const dx = w.camp.x - h.x, dy = w.camp.y - h.y, k = Math.hypot(dx, dy); if (k > warmth(w, w.camp) * 0.75 && k > 60) { mx = dx / k; my = dy / k; } }
    // Esquive, avec un temps de réaction d'environ un quart de seconde.
    for (const e of foes) {
      if (blind(e.id, i)) continue;
      const a = e.def.attack;
      if (e.boss) {
        // Couloirs du boss : tirs en éventail et charges.
        const b = e.boss.attack && e.boss.def.attacks[e.boss.attack];
        if (b && (b.kind === 'skate' || b.kind === 'ricochet') && (e.state === 'windup' ? e.t < e.boss.telegraph - 0.25 : e.state === 'active')) {
          // Hors du prochain trait qui passe sur lui, sur le côté le plus proche.
          let from = { x: e.x, y: e.y };
          for (const to of e.boss.path) {
            const l = Math.hypot(to.x - from.x, to.y - from.y) || 1, c = (to.x - from.x) / l, s = (to.y - from.y) / l;
            const side = -s * (h.x - from.x) + c * (h.y - from.y), along = c * (h.x - from.x) + s * (h.y - from.y);
            from = to;
            if (along < -30 || along > l + 40 || Math.abs(side) > b.width / 2 + 14) continue;
            const k = side >= 0 ? 1 : -1; mx = -s * k; my = c * k; cmd.attack = false; slots.fill(false);
            if (e.state === 'active' || e.t < 0.15) cmd.roll = true;
            break;
          }
          continue;
        }
        const flying = b && b.kind === 'boomerang' && e.state === 'active';
        if (!b || (!flying && (e.state !== 'windup' || e.t > e.boss.telegraph - 0.25)) || (b.kind !== 'fan' && b.kind !== 'charge' && b.kind !== 'boomerang')) continue;
        const half = (b.kind === 'fan' ? b.radius : b.width / 2) + 18;
        for (const lane of e.boss.lanes) {
          const side = -Math.sin(lane) * (h.x - e.x) + Math.cos(lane) * (h.y - e.y);
          const along = Math.cos(lane) * (h.x - e.x) + Math.sin(lane) * (h.y - e.y);
          if (along > 0 && Math.abs(side) < half) { const s = side >= 0 ? 1 : -1; mx = -Math.sin(lane) * s; my = Math.cos(lane) * s; cmd.attack = false; slots.fill(false); if (e.t < 0.15 && !flying) cmd.roll = true; }
        }
        continue;
      }
      if (e.elite?.dash) {
        // Hors du trait qui passe sur lui, sur le côté le plus proche.
        if (e.state === 'windup' && e.t > a.telegraph - 0.25) continue;
        let from = e.elite.dash.from;
        for (const [n, to] of e.elite.dash.path.entries()) {
          const l = Math.hypot(to.x - from.x, to.y - from.y) || 1, c = (to.x - from.x) / l, s = (to.y - from.y) / l;
          const side = -s * (h.x - from.x) + c * (h.y - from.y), along = c * (h.x - from.x) + s * (h.y - from.y);
          from = to;
          if (n < e.elite.dash.leg || along < -30 || along > l + 40 || Math.abs(side) > 41) continue;
          const k = side >= 0 ? 1 : -1; mx = -s * k; my = c * k; cmd.attack = false; slots.fill(false);
          if (e.state === 'active' || e.t < 0.15) cmd.roll = true;
          break;
        }
        continue;
      }
      const leaping = a.kind === 'leap' && e.state === 'active';
      if (!leaping && (e.state !== 'windup' || a.kind === 'heal' || e.t > a.telegraph - 0.25)) continue;
      const round = a.kind === 'slam' || a.kind === 'lob' || a.kind === 'leap';
      const cx = round ? e.targetX : h.x, cy = round ? e.targetY : h.y;
      if (round && Math.hypot(h.x - cx, h.y - cy) < a.radius + 4) {
        const l = Math.hypot(h.x - cx, h.y - cy) || 1;
        mx = (h.x - cx) / l; my = (h.y - cy) / l; cmd.attack = false; slots.fill(false);
        if (e.t < 0.2) cmd.roll = true;
      } else if (!round) {
        const side = -Math.sin(e.angle) * (h.x - e.x) + Math.cos(e.angle) * (h.y - e.y);
        const along = Math.cos(e.angle) * (h.x - e.x) + Math.sin(e.angle) * (h.y - e.y);
        if (along > 0 && Math.abs(side) < 40) { const s = side >= 0 ? 1 : -1; mx = -Math.sin(e.angle) * s; my = Math.cos(e.angle) * s; }
      }
    }
    // Une bombe : il la renvoie s'il peut l'atteindre à temps, sinon il s'en éloigne.
    for (const b of w.bombs) {
      if (b.sent || b.air > 0 || b.t > b.telegraph - 0.3 || blind(b.id, i)) continue;
      const dx = h.x - b.x, dy = h.y - b.y, d = Math.hypot(dx, dy) || 1;
      if (d > b.radius + 6) continue;
      if (b.t > 0.7 && d < 90 && b.id % 2) { cmd.aimX = b.x; cmd.aimY = b.y; cmd.attack = true; mx = my = 0; continue; }
      mx = dx / d; my = dy / d; cmd.attack = false; slots.fill(false);
      if (b.t < 0.2) cmd.roll = true;
    }
    for (const z of w.hazards) {
      if (blind(Math.round(z.x + z.y), i)) continue;
      if (z.t > z.telegraph - 0.25) continue;
      if (z.still) continue;
      if (z.blaze) {
        // Sous le parasol le plus proche.
        if (shaded(w, h)) { mx = my = 0; continue; }
        const s = [...(w.zone?.shade ?? []), ...w.slush].sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0];
        if (s) { const l = Math.hypot(s.x - h.x, s.y - h.y) || 1; mx = (s.x - h.x) / l; my = (s.y - h.y) / l; }
        cmd.attack = false; slots.fill(false);
        if (z.t < 0.12) cmd.roll = true;
        continue;
      }
      if (z.screened) {
        // Vers l'abri le plus proche, derrière un rocher ; sinon, une roulade au dernier moment.
        if (sheltered(w.obstacles, z.x, z.y, h)) { mx = my = 0; continue; }
        const spots = w.obstacles.map((o) => { const l = Math.hypot(o.x - z.x, o.y - z.y) || 1; return { x: o.x + ((o.x - z.x) / l) * (o.r + 34), y: o.y + ((o.y - z.y) / l) * (o.r + 34) }; }).filter((s) => !zone.map.solidAt(s.x, s.y)).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y));
        const s = spots[0];
        if (s) { const l = Math.hypot(s.x - h.x, s.y - h.y) || 1; mx = (s.x - h.x) / l; my = (s.y - h.y) / l; }
        cmd.attack = false; slots.fill(false);
        if (z.t < 0.12) cmd.roll = true;
        continue;
      }
      const dx = h.x - z.x, dy = h.y - z.y, d = Math.hypot(dx, dy) || 1;
      if (d > z.radius + 6 || d < z.inner - 6) continue;
      // Vers le bord le plus proche : dehors, ou au centre d'un anneau.
      const out = z.inner > 0 && d - z.inner < z.radius - d ? -1 : 1;
      mx = (dx / d) * out; my = (dy / d) * out; cmd.attack = false; slots.fill(false);
      if (z.t < 0.2) cmd.roll = true;
    }
    // Un rouleau arrive : il sort de l'allée, du côté le plus proche.
    for (const g of w.gadgets) {
      if (!g.roll || !g.lane || g.roll.t > 1.05) continue;
      const l = g.lane, n = Math.hypot(l.toX - l.x, l.toY - l.y), c = (l.toX - l.x) / n, s = (l.toY - l.y) / n;
      const side = -s * (h.x - l.x) + c * (h.y - l.y), along = c * (h.x - l.x) + s * (h.y - l.y);
      if (Math.abs(side) > 62 || along < -40 || along > n + 40) continue;
      const k = side >= 0 ? 1 : -1; mx = -s * k; my = c * k; cmd.attack = false; slots.fill(false);
    }
    // « Soleil ! » : il se fige juste avant, et frappe encore si le boss est à portée.
    const still = w.hazards.find((z) => z.still && z.t < 0.12);
    // Coincé contre un rocher : il le contourne.
    if (i % 60 === 0) { stuck = Math.hypot(h.x - seenX, h.y - seenY) < 20 ? stuck + 1 : 0; seenX = h.x; seenY = h.y; }
    if (stuck > 0 && i % 60 < 30) { const s = stuck % 2 ? 1 : -1; [mx, my] = [-my * s, mx * s]; }
    if (still && !blind(Math.round(still.x + still.y), i)) { mx = my = 0; cmd.roll = false; slots.fill(false); }
    if (w.boss && w.boss.state !== 'sleep') bossSeconds += 1 / 60;
    cmd.moveX = mx; cmd.moveY = my;
    if (h.life < w.stats.life * 0.5 && i % 20 === 0) cmd.lifeFlask = true;
    if (h.mana < 15 && i % 20 === 0) cmd.manaFlask = true;
    w.step(cmd);
    if (h.attack && h.attack.skill !== last) used[h.attack.skill] = (used[h.attack.skill] ?? 0) + 1;
    last = h.attack?.skill ?? null;
    for (const e of w.events.splice(0)) {
      const label = 'what' in e ? `${e.type} ${e.what}` : e.type === 'drop' ? `drop ${e.rarity}` : e.type;
      seen[label] = (seen[label] ?? 0) + 1;
      if (e.type === 'hurt') hurt += e.amount;
      if (e.type === 'death') { deaths++; w.respawn(); }
    }
    // Met l'objet s'il améliore le héros.
    if (i % 60 === 0) {
      character.bag.forEach((item, k) => {
        if (!item) return;
        const score = (s: typeof character.stats) => s.life + s.armour * 0.5 + (s.fireResist + s.coldResist + s.lightningResist + s.poisonResist) * 25 + (s.cold + s.lightning + s.poison) * 80 + s.addedDamage * 6 + s.increasedDamage * 70 + s.attackSpeed * 90 + s.critChance * 60 + s.lifeOnKill * 5 + s.moveSpeed * 60 + s.lifeRegen * 6
          + s.barrier + s.dodge * 220 + s.leech * 900 + (s.bleed * s.critChance + s.execute * 0.35 + s.eliteDamage * 0.35 + s.momentum * 0.3) * 70 + s.thorns * 0.5 + s.cooldown * 40 + s.area * 40;
        if (score(character.preview(item)) > score(character.stats)) character.equip(k);
        else salvage(DATA, character, [k]);
      });
    }
  }
  return { finished: w.finished, seconds: Math.round(w.time), deaths, hurt, kills: w.kills, engaged: +(engaged / Math.max(1, fights)).toFixed(1), used, seen, bossSeconds: Math.round(bossSeconds), w };
}

/** Dépense les points et pose les gemmes sans grande réflexion, comme un premier personnage. */
export function develop(c: Character): void {
  const value = { life: 1, lifeRegen: 8, lifeOnKill: 5, mana: 0.2, manaRegen: 3, armour: 0.5, fireResist: 25, coldResist: 25, lightningResist: 25, poisonResist: 25, allResist: 100, cold: 80, lightning: 80, poison: 90, ailment: 20, addedDamage: 7, increasedDamage: 80, attackSpeed: 100, critChance: 80, critMultiplier: 20, furyGain: 20, area: 40, cooldown: 40, moveSpeed: 60 } as Partial<Record<StatId, number>>;
  const worth = (id: string) => c.tree.get(id)!.mods.reduce((a, m) => a + m.value * (value[m.stat] ?? 0), 0);
  // Un notable voisin attire vers lui.
  const score = (id: string) => worth(id) + Math.max(0, ...c.tree.get(id)!.links.filter((l) => !c.passives.has(l)).map(worth)) * 0.5;
  while (c.points > 0) {
    const best = [...c.tree.values()].filter((n) => c.canTake(n.id) && n.kind !== 'keystone').sort((a, b) => score(b.id) - score(a.id))[0];
    if (!best || !c.take(best.id)) break;
  }
  for (const skill of c.loadout.filter(Boolean)) {
    c.supports[skill]!.forEach((g, i) => {
      if (g) return;
      const gem = Object.keys(c.gems).find((id) => c.freeGems(id) > 0 && c.fits(id, skill) && !c.supports[skill]!.includes(id));
      if (gem) c.socket(skill, i, gem);
    });
  }
}

/** Enchaîne les étapes d'une partie neuve. */
export function playCampaign(seed: number, character: Character, stages: number, onStage?: (i: number) => void) {
  return Array.from({ length: stages }, (_, i) => {
    const { level, boss } = stageAt(i, DATA.zones.potager!.zonesPerBoss);
    const r = playZone(seed * 100 + i, level, character, 900, boss);
    onStage?.(i);
    develop(character);
    const gems = Object.values(character.gems).reduce((a, b) => a + b, 0);
    return { level, boss, seconds: r.seconds, bossSeconds: r.bossSeconds, deaths: r.deaths, hurt: r.hurt, kills: r.kills, hero: character.level, gems, seeds: character.seeds, finished: r.finished, life: character.stats.life };
  });
}
