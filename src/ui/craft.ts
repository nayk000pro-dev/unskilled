import type { Sfx } from '../audio/sfx';
import { type Blocked, canPay, type Craft, craft, quote, salvage, salvageTotal, salvageValue } from '../core/crafting';
import { leftovers } from '../core/gear';
import { EQUIP_SLOTS, type Item } from '../core/items';
import type { World } from '../core/world';
import { DATA } from '../data';
import { MATERIALS } from '../data/schemas';
import { fill, T } from '../i18n';
import { baseName, itemName, materialsText, modText, outcomeText, slotName, uniqueText } from '../i18n/items';
import { icon } from './icons';
import { compareLines, el, itemIcon, markCell } from './panels';

const t = T.craft;

/** Établi : recycler et transformer les objets portés ou du sac. Le jeu est en pause tant qu'il est ouvert. */
export class CraftPanel {
  readonly root = el('div', 'panel craft');
  private readonly purse = el('div', 'purse');
  private readonly worn = el('div', 'worn');
  private readonly bag = el('div', 'bag');
  private readonly bulk = el('button', 'bulk');
  private readonly detail = el('div', 'craft-detail');
  private readonly results = el('div', 'results');
  private world: World | null = null;
  private item: Item | null = null;
  /** Bouton qui attend un second clic avant de détruire. */
  private sure = '';
  /** Dernière transformation, à surligner. */
  private news: { from: number; to: number; before: string } | null = null;

  constructor(parent: HTMLElement, private readonly sfx: Sfx) {
    this.root.hidden = true;
    const left = el('div', 'craft-left');
    const items = el('div', 'columns');
    items.append(this.worn, this.bag);
    this.bulk.type = 'button';
    this.bulk.addEventListener('click', () => this.recycle('bulk', leftovers(DATA, this.world!.character), true));
    left.append(el('p', 'hint', t.hint), items, this.bulk);
    const right = el('div', 'craft-right');
    right.append(this.detail, this.results);
    const columns = el('div', 'craft-columns');
    columns.append(left, right);
    this.root.append(el('h3', '', t.title), this.purse, columns);
    parent.append(this.root);
  }

  open(world: World): void {
    this.world = world;
    const c = world.character;
    // L'objet choisi a pu être jeté ou remplacé entre-temps.
    if (this.item && !c.bag.includes(this.item) && !Object.values(c.equipment).includes(this.item)) this.item = null;
    this.item ??= c.equipment.arme ?? Object.values(c.equipment)[0] ?? c.bag.find((i) => i) ?? null;
    this.news = null;
    this.sure = '';
    this.root.hidden = false;
    this.refresh();
  }

  close(): void {
    this.root.hidden = true;
  }

  private refresh(): void {
    const c = this.world!.character;
    this.purse.replaceChildren(...MATERIALS.map((m) => {
      const chip = el('div', `material ${m}`);
      chip.innerHTML = icon(m);
      const text = el('div');
      text.append(el('b', '', `${c.materials[m]} ${t.materials[m][c.materials[m] > 1 ? 1 : 0]}`), el('p', '', t.sources[m]));
      chip.append(text);
      return chip;
    }));
    this.worn.replaceChildren(...EQUIP_SLOTS.map((slot) => {
      const cell = this.cell(c.equipment[slot] ?? null);
      cell.classList.add(`slot-${slot}`);
      if (!c.equipment[slot]) { cell.classList.add('empty'); cell.title = slotName(slot); }
      return cell;
    }));
    this.bag.replaceChildren(...c.bag.map((i) => { const cell = this.cell(i); if (i) markCell(cell, c, i); return cell; }));
    const junk = leftovers(DATA, c);
    this.bulk.disabled = junk.length === 0;
    this.bulk.classList.toggle('sure', this.sure === 'bulk');
    this.bulk.textContent = this.sure === 'bulk' ? fill(t.sureBulk, { n: junk.length }) : junk.length === 0 ? t.noBulk : fill(t.bulk, { n: junk.length, gain: materialsText(salvageTotal(DATA, c, junk)) });
    this.showDetail();
    this.showResults(null);
  }

  private cell(item: Item | null): HTMLButtonElement {
    const cell = el('button', 'cell');
    cell.type = 'button';
    if (!item) return cell;
    cell.classList.add(item.rarity);
    cell.classList.toggle('chosen', item === this.item);
    cell.innerHTML = itemIcon(item);
    cell.title = itemName(item);
    cell.setAttribute('aria-label', itemName(item));
    cell.addEventListener('click', () => { this.item = item; this.news = null; this.sure = ''; this.refresh(); });
    return cell;
  }

  private showDetail(): void {
    this.results.hidden = !this.item;
    const c = this.world!.character;
    const item = this.item;
    if (!item) { this.detail.replaceChildren(el('p', 'hint', t.empty)); return; }
    const inBag = c.bag.indexOf(item);
    const head = el('div', `craft-head ${item.rarity}`);
    head.append(el('h4', '', itemName(item)), el('p', 'dim', `${baseName(item)} · ${T.items.rarity[item.rarity]} · ${fill(T.items.level, { n: item.level })}${inBag < 0 ? ` · ${T.items.worn}` : ''}`), el('p', 'implicit', modText(item.implicit)));
    if (item.unique) head.append(el('p', 'power', uniqueText(item.unique).power));
    const rows = item.affixes.map((a, index) => {
      const fresh = this.news !== null && index >= this.news.from && index < this.news.to;
      const row = el('div', fresh ? 'affix fresh' : 'affix');
      const text = el('span', '', modText(a));
      if (fresh && this.news!.before) text.append(el('i', '', fill(t.before, { mod: this.news!.before })));
      row.append(text);
      if (item.rarity !== 'unique' && item.rarity !== 'set') row.append(this.action(t.reroll, { kind: 'reroll', index }));
      row.append(this.action(t.hone, { kind: 'hone', index }));
      return row;
    });
    const list = el('div', 'affixes');
    list.append(...(rows.length > 0 ? rows : [el('p', 'dim', t.noAffix)]));
    const main = el('div', 'craft-actions');
    if (item.rarity === 'normal' || item.rarity === 'magic') main.append(this.action(t.ennoble[item.rarity], { kind: 'ennoble' }));
    if (item.rarity === 'magic' || item.rarity === 'rare') main.append(this.action(t.add, { kind: 'add' }));
    if (item.locked) main.append(el('p', 'dim', T.items.locked));
    else if (inBag >= 0) {
      const sure = this.sure === 'one';
      const b = el('button', sure ? 'salvage sure' : 'salvage', sure ? t.sure : fill(t.salvage, { gain: materialsText(salvageValue(DATA, item)) }));
      b.type = 'button';
      b.addEventListener('click', () => this.recycle('one', [inBag], item.rarity !== 'normal' && item.rarity !== 'magic' || item.crafted === true));
      main.append(b);
    }
    this.detail.replaceChildren(head, list, main);
  }

  private action(label: string, action: Craft): HTMLElement {
    const c = this.world!.character, item = this.item!;
    const q = quote(DATA, item, action);
    const b = el('button', 'act');
    b.type = 'button';
    b.append(el('b', '', label));
    for (const m of MATERIALS) {
      const n = q.cost[m];
      if (!n) continue;
      const chip = el('span', `price ${m}${c.materials[m] < n ? ' short' : ''}`);
      chip.innerHTML = icon(m);
      chip.append(String(n));
      b.append(chip);
    }
    if (q.blocked) b.append(el('span', 'why', fill(t.blocked[q.blocked as Blocked], { n: q.needs ?? 0 })));
    // Reste survolable quand il est inutilisable : on y lit ce qu'il donnerait.
    const usable = !q.blocked && canPay(c, q.cost);
    b.setAttribute('aria-disabled', String(!usable));
    const show = () => this.showResults(action);
    b.addEventListener('mouseenter', show);
    b.addEventListener('focus', show);
    b.addEventListener('click', () => {
      if (!usable) { this.sfx.play('denied'); return; }
      const index = 'index' in action ? action.index : item.affixes.length;
      const before = 'index' in action ? modText(item.affixes[index]!) : '';
      if (!craft(DATA, c, item, action, this.world!.rng)) return;
      this.sfx.play(action.kind === 'ennoble' ? 'dropRare' : action.kind === 'hone' ? 'gem' : 'chest');
      this.news = { from: index, to: 'index' in action ? index + 1 : item.affixes.length, before };
      this.sure = '';
      this.refresh();
      this.showResults(null);
    });
    return b;
  }

  /** Ce que l'action peut donner, avant de payer. */
  private showResults(action: Craft | null): void {
    const c = this.world!.character, item = this.item;
    if (!item) { this.results.replaceChildren(); return; }
    if (!action) {
      const lines: HTMLElement[] = [];
      if (c.bag.includes(item)) {
        lines.push(el('h5', '', T.items.compare), ...compareLines(c, item));
      } else lines.push(el('p', 'dim', t.hover));
      this.results.replaceChildren(...lines);
      return;
    }
    const q = quote(DATA, item, action);
    const intro = fill(t.explain[action.kind === 'ennoble' ? (item.rarity === 'normal' ? 'ennobleNormal' : 'ennobleMagic') : action.kind], { mod: 'index' in action ? modText(item.affixes[action.index]!) : '' });
    const list = el('div', 'outcomes');
    list.append(...q.outcomes.map((o) => el('span', '', outcomeText(o))));
    const lines = [el('h5', '', t.results), el('p', '', q.blocked ? fill(t.why[q.blocked], { n: q.needs ?? 0 }) : intro), list];
    if (!q.blocked && !canPay(c, q.cost)) lines.push(el('p', 'worse', t.poor));
    this.results.replaceChildren(...lines);
  }

  private recycle(key: string, indices: number[], confirm: boolean): void {
    if (indices.length === 0) return;
    if (confirm && this.sure !== key) { this.sure = key; this.refresh(); return; }
    const c = this.world!.character;
    if (this.item && indices.some((i) => c.bag[i] === this.item)) this.item = null;
    salvage(DATA, c, indices);
    this.sure = '';
    this.news = null;
    this.item ??= c.bag.find((i) => i) ?? c.equipment.arme ?? null;
    this.sfx.play('snap');
    this.refresh();
  }
}
