import { type Character, EQUIP_SLOTS, type EquipSlot, type Item, originOf, type Rarity, RARITIES, setCounts, setOf } from '../core/items';
import type { Sfx } from '../audio/sfx';
import { salvage, salvageTotal } from '../core/crafting';
import { compare, leftovers, secondHand, sortBag } from '../core/gear';
import type { World } from '../core/world';
import { DATA } from '../data';
import { ELEMENTS, type Shares } from '../core/elements';
import type { ActiveSkill } from '../core/skills';
import { type SkillDef, type StatId, STATS } from '../data/schemas';
import { type Bindings, SKILL_ACTIONS } from '../game/bindings';
import { bossText, fill, T } from '../i18n';
import { baseName, itemName, materialsText, modText, pieceText, slotName, statChanges, statValue, uniqueText } from '../i18n/items';
import { icon, iconIndex } from './icons';

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = className;
  e.textContent = text;
  return e;
}

/** Taille de l'interface choisie dans le menu. */
/** Échelle ajoutée au réglage : l'interface grandit sur un écran 1440p ou 4K et se resserre dans une petite fenêtre. */
export function windowScale(width: number, height: number): number {
  const large = Math.min(width / 1920, height / 1080), small = Math.min(width / 1200, height / 700);
  return Math.round((small < 1 ? Math.max(0.8, small) : large > 1.1 ? Math.min(2, large) : 1) * 20) / 20;
}

export const uiScale = (): number => Number(document.documentElement.style.getPropertyValue('--ui')) || 1;

/** Armes et seconde main ont un dessin par classe. */
const own = (slot: string, cls?: string): string => (cls && cls !== 'briselame' && (slot === 'arme' || slot === 'second') ? `${slot}_${cls}` : slot);
const picture = (item: Item): string => own(item.type, DATA.bases[item.base]?.class);
export const itemIcon = (item: Item): string => icon(picture(item));
export const itemFrame = (item: Item): number => Math.max(0, iconIndex(picture(item)));

const ARROWS = { up: '▲', down: '▼', mixed: '◆', same: '' } as const;
const lines = (item: Item): HTMLElement[] => [
  el('h4', '', itemName(item)),
  el('p', 'dim', `${item.rarity === 'rare' || item.unique || item.piece ? `${baseName(item)} · ` : ''}${T.items.slots[item.type]} · ${T.items.rarity[item.rarity]} · ${fill(T.items.level, { n: item.level })}`),
  el('p', 'implicit', modText(item.implicit)),
  ...item.affixes.map((a) => el('p', '', modText(a))),
];

/** Flèche, cadenas et point « nouveau » sur la case d'un objet non porté. */
export function markCell(cell: HTMLElement, c: Character, item: Item): void {
  const { verdict } = compare(DATA, c, item);
  if (ARROWS[verdict]) cell.append(el('span', `verdict ${verdict}`, ARROWS[verdict]));
  if (item.locked) { const lock = el('span', 'lock'); lock.innerHTML = icon('cadenas'); cell.append(lock); }
  if (c.fresh.has(item)) cell.append(el('span', 'new'));
}

/** Bilan en dégâts et en solidité, puis le détail des statistiques. */
export function compareLines(c: Character, item: Item, other = false): HTMLElement[] {
  const r = compare(DATA, c, item, other);
  const total = el('div', 'totals');
  for (const [label, v] of [[T.items.offence, r.offence], [T.items.toughness, r.toughness]] as const) {
    const n = Math.round(v * 100), text = n === 0 ? '=' : `${n > 0 ? '▲ +' : '▼ −'}${Math.abs(n)} %`;
    const box = el('div', n > 0 ? 'better' : n < 0 ? 'worse' : '');
    box.append(el('span', '', label), el('b', '', text));
    total.append(box);
  }
  const changes = statChanges(c.stats, c.preview(item, r.slot === 'anneau2'));
  return [
    total,
    ...(changes.length === 0 ? [el('p', '', T.items.same)] : changes.map((x) => el('p', x.better ? 'better' : 'worse', x.text))),
    ...(r.special ? [el('p', 'dim', T.items.special)] : []),
  ];
}

/** Statistiques toujours affichées. Les autres n'apparaissent qu'une fois acquises. */
const ALWAYS: ReadonlySet<StatId> = new Set<StatId>(['life', 'mana', 'armour', 'fireResist', 'coldResist', 'lightningResist', 'poisonResist', 'increasedDamage', 'critChance']);

/** Inventaire et équipement. Le jeu est en pause tant que le panneau est ouvert. */
export class InventoryPanel {
  readonly root = el('div', 'panel inventory');
  private readonly worn = el('div', 'worn');
  private readonly bag = el('div', 'bag');
  private readonly count = el('b', 'count');
  private readonly bulk = el('button', 'bulk');
  private readonly sheet = el('div', 'sheet');
  /** Fiche de l'objet survolé, et à côté celle de l'objet porté. */
  private readonly tooltip = el('div', 'tooltip');
  private readonly rival = el('div', 'rival');
  private readonly filter = el('select');
  private readonly recycle = el('select');
  private world: World | null = null;
  /** Case du sac sous la souris. */
  private hovered = -1;
  private mouse: MouseEvent | null = null;
  /** Objet, ou bouton, qui attend un second clic avant d'être détruit. */
  private sure: Item | 'bulk' | null = null;

  constructor(parent: HTMLElement, private readonly sfx: Sfx) {
    this.root.hidden = true;
    this.tooltip.hidden = this.rival.hidden = true;
    for (const r of RARITIES) this.filter.add(new Option(T.items.filters[r], r));
    this.filter.addEventListener('change', () => {
      if (this.world) this.world.lootFilter = this.filter.value as Rarity;
      this.filter.blur();
    });
    T.items.recycles.forEach((text, i) => this.recycle.add(new Option(text, String(i))));
    this.recycle.addEventListener('change', () => {
      if (this.world) this.world.character.recycle = Number(this.recycle.value);
      this.recycle.blur();
    });
    const choice = (text: string, field: HTMLElement) => {
      const label = el('label', 'filter', `${text} `);
      label.append(field);
      return label;
    };
    const sort = el('button', 'sort', T.items.sort);
    sort.type = this.bulk.type = 'button';
    sort.addEventListener('click', () => { sortBag(this.world!.character); this.sure = null; this.refresh(); });
    this.bulk.addEventListener('click', () => this.salvage(leftovers(DATA, this.world!.character), 'bulk'));
    const head = el('div', 'bag-head'), middle = el('div', 'bag-side');
    head.append(this.count, sort);
    middle.append(head, this.bag, this.bulk);
    const body = el('div', 'columns');
    body.append(this.worn, middle, this.sheet);
    const hints = el('div', 'hints');
    hints.append(...T.items.hints.map(([key, text]) => { const p = el('span'); p.append(el('kbd', '', key), ` ${text}`); return p; }));
    const choices = el('div', 'choices');
    choices.append(choice(T.items.filter, this.filter), choice(T.items.recycle, this.recycle));
    this.root.append(el('h3', '', T.items.title), body, hints, choices);
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    // Maj change l'anneau visé, même souris immobile.
    for (const type of ['keydown', 'keyup'] as const) window.addEventListener(type, (e) => { if (e.key === 'Shift' && this.hovered >= 0 && !this.root.hidden) this.showHovered(e.shiftKey); });
    parent.append(this.root, this.tooltip, this.rival);
  }

  open(world: World): void {
    this.world = world;
    this.filter.value = world.lootFilter;
    this.recycle.value = String(world.character.recycle);
    this.sure = null;
    this.root.hidden = false;
    this.refresh();
  }

  close(): void {
    this.root.hidden = true;
    this.hide();
    // Ce qui était dans le sac a été vu.
    this.world?.character.fresh.clear();
  }

  /** Touche pressée panneau ouvert. F protège l'objet survolé. */
  key(code: string): boolean {
    const item = this.hovered >= 0 ? this.world!.character.bag[this.hovered] : null;
    if (code !== 'KeyF' || !item) return false;
    if (item.locked) delete item.locked; else item.locked = true;
    this.sure = null;
    this.sfx.play('gem');
    this.refresh();
    return true;
  }

  private hide(): void {
    this.hovered = -1;
    this.tooltip.hidden = this.rival.hidden = true;
  }

  /** Détruit des objets contre des matériaux. Ce qui a de la valeur demande deux clics. */
  private salvage(indices: number[], key: Item | 'bulk'): void {
    const c = this.world!.character;
    const precious = key === 'bulk' || key.crafted || (key.rarity !== 'normal' && key.rarity !== 'magic');
    if (indices.length === 0 || (key !== 'bulk' && key.locked)) { this.sfx.play('denied'); return; }
    if (precious && this.sure !== key) { this.sure = key; this.refresh(); return; }
    salvage(DATA, c, indices);
    this.sure = null;
    this.sfx.play('snap');
    this.refresh();
  }

  private refresh(): void {
    const world = this.world!;
    const c = world.character;
    const hovered = this.hovered;
    this.hide();
    this.worn.replaceChildren(...EQUIP_SLOTS.map((slot) => this.wornCell(c, slot)));
    this.bag.replaceChildren(...c.bag.map((item, i) => {
      const cell = this.cell(item, i);
      if (!item) return cell;
      markCell(cell, c, item);
      cell.classList.toggle('sure', this.sure === item);
      cell.addEventListener('click', (e) => {
        if (e.ctrlKey || e.metaKey) { this.salvage([i], item); return; }
        c.equip(i, secondHand(DATA, c, item, e.shiftKey));
        this.sure = null;
        this.refresh();
      });
      cell.addEventListener('contextmenu', () => {
        if (item.locked) { this.sfx.play('denied'); return; }
        c.bag[i] = null;
        c.fresh.delete(item);
        world.drop(item, world.hero.x, world.hero.y, true);
        this.refresh();
      });
      return cell;
    }));
    const used = c.bag.filter(Boolean).length, junk = leftovers(DATA, c);
    this.count.textContent = fill(T.items.count, { n: used, max: c.bag.length });
    this.count.classList.toggle('worse', used === c.bag.length);
    this.bulk.disabled = junk.length === 0;
    this.bulk.classList.toggle('sure', this.sure === 'bulk');
    this.bulk.textContent = this.sure === 'bulk' ? fill(T.craft.sureBulk, { n: junk.length }) : junk.length === 0 ? T.craft.noBulk : fill(T.craft.bulk, { n: junk.length, gain: materialsText(salvageTotal(DATA, c, junk)) });
    this.sheet.replaceChildren(...STATS.filter((s) => s !== 'allResist' && (c.stats[s] !== 0 || ALWAYS.has(s))).map((s) => {
      const row = el('div');
      row.append(el('span', '', T.stats[s]), el('b', '', statValue(s, c.stats[s])));
      return row;
    }));
    // La souris n'a pas bougé : la fiche de la même case reste affichée.
    if (hovered >= 0 && c.bag[hovered]) { this.hovered = hovered; this.showHovered(false); }
  }

  private wornCell(c: Character, slot: EquipSlot): HTMLElement {
    const item = c.equipment[slot] ?? null;
    const cell = this.cell(item, -1);
    cell.classList.add(`slot-${slot}`);
    if (!item) {
      cell.innerHTML = icon(own(slot, c.kin));
      cell.classList.add('empty');
      cell.title = slotName(slot);
    } else cell.addEventListener('click', () => { c.unequip(slot); this.refresh(); });
    return cell;
  }

  /** `index` : place dans le sac, ou -1 pour un objet porté. */
  private cell(item: Item | null, index: number): HTMLElement {
    const cell = el('button', 'cell');
    cell.type = 'button';
    if (!item) return cell;
    cell.classList.add(item.rarity);
    cell.innerHTML = itemIcon(item);
    cell.setAttribute('aria-label', itemName(item));
    const show = (e: MouseEvent) => {
      this.mouse = e;
      this.hovered = index;
      if (index >= 0) this.showHovered(e.shiftKey); else this.showTooltip(item, false, false);
    };
    cell.addEventListener('mouseenter', show);
    cell.addEventListener('mousemove', show);
    cell.addEventListener('mouseleave', () => {
      this.hide();
      if (this.world!.character.fresh.delete(item)) cell.querySelector('.new')?.remove();
    });
    return cell;
  }

  private showHovered(other: boolean): void {
    this.showTooltip(this.world!.character.bag[this.hovered]!, true, other);
  }

  private sheetOf(item: Item): HTMLElement[] {
    const list = lines(item);
    if (item.unique) list.push(el('p', 'power', uniqueText(item.unique).power), el('p', 'flavour', uniqueText(item.unique).flavour));
    if (item.piece) list.push(...this.setLines(item.piece));
    const from = originOf(DATA, item), boss = item.unique && DATA.uniques[item.unique]!.boss;
    if (from) list.push(el('p', 'origin', boss ? fill(T.items.fromBoss, { name: bossText(boss).short }) : fill(T.items.from, { name: T.regions[from as keyof typeof T.regions].origin })));
    return list;
  }

  private showTooltip(item: Item, comparing: boolean, other: boolean): void {
    const t = this.tooltip, r = this.rival, c = this.world!.character, e = this.mouse;
    if (!e) return;
    t.className = `tooltip ${item.rarity}`;
    const list = this.sheetOf(item);
    if (this.sure === item) list.unshift(el('p', 'action worse', T.items.sure));
    if (item.locked) list.push(el('p', 'dim', T.items.locked));
    const replaced = comparing ? compare(DATA, c, item, other).replaced : null;
    if (comparing) list.push(el('p', 'dim compare', T.items.compare), ...compareLines(c, item, other));
    t.replaceChildren(...list);
    t.hidden = false;
    r.hidden = !replaced;
    if (replaced) {
      r.className = `rival tooltip ${replaced.rarity}`;
      r.replaceChildren(el('p', 'worn-tag', T.items.wornNow), ...this.sheetOf(replaced));
    }
    // Une fiche plus haute que l'écran s'élargit.
    for (const box of [t, r]) if (!box.hidden) box.classList.toggle('wide', box.getBoundingClientRect().height > innerHeight - 16);
    // Les deux fiches se placent côte à côte, l'objet survolé contre la souris.
    const ui = uiScale(), a = t.getBoundingClientRect(), b = replaced ? r.getBoundingClientRect() : null, gap = 8;
    const wide = a.width + (b ? b.width + gap : 0);
    const right = e.clientX + 16 + wide + gap <= innerWidth;
    const x = right ? e.clientX + 16 : Math.max(gap + wide - a.width, e.clientX - 16 - a.width);
    const place = (box: HTMLElement, left: number, height: number) => {
      box.style.left = `${left / ui}px`;
      box.style.top = `${Math.max(gap, Math.min(e.clientY + 16, innerHeight - height - gap)) / ui}px`;
    };
    place(t, x, a.height);
    if (b) place(r, right ? x + a.width + gap : x - b.width - gap, b.height);
  }

  /** Panoplie : pièces portées, puis les deux bonus, éteints tant qu'ils ne sont pas atteints. */
  private setLines(piece: string): HTMLElement[] {
    const c = this.world!.character;
    const { id, set } = setOf(DATA, piece)!;
    const text = pieceText(piece);
    const worn = Object.values(c.equipment).map((i) => i.piece);
    const n = setCounts(DATA, c.equipment).get(id) ?? 0;
    const bonus = (count: number, label: string) => el('p', n >= count ? 'set-bonus on' : 'set-bonus', `${fill(T.items.setBonus, { n: count })} : ${label}`);
    return [
      el('p', 'set-name', fill(T.items.setCount, { name: text.set, n })),
      ...Object.keys(set.pieces).map((p) => el('p', worn.includes(p) ? 'set-piece on' : 'set-piece', pieceText(p).name)),
      bonus(2, set.two.map(modText).join(', ')), bonus(4, text.four),
      el('p', 'flavour', text.flavour),
    ];
  }
}

/** Multiplicateur de dégâts affiché : la référence est l'arme de base. */
function damageShare(s: SkillDef): number {
  const base = DATA.hero.baseDamage;
  if (s.kind === 'combo') return Math.round((s.steps.reduce((a, x) => a + x.damage, 0) / s.steps.length / base) * 100);
  return Math.round(((s.kind === 'strike' ? s.swing.damage : s.hit.damage) / base) * 100);
}

/** `s` peut porter les gemmes de soutien : coûts et dégâts affichés en tiennent compte. */
export function skillText(id: string, s: SkillDef = DATA.skills[id]!): { name: string; description: string; cost: string } {
  const t = T.skills;
  const [name, description] = t.list[id as keyof typeof t.list] as [string, string];
  const cost = [
    s.mana > 0 && fill(t.mana, { n: s.mana }),
    s.furyCost > 0 && fill(t.fury, { n: s.furyCost }),
    s.cooldown > 0 && fill(t.cooldown, { n: String(Math.round(s.cooldown * 10) / 10).replace('.', ',') }),
  ].filter(Boolean).join(' · ') || t.free;
  return { name, description, cost: s.kind === 'vault' && s.count === 0 ? cost : `${cost} · ${fill(t.damage, { n: damageShare(s) })}` };
}

const supportText = (id: string) => T.supports.list[id as keyof typeof T.supports.list];
const decimal = (v: number) => String(Math.round(v * 100) / 100).replace('.', ',');

/** Chiffres d'une compétence, dans l'ordre d'affichage. */
function skillRows({ def: s, elements }: ActiveSkill, own: Shares): { label: string; text: string; value: number; lowerIsBetter: boolean }[] {
  const t = T.skills;
  const area = s.kind === 'combo' ? s.steps.at(-1)!.range : s.kind === 'strike' ? s.swing.range : s.kind === 'dash' ? s.width : s.kind === 'spin' ? s.range : s.kind === 'shot' ? s.speed * s.ttl : s.kind === 'summon' ? s.reach : s.kind === 'grasp' || s.kind === 'scythe' ? s.distance : s.radius;
  // Un simple déplacement ne blesse personne.
  const harmless = s.kind === 'vault' && s.count === 0;
  const gesture = (g: { windup: number; recover: number; active?: number }) => g.windup + (g.active ?? 0) + g.recover;
  const time = s.kind === 'combo' ? s.steps.reduce((a, x) => a + gesture(x), 0) : s.kind === 'strike' ? gesture(s.swing) : s.kind === 'wave' || s.kind === 'shout' || s.kind === 'shot' || s.kind === 'trap' || s.kind === 'storm' || s.kind === 'rune' || s.kind === 'summon' || s.kind === 'blot' || s.kind === 'scythe' || s.kind === 'grasp' || s.kind === 'orbit' || s.kind === 'reap' ? gesture(s) : s.kind === 'spin' ? s.tick : 0;
  const cost = [s.mana > 0 && fill(t.mana, { n: s.mana }), s.furyCost > 0 && fill(t.fury, { n: s.furyCost })].filter(Boolean).join(' + ') || t.free;
  const row = (label: string, text: string, value: number, lowerIsBetter = false) => ({ label, text, value, lowerIsBetter });
  return [
    ...(harmless ? [] : [row(t.rows.damage, fill(t.damage, { n: damageShare(s) }), damageShare(s))]),
    ...(harmless ? [] : [row(t.rows.elements, ELEMENTS.flatMap((k) => (elements[k] + own[k] > 0 ? [`${T.elements[k]} ${Math.round((elements[k] + own[k]) * 100)} %`] : [])).join(', ') || T.elements.none, ELEMENTS.reduce((a, k) => a + elements[k] + own[k], 0))]),
    row(t.rows.cost, cost, s.mana + s.furyCost, true),
    ...(s.cooldown > 0 ? [row(t.rows.cooldown, `${decimal(s.cooldown)} s`, s.cooldown, true)] : []),
    ...(harmless ? [] : [row(t.rows.area, String(Math.round(area)), Math.round(area))]),
    ...(s.kind === 'shot' || (s.kind === 'vault' && !harmless) ? [row(t.rows.count, String(s.count), s.count)] : []),
    ...(s.kind === 'storm' ? [row(t.rows.duration, `${decimal(s.ttl + s.furyCost * s.ttlPerFury)} s`, s.ttl)] : []),
    ...(s.kind === 'summon' || s.kind === 'orbit' ? [row(t.rows.duration, `${decimal(s.ttl)} s`, s.ttl)] : []),
    ...(time > 0 ? [row(t.rows.time, `${decimal(time)} s`, time, true)] : []),
  ];
}

/** Compétences à gauche ; à droite, la fiche de celle qu'on a choisie : chiffres, touche et gemmes. */
export class SkillsPanel {
  readonly root = el('div', 'panel skills');
  private readonly list = el('div', 'skill-list');
  private readonly sheet = el('div', 'skill-sheet');
  private readonly rows = el('div', 'skill-rows');
  private chosen = '';
  private character: Character | null = null;

  constructor(parent: HTMLElement, private readonly bindings: Bindings) {
    this.root.hidden = true;
    const body = el('div', 'skill-columns');
    body.append(this.list, this.sheet);
    this.root.append(el('h3', '', T.skills.title), body);
    parent.append(this.root);
  }

  open(character: Character): void {
    this.character = character;
    if (!character.known.includes(this.chosen)) this.chosen = character.loadout[0]!;
    this.root.hidden = false;
    this.refresh();
  }

  close(): void {
    this.root.hidden = true;
  }

  private button(className: string, onClick: () => void): HTMLButtonElement {
    const b = el('button', className);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }

  private refresh(): void {
    const c = this.character!;
    this.list.replaceChildren(...c.known.map((id) => {
      const b = this.button('skill', () => { this.chosen = id; this.refresh(); });
      b.dataset.skill = id;
      b.innerHTML = icon(id);
      const slot = c.loadout.indexOf(id);
      const body = el('div');
      body.append(el('b', '', skillText(id).name), el('p', 'dim', slot >= 0 ? this.bindings.label(SKILL_ACTIONS[slot]!) : T.skills.unset));
      const pips = el('div', 'pips');
      for (const g of c.supports[id]!) pips.append(el('span', g ? 'pip full' : 'pip'));
      b.append(body, pips);
      b.classList.toggle('chosen', id === this.chosen);
      b.classList.toggle('active', slot >= 0);
      return b;
    }));
    const text = skillText(this.chosen);
    const head = el('div', 'skill-head');
    head.innerHTML = icon(this.chosen);
    const words = el('div');
    words.append(el('h4', '', text.name), el('p', '', text.description));
    head.append(words);
    this.showRows(null);
    this.sheet.replaceChildren(head, this.rows, el('h5', '', T.skills.key), this.keys(c), el('p', 'dim', fill(T.skills.hint, { name: text.name })), el('h5', 'gem-title', T.supports.title), el('p', 'dim', T.supports.hint), this.sockets(c), ...this.gems(c));
  }

  /** Chiffres actuels, ou comparés à ceux qu'aurait la compétence avec ces gemmes. */
  private showRows(gems: readonly (string | null)[] | null): void {
    const c = this.character!;
    const now = skillRows(c.skill(this.chosen), c.stats);
    const next = gems && skillRows(c.skillWith(this.chosen, gems), c.stats);
    this.rows.replaceChildren(...now.map((r, i) => {
      const line = el('div');
      const n = next?.[i];
      const changed = n && Math.abs(n.value - r.value) > 1e-6;
      line.append(el('span', '', r.label), el('b', '', r.text));
      if (changed) line.append(el('b', n.value < r.value === r.lowerIsBetter ? 'better' : 'worse', `→ ${n.text}`));
      return line;
    }));
  }

  private keys(c: Character): HTMLElement {
    const row = el('div', 'skill-slots');
    row.append(...c.loadout.map((id, i) => {
      const b = this.button('cell', () => { c.assign(i, this.chosen); this.refresh(); });
      b.innerHTML = icon(id);
      if (id) b.title = skillText(id).name;
      b.append(el('i', '', this.bindings.label(SKILL_ACTIONS[i]!)));
      b.classList.toggle('chosen', id === this.chosen);
      return b;
    }));
    return row;
  }

  private gemCard(gem: string, note: string, placed: boolean, onClick: () => void): HTMLButtonElement {
    const t = supportText(gem);
    const b = this.button(placed ? 'gem full' : 'gem', onClick);
    b.dataset.gem = gem;
    b.innerHTML = icon('gemme');
    const body = el('div');
    body.append(el('b', '', t.name), el('p', 'better', `+ ${t.good}`), el('p', 'worse', `− ${t.bad}`), el('p', 'dim', note));
    b.append(body);
    return b;
  }

  private previewed(b: HTMLButtonElement, gems: readonly (string | null)[]): HTMLButtonElement {
    b.addEventListener('mouseenter', () => this.showRows(gems));
    b.addEventListener('mouseleave', () => this.showRows(null));
    return b;
  }

  private sockets(c: Character): HTMLElement {
    const placed = c.supports[this.chosen]!;
    const row = el('div', 'sockets');
    row.append(...placed.map((g, i) => {
      if (!g) return el('div', 'gem empty', T.supports.free);
      const card = this.gemCard(g, T.supports.remove, true, () => { c.socket(this.chosen, i, null); this.refresh(); });
      return this.previewed(card, placed.map((x, k) => (k === i ? null : x)));
    }));
    return row;
  }

  private gems(c: Character): HTMLElement[] {
    const placed = c.supports[this.chosen]!;
    const free = placed.indexOf(null);
    const owned = Object.keys(DATA.supports).filter((g) => c.freeGems(g) > 0);
    const fitting = owned.filter((g) => c.fits(g, this.chosen) && !placed.includes(g));
    const others = owned.filter((g) => !c.fits(g, this.chosen));
    const list = el('div', 'gems');
    list.append(...fitting.map((g) => {
      const b = this.gemCard(g, free < 0 ? T.supports.full : fill(T.supports.available, { n: c.freeGems(g) }), false, () => { c.socket(this.chosen, free, g); this.refresh(); });
      b.disabled = free < 0;
      return free < 0 ? b : this.previewed(b, placed.map((x, k) => (k === free ? g : x)));
    }));
    const out: HTMLElement[] = fitting.length > 0 ? [list] : placed.every((g) => g === null) ? [el('p', 'dim', T.supports.none)] : [];
    if (others.length > 0) out.push(el('p', 'dim others', `${T.supports.others} : ${others.map((g) => `${supportText(g).name} (${c.known.filter((s) => c.fits(g, s)).map((s) => skillText(s).name).join(', ')})`).join(' · ')}`));
    return out;
  }
}
