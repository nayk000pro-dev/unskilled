import type { Bindings } from '../game/bindings';
import { T } from '../i18n';
import { withKeys } from './keys';

/** Carnet de Tremblin : toutes les règles du jeu, à relire depuis le menu. */
export class Book {
  private readonly root = document.createElement('div');
  private readonly page = document.createElement('div');

  constructor(parent: HTMLElement, private readonly bindings: Bindings, story: () => void) {
    const t = T.tutorial.book;
    this.root.className = 'overlay book';
    this.root.hidden = true;
    const title = document.createElement('h1');
    title.textContent = t.title;
    const intro = document.createElement('p');
    intro.textContent = t.intro;
    this.page.className = 'pages';
    const back = document.createElement('button');
    back.type = 'button';
    back.textContent = t.back;
    back.addEventListener('click', () => { back.blur(); this.close(); });
    const replay = document.createElement('button');
    replay.type = 'button';
    replay.className = 'replay';
    replay.textContent = T.story.replay;
    replay.addEventListener('click', () => { replay.blur(); story(); });
    const row = document.createElement('div');
    row.className = 'row';
    row.append(replay, back);
    this.root.append(title, intro, this.page, row);
    parent.append(this.root);
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  open(): void {
    this.page.replaceChildren(...T.tutorial.book.sections.map((s) => {
      const section = document.createElement('section');
      const name = document.createElement('h3');
      name.textContent = s.title;
      const list = document.createElement('ul');
      list.append(...s.lines.map((line) => {
        const li = document.createElement('li');
        li.append(...withKeys(line, this.bindings));
        return li;
      }));
      section.append(name, list);
      return section;
    }));
    this.root.hidden = false;
    this.root.scrollTop = 0;
  }

  close(): void {
    this.root.hidden = true;
  }
}
