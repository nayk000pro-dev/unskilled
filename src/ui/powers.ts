import type { Character } from '../core/items';
import type { World } from '../core/world';
import { DATA } from '../data';
import { type Bindings, SKILL_ACTIONS } from '../game/bindings';
import { bossText, fill, skillWords, T } from '../i18n';
import { icon } from './icons';
import { withKeys } from './keys';
import { skillText } from './panels';

type Major = (typeof DATA.powers.majors)[number];
type MinorId = (typeof DATA.powers.minors)[number]['id'];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text) e.textContent = text;
  return e;
}
const picture = (name: string): HTMLElement => { const e = el('div', 'emblem'); e.innerHTML = icon(name); return e; };

/** Nom et mode d'emploi du pouvoir d'un boss. */
function majorText(m: Major): { icon: string; name: string; text: string } {
  if ('style' in m) { const [name, text] = T.powers.styles[m.style as keyof typeof T.powers.styles] as [string, string]; return { icon: m.style, name, text }; }
  const t = skillText(m.skill);
  return { icon: m.skill, name: t.name, text: t.description };
}

/** Nom et mode d'emploi d'un pouvoir gagné aux étincelles. */
export function lessonText(id: string): { name: string; text: string } {
  const small = T.powers.small[id as MinorId];
  if (small) return { name: small[0]!, text: small[1]! };
  const [name, text] = skillWords(id, Object.values(DATA.heroes).find((h) => h.skills.includes(id))?.id ?? null);
  return { name, text };
}

const owns = (c: Character, m: Major): boolean => !!c.adventure && ('style' in m ? c.adventure.styles.includes(m.style) : c.adventure.skills.has(m.skill));

/** Écran des pouvoirs : ceux acquis, ceux qu'on vise, et des indices sur les autres. */
export class PowersPanel {
  readonly root = el('div', 'panel powers');
  private world: World | null = null;

  constructor(parent: HTMLElement, private readonly bindings: Bindings, private readonly wear: (style: string) => void) {
    this.root.hidden = true;
    parent.append(this.root);
  }

  open(world: World): void {
    this.world = world;
    this.root.hidden = false;
    this.root.scrollTop = 0;
    this.refresh();
  }

  close(): void {
    this.root.hidden = true;
  }

  private heading(title: string, hint: string, got?: number, total?: number): HTMLElement {
    const box = el('div', 'heading');
    const h = el('h4', '', title);
    if (total !== undefined) h.append(el('small', '', fill(T.powers.count, { n: got!, total })));
    box.append(h, el('p', 'dim', hint));
    return box;
  }

  private major(m: Major): HTMLElement {
    const c = this.world!.character, t = majorText(m);
    if (!owns(c, m)) {
      const card = el('div', 'power unknown');
      card.dataset.power = m.boss;
      const words = el('div');
      words.append(el('b', '', T.powers.unknown), el('p', '', T.powers.hints[m.boss as keyof typeof T.powers.hints]));
      card.append(picture(t.icon), words);
      return card;
    }
    const worn = 'style' in m && c.hero.id === m.style, card = el('div', worn ? 'power owned worn' : 'power owned'), words = el('div');
    card.dataset.power = m.boss;
    words.append(el('b', '', t.name), el('p', '', t.text));
    if (worn) words.append(el('i', 'state', T.powers.worn));
    else if ('style' in m) {
      const b = el('button', 'wear', this.world!.settled ? T.powers.wear : T.powers.fight);
      b.type = 'button';
      b.disabled = !this.world!.settled;
      b.addEventListener('click', () => { this.wear(m.style); this.refresh(); });
      words.append(b);
    } else { const p = el('p', 'dim'); p.append(...withKeys(T.powers.shared, this.bindings)); words.append(p); }
    card.append(picture(t.icon), words);
    return card;
  }

  /** Pouvoir gagné aux étincelles : acquis, visé, ou à viser d'un clic. */
  private lesson(id: string, known: boolean): HTMLElement {
    const c = this.world!.character, a = c.adventure!, t = lessonText(id), aimed = c.goal === id;
    const card = el('button', known ? 'power owned' : aimed ? 'power aimed' : 'power');
    card.type = 'button';
    card.disabled = known;
    card.dataset.power = id;
    const words = el('div');
    words.append(el('b', '', t.name), el('p', '', t.text));
    words.append(el('i', 'state', known ? T.powers.learnt : fill(aimed ? T.powers.aimed : T.powers.cost, aimed ? { n: a.sparks, cost: c.cost(id) } : { n: c.cost(id) })));
    if (aimed) { const bar = el('div', 'gain'), fillUp = el('span'); fillUp.style.width = `${Math.min(100, (a.sparks / c.cost(id)) * 100)}%`; bar.append(fillUp); words.append(bar); }
    card.append(picture(id), words);
    card.addEventListener('click', () => { if (c.canAim(id)) { a.aim = id; this.refresh(); } });
    return card;
  }

  private refresh(): void {
    const c = this.world!.character, a = c.adventure!, p = T.powers;
    const majors = el('div', 'power-grid'), minors = el('div', 'power-grid');
    majors.append(...DATA.powers.majors.map((m) => this.major(m)));
    minors.append(...DATA.powers.minors.map((m) => this.lesson(m.id, a.minors.has(m.id))));
    const styles = [...a.styles].sort((x, y) => Number(y === c.hero.id) - Number(x === c.hero.id)).flatMap((id) => {
      const grid = el('div', 'power-grid small'), all = DATA.heroes[id]!.skills;
      grid.append(...all.map((s) => this.lesson(s, a.skills.has(s))));
      return [this.heading(fill(p.skills, { name: p.styles[id as keyof typeof p.styles][0]! }), p.skillsHint, all.filter((s) => a.skills.has(s)).length, all.length), grid];
    });
    this.root.replaceChildren(el('h3', '', p.title), ...(a.styles.length === 0 ? [el('p', 'lead', p.start)] : []),
      this.heading(p.majors, p.majorsHint, DATA.powers.majors.filter((m) => owns(c, m)).length, DATA.powers.majors.length), majors,
      this.heading(p.minors, p.minorsHint, a.minors.size, DATA.powers.minors.length), minors, ...styles);
  }
}

/** Le Don d'un boss : un moment à part, plein écran. */
export class Ceremony {
  private readonly root = el('div', 'award');
  private done: ((take: boolean) => void) | null = null;
  private choice = false;
  private born = 0;

  constructor(parent: HTMLElement, private readonly bindings: Bindings) {
    this.root.hidden = true;
    parent.append(this.root);
  }

  get isOpen(): boolean {
    return this.done !== null;
  }

  /** `choice` : le héros porte déjà un style, il peut le garder. */
  open(boss: string, choice: boolean, done: (take: boolean) => void): void {
    const m = DATA.powers.majors.find((q) => q.boss === boss)!, t = majorText(m), p = T.powers, style = 'style' in m;
    this.done = done;
    this.choice = choice && style;
    this.born = performance.now();
    const box = el('div', 'award-box'), later = el('p', 'later'), row = el('div', 'row');
    box.append(el('p', 'kicker', fill(p.award, { boss: bossText(boss).short })), picture(t.icon), el('p', 'sort', style ? p.style : p.gift), el('h1', '', t.name), el('p', 'use', t.text));
    if (style) {
      const list = el('div', 'award-skills');
      m.gift.forEach((id, i) => { const s = el('div'); s.append(picture(id), el('b', '', skillText(id).name), el('i', '', this.bindings.label(SKILL_ACTIONS[i]!))); list.append(s); });
      box.append(el('p', 'sort', p.first), list);
      later.append(...withKeys(p.later, this.bindings));
    } else later.append(...withKeys(p.shared, this.bindings));
    const button = (text: string, take: boolean, main: boolean) => { const b = el('button', main ? 'start' : 'home', text); b.type = 'button'; b.addEventListener('click', () => this.close(take)); return b; };
    row.append(...(this.choice ? [button(p.take, true, true), button(p.keep, false, false)] : [button(p.go, true, true)]));
    box.append(row, later);
    this.root.replaceChildren(el('div', 'rays'), box);
    this.root.hidden = false;
  }

  /** Vrai si la touche a servi. */
  key(code: string): boolean {
    if (!this.isOpen) return false;
    if (code === 'Enter') this.close(true);
    else if (code === 'Escape') this.close(!this.choice);
    return true;
  }

  private close(take: boolean): void {
    // Le clic du dernier coup ne doit pas choisir à la place du joueur.
    if (!this.done || performance.now() - this.born < 900) return;
    const done = this.done;
    this.done = null;
    this.root.hidden = true;
    done(take);
  }
}
