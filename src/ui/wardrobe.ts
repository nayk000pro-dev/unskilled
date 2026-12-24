import type { Character } from '../core/items';
import { cosmetic, dress, undress } from '../core/wardrobe';
import { DATA } from '../data';
import { armPortrait, heroPortrait, type Stock } from '../game/arm-art';
import { fill, T } from '../i18n';
import { el } from './panels';

const t = T.looks;
type Id = keyof typeof t.list;
const TYPES = ['briselame', 'faucheuse', 'tisse_vent', 'encriere'] as const;
export const lookName = (id: string): string => t.list[id as Id].name;
export const isOutfit = (id: string): boolean => DATA.cosmetics.outfits[id] !== undefined;
/** Vignette d'un cosmétique. */
export const lookPicture = (id: string, stock: Stock, hidden = false): HTMLCanvasElement => (isOutfit(id) ? heroPortrait(id, null, stock, false, hidden) : armPortrait(DATA.cosmetics.weapons[id]!.type, id, stock, hidden));

/** Écran des cosmétiques : le héros tel qu'il sera, les tenues et les apparences d'armes. Ouvert depuis les menus. */
export class WardrobeScreen {
  readonly root = el('div', 'overlay wardrobe');
  private c!: Character;
  private tab: 'outfits' | 'weapons' = 'outfits';
  /** Arme montrée dans les mains du héros. */
  private type: string = TYPES[0];

  constructor(parent: HTMLElement, private readonly stock: () => Stock, private readonly changed: () => void) {
    this.root.hidden = true;
    parent.append(this.root);
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  open(c: Character): void {
    this.c = c;
    this.type = c.kin;
    this.root.hidden = false;
    this.refresh();
    this.root.scrollTop = 0;
  }

  close(): void {
    this.root.hidden = true;
  }

  private button(name: string, text: string, act: () => void): HTMLButtonElement {
    const b = el('button', name, text);
    b.type = 'button';
    b.addEventListener('click', act);
    return b;
  }

  /** `id` nul : le dessin d'origine d'un type d'arme. */
  private card(id: string | null, type: string | null): HTMLElement {
    const w = this.c.wardrobe, own = !id || w.owned.has(id), worn = type ? (w.weapons[type] ?? null) === id : w.outfit === id, words = id ? t.list[id as Id] : null, rarity = id ? cosmetic(DATA, id)!.rarity : 'commune';
    const card = this.button(`mount ${rarity}${own ? '' : ' unknown'}${worn ? ' chosen' : ''}`, '', () => {
      if (!own || worn) return;
      if (type) this.type = type;
      if (id) dress(DATA, w, id);
      else undress(w, type!);
      this.changed();
      this.refresh();
    });
    // Verrouillé ou déjà porté, l'objet reste sélectionnable : son indice se lit aussi au clavier.
    card.setAttribute('aria-disabled', String(!own || worn));
    card.dataset.look = id ?? `origine-${type}`;
    const picture = el('div', 'picture');
    picture.append(id ? lookPicture(id, this.stock(), !own) : armPortrait(type!, null, this.stock()));
    card.append(picture, el('i', 'rarity', T.mounts.rarity[rarity]), el('b', '', own ? words?.name ?? t.plain : t.unknown), el('p', '', own ? words?.text ?? t.plainText[type as keyof typeof t.plainText] : (words as { hint?: string }).hint ?? ''), el('i', 'state', worn ? t.worn : own ? t.wear : t.locked));
    return card;
  }

  private refresh(): void {
    const w = this.c.wardrobe, { outfits, weapons } = DATA.cosmetics, stock = this.stock(), top = this.root.querySelector('.looks')?.scrollTop ?? 0;
    const id = w.weapons[this.type] ?? null, bare = !id && this.c.adventure && !this.c.equipment.arme && this.type === 'briselame' && this.c.kin === 'briselame';
    const arm = { type: bare ? 'parapluie' : this.type, id };
    const stage = el('div', 'stage'), poses = el('div', 'poses'), list = el('div', 'looks'), tabs = el('div', 'tabs');
    poses.append(heroPortrait(w.outfit, arm, stock), heroPortrait(w.outfit, arm, stock, true));
    stage.append(poses, el('b', '', lookName(w.outfit)), el('p', '', arm.id ? lookName(arm.id) : t.plain));
    if (!this.c.adventure) stage.append(el('p', 'dim', t.old));
    const count = (all: Record<string, unknown>) => fill(T.powers.count, { n: Object.keys(all).filter((id) => w.owned.has(id)).length, total: Object.keys(all).length });
    for (const [id, name, all] of [['outfits', t.outfits, outfits], ['weapons', t.weapons, weapons]] as const) {
      const b = this.button(id === this.tab ? 'on' : '', name, () => { this.tab = id; this.refresh(); this.root.querySelector('.looks')!.scrollTop = 0; });
      b.append(el('small', '', count(all)));
      tabs.append(b);
    }
    const grid = (cards: HTMLElement[]) => { const g = el('div', 'look-grid'); g.append(...cards); return g; };
    if (this.tab === 'outfits') list.append(grid(Object.keys(outfits).map((id) => this.card(id, null))));
    else for (const type of TYPES) list.append(el('h4', '', t.types[type]), grid([null, ...Object.keys(weapons).filter((id) => weapons[id]!.type === type)].map((id) => this.card(id, type))));
    const side = el('div', 'side');
    side.append(tabs, list);
    const body = el('div', 'body');
    body.append(stage, side);
    this.root.replaceChildren(el('h1', '', t.title), el('p', 'dim', t.hint), body, this.button('back', T.bindings.back, () => this.close()));
    list.scrollTop = top;
  }
}
