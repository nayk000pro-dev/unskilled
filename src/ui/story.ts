import { T } from '../i18n';
import { SCENES, type SceneId, SIZE } from './story-art';

/** Part de la hauteur que prend l'image. */
const FLOOR = 0.79;

/** Récits illustrés : l'introduction et la fin provisoire. Chaque page se passe d'un clic, le tout d'un seul appui sur Échap. */
export class Story {
  private readonly root = document.createElement('div');
  private readonly canvas = document.createElement('canvas');
  private readonly text = document.createElement('p');
  private readonly dots = document.createElement('div');
  private pages: readonly { scene: string; text: string }[] = [];
  private page = 0;
  private born = 0;
  private frame = 0;
  private done: (() => void) | null = null;

  constructor(parent: HTMLElement) {
    this.root.className = 'story';
    this.root.hidden = true;
    const bar = document.createElement('footer'), next = document.createElement('button'), skip = document.createElement('button');
    next.type = skip.type = 'button';
    next.className = 'story-next';
    skip.className = 'story-skip';
    next.textContent = T.story.next;
    skip.textContent = T.story.skip;
    skip.addEventListener('click', (e) => { e.stopPropagation(); this.close(); });
    this.dots.className = 'dots';
    bar.append(skip, this.dots, next);
    this.root.append(this.canvas, this.text, bar);
    this.root.addEventListener('click', () => this.next());
    parent.append(this.root);
  }

  get isOpen(): boolean {
    return this.done !== null;
  }

  open(id: keyof typeof T.story.tales, done: () => void): void {
    this.pages = T.story.tales[id];
    this.done = done;
    this.dots.replaceChildren(...this.pages.map(() => document.createElement('i')));
    this.root.hidden = false;
    this.root.classList.remove('leaving');
    this.show(0);
    cancelAnimationFrame(this.frame);
    this.draw();
  }

  /** Vrai si la touche a servi. */
  key(code: string): boolean {
    if (!this.isOpen) return false;
    if (code === 'Escape') this.close();
    else if (code === 'Enter' || code === 'Space' || code === 'ArrowRight') this.next();
    return true;
  }

  private show(page: number): void {
    this.page = page;
    this.born = performance.now();
    this.text.textContent = this.pages[page]!.text;
    [...this.dots.children].forEach((d, i) => d.classList.toggle('on', i === page));
    // Relance le fondu du texte et de l'image.
    for (const el of [this.text, this.canvas]) { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; }
  }

  private next(): void {
    // Un double clic ne saute pas une page sans la montrer.
    if (!this.isOpen || performance.now() - this.born < 300) return;
    if (this.page + 1 < this.pages.length) this.show(this.page + 1);
    else this.close();
  }

  private close(): void {
    const done = this.done;
    if (!done) return;
    this.done = null;
    this.root.classList.add('leaving');
    setTimeout(() => {
      if (this.isOpen) return;
      this.root.hidden = true;
      cancelAnimationFrame(this.frame);
    }, 600);
    done();
  }

  private readonly draw = (): void => {
    this.frame = requestAnimationFrame(this.draw);
    const k = Math.min(1.5, devicePixelRatio), w = Math.round(this.root.clientWidth * k), h = Math.round(this.root.clientHeight * k);
    if (w === 0) return;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    const c = this.canvas.getContext('2d')!, floor = h * FLOOR, s = Math.max(floor / SIZE.height, (w * 0.8) / SIZE.width);
    // Le texte a sa place sous l'image.
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#171030';
    c.fillRect(0, 0, w, h);
    c.setTransform(s, 0, 0, s, (w - SIZE.width * s) / 2, floor - SIZE.height * s);
    SCENES[this.pages[this.page]!.scene as SceneId](c, (performance.now() - this.born) / 1000);
  };
}
