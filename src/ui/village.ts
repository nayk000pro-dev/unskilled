import type { Sfx } from '../audio/sfx';
import { canPay } from '../core/crafting';
import { brewMod, build, buildCost, type Building, buy, drinkBrew, TOP } from '../core/village';
import type { World } from '../core/world';
import { stageAt, stretchAt } from '../core/zone';
import { DATA } from '../data';
import { type Cost, MATERIALS } from '../data/schemas';
import { bossText, fill, T } from '../i18n';
import { baseName, itemName, modText, pieceText, uniqueText } from '../i18n/items';
import { icon } from './icons';
import { compareLines, markCell, el, itemIcon } from './panels';
import { PORTRAITS } from './portraits';

const t = T.village;
const PER_BOSS = DATA.zones.potager!.zonesPerBoss;

/** « Potager, niveau 4 », ou le nom du boss. */
export function stageName(stage: number): string {
  const s = stageAt(stage, PER_BOSS);
  return s.boss ? `${bossText(stretchAt(DATA, s.level).boss).short}, ${fill(T.level, { n: s.level }).toLowerCase()}` : fill(T.regions[stretchAt(DATA, s.level).zone as keyof typeof T.regions].stage, { n: s.level });
}

/** Ce que le panneau demande au jeu. */
export interface VillageHost {
  readonly stage: number;
  setStage(stage: number): void;
  /** Un bâtiment vient de grandir. */
  built(id: Building): void;
  book(): void;
  close(): void;
}

/** Conversation avec un habitant du refuge : sa maison à reconstruire et ses services. */
export class VillagePanel {
  readonly root = el('div', 'panel village');
  /** Habitant à qui l'on parle. */
  place: Building = 'forge';
  private world!: World;
  private item: number | null = null;
  private quip = '';
  /** Sujets déjà abordés, par habitant. */
  private readonly said: Record<Building, number> = { forge: 0, jardin: 0, tour: 0 };
  /** Nouvelles déjà commentées pendant ce passage. */
  private readonly told = new Set<string>();

  constructor(parent: HTMLElement, private readonly sfx: Sfx, private readonly host: VillageHost) {
    this.root.hidden = true;
    parent.append(this.root);
  }

  open(world: World): void {
    this.world = world;
    this.item = null;
    this.quip = this.greeting();
    this.root.hidden = false;
    this.sfx.play('talk', ['forge', 'jardin', 'tour'].indexOf(this.place));
    this.refresh();
    this.root.scrollTop = 0;
  }

  close(): void {
    this.root.hidden = true;
  }

  /** Nouvelle de la dernière sortie, une fois par passage, puis un mot sur la maison. */
  private greeting(): string {
    const v = this.world.character.village, text = t.places[this.place], news = `${this.place}.${v.visits}`;
    if (this.told.has(news)) return text.quips[v.levels[this.place]]!;
    this.told.add(news);
    if (v.news === 'boss' || v.news === 'death' || v.news === 'risk') return text.news[v.news];
    return text.quips[v.levels[this.place]]!;
  }

  private chat(): void {
    const text = t.places[this.place], cls = this.world.character.hero.id as keyof typeof text.classes;
    const lines = [text.classes[cls], ...text.talk];
    this.quip = lines[this.said[this.place]++ % lines.length]!;
    this.sfx.play('talk', ['forge', 'jardin', 'tour'].indexOf(this.place));
    this.refresh();
  }

  private button(label: string, enabled: boolean, act: () => void, cost: Cost = {}): HTMLButtonElement {
    const c = this.world.character;
    const b = el('button', 'act');
    b.type = 'button';
    b.append(el('b', '', label), ...this.price(cost));
    const usable = enabled && canPay(c, cost);
    b.setAttribute('aria-disabled', String(!usable));
    b.addEventListener('click', () => {
      if (!usable) { this.sfx.play('denied'); return; }
      act();
      if (!this.root.hidden) this.refresh();
    });
    return b;
  }

  private price(cost: Cost): HTMLElement[] {
    const c = this.world.character;
    return MATERIALS.filter((m) => cost[m]).map((m) => {
      const chip = el('span', `price ${m}${c.materials[m] < cost[m]! ? ' short' : ''}`);
      chip.innerHTML = icon(m);
      chip.append(String(cost[m]));
      chip.title = T.craft.materials[m][1]!;
      return chip;
    });
  }

  private refresh(): void {
    const c = this.world.character, id = this.place, text = t.places[id];
    const face = el('div', 'face');
    face.innerHTML = PORTRAITS[id];
    const words = el('div');
    words.append(el('h3', '', `${text.who}, ${text.role}`), el('p', 'quip', `«\u00a0${this.quip}\u00a0»`));
    const purse = el('div', 'purse');
    purse.append(...MATERIALS.map((m) => {
      const chip = el('div', `material ${m}`);
      chip.innerHTML = icon(m);
      chip.append(el('b', '', `${c.materials[m]} ${T.craft.materials[m][c.materials[m] > 1 ? 1 : 0]}`));
      return chip;
    }));
    const head = el('header');
    const more = el('button', 'chatty', t.discuss);
    more.type = 'button';
    more.addEventListener('click', () => this.chat());
    head.append(face, words, more);
    const columns = el('div', 'village-columns');
    columns.append(this.house(), id === 'forge' ? this.shop() : id === 'jardin' ? this.brews() : this.maps());
    const bye = el('button', 'bye', t.close);
    bye.type = 'button';
    bye.addEventListener('click', () => this.host.close());
    this.root.replaceChildren(head, purse, columns, bye);
  }

  /** Les trois niveaux du bâtiment, et le bouton pour le suivant. */
  private house(): HTMLElement {
    const c = this.world.character, id = this.place, level = c.village.levels[id], text = t.places[id];
    const box = el('section', 'house');
    box.append(el('h5', '', `${text.name} · ${level === 0 ? t.ruined : fill(t.level, { n: level })}`));
    text.levels.forEach((line, i) => {
      const row = el('div', i < level ? 'step on' : i === level ? 'step next' : 'step');
      row.append(el('b', '', String(i + 1)), el('p', '', line));
      box.append(row);
    });
    const cost = buildCost(DATA, c, id);
    if (!cost) { box.append(el('p', 'better', t.complete)); return box; }
    box.append(this.button(t.raise[level]!, true, () => {
      if (!build(DATA, c, id)) return;
      this.sfx.play('build');
      this.quip = text.quips[c.village.levels[id]]!;
      this.host.built(id);
    }, cost));
    box.lastElementChild!.classList.add('raise');
    if (!canPay(c, cost)) box.append(el('p', 'worse', `${t.poor} ${level < TOP - 1 ? T.craft.sources.epluchure : T.craft.sources.noyau}.`));
    return box;
  }

  private shop(): HTMLElement {
    const c = this.world.character, box = el('section', 'services');
    box.append(el('h5', '', t.stock));
    if (c.village.levels.forge === 0) { box.append(el('p', 'hint', t.noStock)); return box; }
    this.item ??= c.village.stock.findIndex((i) => i !== null);
    const row = el('div', 'stall');
    row.append(...c.village.stock.map((item, i) => {
      const wrap = el('div', 'ware'), cell = el('button', item ? `cell ${item.rarity}` : 'cell empty');
      cell.type = 'button';
      if (item) {
        cell.innerHTML = itemIcon(item);
        cell.title = itemName(item);
        cell.setAttribute('aria-label', itemName(item));
        cell.classList.toggle('chosen', i === this.item);
        markCell(cell, c, item);
        cell.addEventListener('click', () => { this.item = i; this.refresh(); });
        wrap.append(cell, ...this.price(DATA.village.prices[item.rarity]));
      } else wrap.append(cell, el('span', 'dim', t.sold));
      return wrap;
    }));
    box.append(row);
    const item = c.village.stock[this.item ?? -1];
    if (item) {
      const sheet = el('div', 'ware-sheet'), left = el('div', `craft-head ${item.rarity}`), right = el('div');
      left.append(el('h4', '', itemName(item)), el('p', 'dim', `${baseName(item)} · ${T.items.rarity[item.rarity]} · ${fill(T.items.level, { n: item.level })}`), el('p', 'implicit', modText(item.implicit)), ...item.affixes.map((a) => el('p', '', modText(a))));
      if (item.unique) left.append(el('p', 'power', uniqueText(item.unique).power));
      if (item.piece) left.append(el('p', 'set-name', pieceText(item.piece).set));
      right.append(el('b', '', T.items.compare), ...compareLines(c, item));
      sheet.append(left, right);
      const full = !c.bag.includes(null);
      box.append(sheet, this.button(t.buy, !full, () => {
        if (buy(DATA, c, this.item!) !== 'ok') return;
        this.sfx.play(item.rarity === 'unique' || item.rarity === 'set' ? 'dropUnique' : 'pickup');
        this.item = null;
      }, DATA.village.prices[item.rarity]));
      if (full) box.append(el('p', 'worse', t.bagFull));
    }
    box.append(el('p', 'hint', t.stockHint));
    return box;
  }

  private brews(): HTMLElement {
    const c = this.world.character, v = c.village, level = v.levels.jardin, box = el('section', 'services');
    box.append(el('h5', '', t.brewing));
    if (level > 0) box.append(el('p', 'hint', t.brewHint[level]!));
    const full = v.brews.length >= DATA.village.brewSlots[level]!;
    for (const [id, b] of Object.entries(DATA.village.brews)) {
      const drunk = v.brews.includes(id), open = b.level <= level;
      const row = el('div', drunk ? 'brew on' : open ? 'brew' : 'brew locked');
      const words = el('div');
      words.append(el('b', '', t.brews[id as keyof typeof t.brews]), el('p', '', modText(brewMod(DATA, c, id))));
      row.append(words, drunk ? el('span', 'better', t.drunk) : !open ? el('span', 'dim', fill(t.locked, { n: b.level }))
        : this.button(full ? t.replace : t.drink, true, () => { if (drinkBrew(DATA, c, id)) this.sfx.play('drink'); }, DATA.village.brewPrice));
      box.append(row);
    }
    box.append(el('p', 'hint', fill(t.flask, { n: Math.floor(c.flaskMax / c.hero.flasks.cost) })));
    return box;
  }

  private maps(): HTMLElement {
    const c = this.world.character, v = c.village, level = v.levels.tour, box = el('section', 'services');
    box.append(el('h5', '', t.map), el('p', 'next-stage', stageName(this.host.stage)));
    if (level >= 2) {
      box.append(el('p', 'hint', t.mapHint));
      const list = el('div', 'stages');
      for (let s = v.best; s >= 0; s--) {
        const b = el('button', s === this.host.stage ? 'stage chosen' : 'stage', stageName(s));
        b.type = 'button';
        b.addEventListener('click', () => { this.host.setStage(s); this.sfx.play('pickup'); this.refresh(); });
        list.append(b);
      }
      box.append(list);
    }
    if (level >= 3) {
      const boss = stageAt(this.host.stage, PER_BOSS).boss;
      const b = this.button(v.risk ? t.riskOn : t.risk, !boss, () => { v.risk = !v.risk; this.sfx.play(v.risk ? 'telegraph' : 'pickup'); });
      b.classList.add('risk');
      b.setAttribute('aria-pressed', String(v.risk && !boss));
      box.append(b, el('p', 'hint', boss ? t.riskBoss : t.riskText));
    }
    const book = el('button', 'act', t.book);
    book.type = 'button';
    book.addEventListener('click', () => this.host.book());
    box.append(book);
    return box;
  }
}
