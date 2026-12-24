import { altarMood, type Stand } from '../core/events';
import { diggable, scoops, signal } from '../core/shore';
import { wareNear } from '../core/secrets';
import type { World } from '../core/world';
import { DATA } from '../data';
import { fill, T } from '.';
import { baseName, itemName, materialsText, pieceText, statChanges, uniqueText } from './items';

/** Distance à laquelle l'offre se lit. */
const SIGHT = 280;
const percent = (v: number) => Math.round(v * 100);
const glass = () => ({ taken: percent(DATA.events.altar.wagers.verre.taken), dealt: percent(DATA.events.altar.wagers.verre.dealt) });

const hunted = (w: World) => w.enemies.some((e) => e.alive && e.state !== 'sleep' && Math.hypot(e.x - w.hero.x, e.y - w.hero.y) < 600);

function winterOffer(w: World, s: Stand, t: { name: string; offer: string; ask: string }, key: string, values: Record<string, number>) {
  const mood = altarMood(w, s);
  return { name: t.name, text: fill(t.offer, values), ask: mood === 'ready' ? fill(t.ask, { key }) : mood === 'busy' ? T.events.busy : T.events.near, ready: mood === 'ready' };
}

/** Marché de l'autel et ce qu'il faut faire pour l'accepter. Rien de loin, ni en plein combat. */
export function offerText(w: World, key: string): { name: string; text: string; ask: string; ready: boolean } | null {
  const h = w.hero, t = T.events, def = DATA.events.altar.wagers, near = (s: Stand | null) => s?.state === 'open' && Math.hypot(s.x - h.x, s.y - h.y) <= SIGHT;
  if (!h.dead && !hunted(w)) {
    const { camp, race } = DATA.events.winter;
    if (near(w.camp)) return winterOffer(w, w.camp!, t.camp, key, { s: camp.seconds, items: camp.prize.items + camp.prize.rare });
    const { cart, volley, hunt } = DATA.events.summer;
    if (near(w.cart)) return winterOffer(w, w.cart!, t.cart, key, { items: cart.prize.items + cart.prize.rare + 2 });
    if (near(w.match)) return winterOffer(w, w.match!, t.volley, key, { points: volley.points, items: volley.prize.items + volley.prize.rare, left: volley.tries - w.match!.tries });
    if (near(w.hunt)) return winterOffer(w, w.hunt!, t.hunt, key, { s: hunt.seconds });
    const hole = diggable(w)[0];
    if (hole) return winterOffer(w, hole, { name: t.hunt.name, offer: t.hunt.spot, ask: t.hunt.dig }, key, {});
    if (near(w.race)) return winterOffer(w, w.race!, t.race, key, { items: race.prize.items + race.prize.rare, left: race.tries - w.race!.tries });
  }
  // La vitrine : ce que cet objet changerait pour le héros.
  const ware = wareNear(w);
  if (ware && Math.hypot(ware.x - h.x, ware.y - h.y) < 120 && !h.dead) {
    const mood = altarMood(w, ware), c = w.character, { item } = ware, changes = statChanges(c.stats, c.preview(item)).map((s) => s.text);
    const text = [baseName(item), item.unique ? uniqueText(item.unique).power : item.piece ? pieceText(item.piece).set : '', `${T.secrets.compared} ${changes.slice(0, 5).join(', ') || T.secrets.same}`].filter(Boolean).join('\n');
    return { name: itemName(item), text, ask: mood === 'ready' ? fill(T.secrets.take, { key }) : mood === 'busy' ? t.busy : t.near, ready: mood === 'ready' };
  }
  const a = w.altar;
  if (!a || a.state !== 'open' || h.dead || Math.hypot(a.x - h.x, a.y - h.y) > SIGHT) return null;
  if (hunted(w)) return null;
  const mood = altarMood(w), price = materialsText(def.epluchures.price);
  const text = fill(t.wagers[a.wager].offer, {
    ...glass(), price, left: def.epluchures.tries - a.tries, items: a.wager === 'horde' ? def.horde.items + def.horde.rare : def.duel.items + 1,
  });
  return { name: t.wagers[a.wager].name, text, ask: mood === 'ready' ? fill(t.accept, { key }) : mood === 'poor' ? fill(t.poor, { price }) : t[mood === 'busy' ? 'busy' : 'closer'], ready: mood === 'ready' };
}

/** Ligne sous la carte : pari en cours ou navet à rattraper. */
export function dealText(w: World): string {
  const t = T.events, a = w.altar;
  const runner = w.enemies.find((e) => e.treasure && e.alive && e.state !== 'sleep');
  if (runner) return fill(t.hoard, { n: Math.ceil(runner.treasure!.left) });
  if (w.camp?.state === 'running') return fill(t.camp.status, { n: Math.ceil(w.camp.left), p: Math.max(0, Math.round(w.camp.heat * 100)) });
  if (w.race?.state === 'running') return w.race.count > 0 ? t.race.wait : fill(t.race.status, { n: Math.round(Math.hypot(w.race.end.x - w.hero.x, w.race.end.y - w.hero.y) / 40) });
  const { cart: c, match: v, hunt: k } = w;
  if (c?.state === 'running') return fill(t.cart.status, { n: Math.ceil((c.length - c.gone) / 40), b: scoops(c), what: c.busy ? t.cart.busy : c.rolling ? t.cart.rolling : t.cart.wait });
  if (v?.state === 'running') return v.count > 0 ? t.volley.wait : fill(t.volley.status, { mine: v.mine, theirs: v.theirs });
  if (k?.state === 'running') return fill(t.hunt.status, { found: k.found, total: k.spots.length, n: Math.ceil(k.left), heat: t.hunt.heat[Math.min(3, Math.floor(signal(w) * 4))]! });
  const r = w.riddle;
  if (r?.kind === 'bonneteau' && r.state !== 'idle' && r.state !== 'won') return r.state === 'listen' ? T.secrets.point : fill(T.secrets.follow, { n: r.round + 1, total: DATA.secrets.riddles.bonneteau.rounds.length });
  if (w.hideout?.kind === 'pinata' && w.hideout.whacks > 0 && !w.hideout.taken) return fill(T.secrets.pinata, { n: DATA.secrets.kinds.pinata.goal - w.hideout.whacks, s: Math.ceil(w.hideout.t) });
  if (w.riddle?.state === 'play') return T.secrets.listen;
  if (w.riddle?.state === 'listen') return fill(T.secrets.play, { n: w.riddle.at, total: w.riddle.melody.length });
  if (w.pact) return fill(t.status.verre, glass());
  if (a?.state !== 'running') return '';
  return a.wager === 'horde' ? fill(t.status.horde, { n: Math.max(1, a.wave), total: DATA.events.altar.wagers.horde.waves }) : t.status.duel;
}
