import type { Sfx } from '../audio/sfx';
import { accept, claim, folkOf, giveUp, standing } from '../core/quests';
import { promised } from '../core/mounts';
import { pledged } from '../core/wardrobe';
import { isOutfit, lookName } from './wardrobe';
import type { World } from '../core/world';
import { DATA } from '../data';
import { fill, T } from '../i18n';
import { modText } from '../i18n/items';
import { goalText, person, rewardText } from '../i18n/village';
import { el } from './panels';

const t = T.village.quests;

export interface FolkHost {
  /** Portrait d'un villageois, tiré de son dessin. */
  face(who: string): HTMLElement;
  /** Une quête vient d'être payée. */
  paid(who: string, gem: string | null, mount: string | null, looks: string[]): void;
  close(): void;
}

/** Quête d'un villageois : la demande, l'avancée ou la récompense. */
export class FolkPanel {
  readonly root = el('div', 'panel folk');
  who = '';
  private world!: World;
  private sure = false;

  constructor(parent: HTMLElement, private readonly sfx: Sfx, private readonly host: FolkHost) {
    this.root.hidden = true;
    parent.append(this.root);
  }

  open(world: World): void {
    this.world = world;
    this.sure = false;
    this.root.hidden = false;
    this.sfx.play('talk', folkOf(DATA).indexOf(this.who) % 3);
    this.refresh();
  }

  close(): void {
    this.root.hidden = true;
  }

  private button(label: string, name: string, act: () => void): HTMLButtonElement {
    const b = el('button', name, label);
    b.type = 'button';
    b.addEventListener('click', act);
    return b;
  }

  private refresh(): void {
    const c = this.world.character, who = this.who, p = person(who), s = standing(DATA, c, who);
    const face = el('div', 'face'), words = el('div'), head = el('header'), body = el('section', 'quest'), foot = el('div', 'row');
    face.append(this.host.face(who));
    let line: string = t.rest;
    if (s.state !== 'rest') {
      line = s.favour ? T.village.favour : p.asks[s.step]!;
      if (s.state === 'ready') line = s.favour ? T.village.favourThanks : p.thanks[s.step]!;
      body.append(el('h5', '', s.favour ? t.favour : fill(t.step, { n: s.step + 1, total: DATA.quests.folk[who]!.length })), el('p', 'goal', goalText(s.task, s.n)));
      if (s.state !== 'offer') {
        const bar = el('div', 'progress'), done = el('div');
        done.style.width = `${(s.n / s.task.count) * 100}%`;
        bar.append(done);
        body.append(bar);
      }
      body.append(el('h5', '', t.reward), el('p', '', rewardText(s.task)));
      if (s.task.adds) body.append(el('p', '', fill(t.adds, { what: T.village.adds[s.task.adds as keyof typeof T.village.adds] })));
      const beast = s.favour ? null : promised(DATA, who, s.step + 1);
      if (beast && !c.mounts.has(beast)) body.append(el('p', 'better', fill(t.mount, { name: T.mounts.list[beast as keyof typeof T.mounts.list].name })));
      for (const id of s.favour ? [] : pledged(DATA, who, s.step + 1)) if (!c.wardrobe.owned.has(id)) body.append(el('p', 'better', fill(isOutfit(id) ? T.looks.rewardOutfit : T.looks.rewardWeapon, { name: lookName(id) })));
      if (s.task.gift) body.append(el('p', 'better', fill(t.gift, { mod: modText(s.task.gift) })));
      if (s.state === 'offer') {
        const full = c.village.quests.length >= DATA.quests.active;
        if (full) body.append(el('p', 'worse', fill(t.full, { n: DATA.quests.active })));
        else foot.append(this.button(t.accept, 'take', () => { if (accept(DATA, c, who)) { this.sfx.play('gem'); this.host.close(); } }));
      } else if (s.state === 'ready') {
        foot.append(this.button(t.claim, 'take', () => {
          const paid = claim(DATA, c, who, this.world.rng);
          if (!paid) return;
          this.sfx.play('levelUp');
          this.host.close();
          this.host.paid(who, paid.gem, paid.mount, paid.looks);
        }));
      } else {
        foot.append(this.button(this.sure ? t.giveUpSure : t.giveUp, 'drop', () => {
          if (!this.sure) { this.sure = true; this.refresh(); return; }
          giveUp(c, who);
          this.host.close();
        }));
      }
    }
    words.append(el('h3', '', `${p.name}, ${p.role}`), el('p', 'quip', `«\u00a0${line}\u00a0»`));
    head.append(face, words);
    foot.append(this.button(s.state === 'offer' ? t.later : T.village.close, 'bye', () => this.host.close()));
    this.root.replaceChildren(head, body, foot);
  }
}
