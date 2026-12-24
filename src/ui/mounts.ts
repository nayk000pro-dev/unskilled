import { boost, mountsOf } from '../core/mounts';
import type { Character } from '../core/items';
import type { World } from '../core/world';
import { DATA } from '../data';
import type { Bindings } from '../game/bindings';
import { mountPortrait } from '../game/mount-art';
import { fill, T } from '../i18n';
import { withKeys } from './keys';
import { el } from './panels';

const t = T.mounts;

/** Écran des montures : celles qu'on a, celle qu'on a choisie, et l'ombre des autres avec un indice. */
export class MountsPanel {
  readonly root = el('div', 'panel mounts');
  private c!: Character;

  constructor(parent: HTMLElement, private readonly bindings: Bindings, private readonly chosen: (id: string) => void) {
    this.root.hidden = true;
    parent.append(this.root);
  }

  open(world: World): void {
    this.c = world.character;
    this.root.hidden = false;
    this.root.scrollTop = 0;
    this.refresh();
  }

  close(): void {
    this.root.hidden = true;
  }

  private card(id: string): HTMLElement {
    const { c } = this, own = c.mounts.has(id), ridden = c.mount === id, { rarity } = DATA.mounts.list[id]!, words = t.list[id as keyof typeof t.list];
    const card = el('button', `mount ${rarity}${own ? '' : ' unknown'}${ridden ? ' chosen' : ''}`);
    card.type = 'button';
    card.disabled = !own || ridden;
    card.dataset.mount = id;
    const picture = el('div', 'picture');
    picture.append(mountPortrait(id, !own));
    card.append(picture, el('i', 'rarity', t.rarity[rarity]), el('b', '', own ? words.name : t.unknown), el('span', 'speed', fill(t.speed, { n: Math.round(boost(DATA, id) * 100) })),
      el('p', '', own ? words.text : words.hint), el('i', 'state', own ? (ridden ? t.chosen : t.choose) : t.locked));
    card.addEventListener('click', () => { c.mount = id; this.chosen(id); this.refresh(); });
    return card;
  }

  private refresh(): void {
    const grid = el('div', 'mount-grid'), lead = el('p', 'lead'), all = mountsOf(DATA), title = el('h3', '', t.title);
    grid.append(...all.map((id) => this.card(id)));
    lead.append(...withKeys(this.c.mounts.size > 0 ? t.lead : t.empty, this.bindings));
    title.append(el('small', '', fill(T.powers.count, { n: this.c.mounts.size, total: all.length })));
    this.root.replaceChildren(title, lead, grid, el('p', 'dim', t.rules));
  }
}
