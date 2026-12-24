import Phaser from 'phaser';
import { Ambience } from './audio/ambience';
import { Music } from './audio/music';
import { Sfx } from './audio/sfx';
import { createDebugMenu } from './debug/menu';
import { Character } from './core/items';
import { moodOf } from './core/mood';
import { applySave, type Save, toSave } from './core/save';
import { endTrip, isBuilding, restock } from './core/village';
import { Rng } from './core/rng';
import { Tutorial } from './core/tutorial';
import { tally } from './core/secrets';
import { stageAt, stretchAt } from './core/zone';
import { DATA } from './data';
import { ArenaScene } from './game/ArenaScene';
import { Bindings, browserStore, detectLayout } from './game/bindings';
import { adopt } from './game/legacy';
import { Saves } from './game/saves';
import { Settings } from './game/settings';
import { bossText, fill, speakAs, T } from './i18n';
import { ControlsMenu } from './ui/controls';
import './ui/style.css';
import { Book } from './ui/book';
import { Story } from './ui/story';
import { CraftPanel } from './ui/craft';
import { Hud } from './ui/hud';
import { InventoryPanel, SkillsPanel, uiScale } from './ui/panels';
import { PassivesPanel } from './ui/tree';
import { stageName, VillagePanel } from './ui/village';
import { Ceremony, PowersPanel } from './ui/powers';
import { act, move, restore } from './ui/navigator';
import { watchPads } from './ui/pad';
import { type Game as Kept, Title } from './ui/title';
import { FolkPanel } from './ui/folk';
import { MountsPanel } from './ui/mounts';
import { merge, newWardrobe } from './core/wardrobe';
import { readWardrobe, writeWardrobe } from './game/closet';
import { WardrobeScreen } from './ui/wardrobe';
import { standing } from './core/quests';
import { Run, challengeOf, replay, weekOf } from './core/challenge';
import { Ladder } from './game/ladder';
import { Records } from './game/records';
import { ChallengeScreen, points } from './ui/challenge';

type Panel = InventoryPanel | SkillsPanel | PassivesPanel | CraftPanel | VillagePanel | FolkPanel | PowersPanel | MountsPanel;
type Screen = 'start' | 'pause' | 'dead' | 'done';

const app = document.getElementById('app')!;
const sfx = new Sfx();
const music = new Music(sfx);
const ambience = new Ambience(sfx);
// Les parties de l'ancien nom d'abord : réglages, touches et sauvegardes les lisent ensuite.
adopt(browserStore(), location.hash);
if (location.hash.startsWith('#reprise=')) history.replaceState(null, '', location.pathname);
const settings = new Settings(browserStore());
music.setVolume(settings.music);
sfx.setVolume(settings.sfx);
ambience.setVolume(settings.ambience);
const tutorial = new Tutorial(new Set(settings.tips ?? []), () => {
  settings.tips = [...tutorial.seen];
  settings.save();
});
const bindings = new Bindings(browserStore());
const hud = new Hud(document.body, bindings);
const inventory = new InventoryPanel(document.body, sfx);
const skills = new SkillsPanel(document.body, bindings);
const passives = new PassivesPanel(document.body);
const workshop = new CraftPanel(document.body, sfx);
const powers = new PowersPanel(document.body, bindings, (style) => { if (scene.world.wear(style)) { speakAs(style); sfx.play('power'); save(); } });
const mounts = new MountsPanel(document.body, bindings, (id) => { sfx.play('monture', Object.keys(DATA.mounts.list).indexOf(id)); if (scene.world.hero.riding) scene.world.hero.riding = id; save(); });
/** Une seule garde-robe pour toutes les parties. */
const wardrobe = newWardrobe(DATA);
readWardrobe(browserStore(), wardrobe);
const looks = new WardrobeScreen(document.body, () => scene.stock, () => { scene.outfit(); sfx.play('gem'); writeWardrobe(browserStore(), wardrobe); save(); });
const ceremony = new Ceremony(document.body, bindings);
/** L'aventure du Sans-Don : c'est elle qu'on propose d'abord. */
const ADVENTURE = DATA.powers.hero.id;
const saves = new Saves(browserStore());
const controlsMenu = new ControlsMenu(document.body, bindings);
const story = new Story(document.body);
const book = new Book(document.body, bindings, () => story.open('intro', () => {}));
void detectLayout(bindings);
const scene = new ArenaScene(sfx, hud, bindings);
const talk = new VillagePanel(document.body, sfx, {
  get stage() { return scene.stage; },
  setStage: (stage) => { scene.stage = stage; hud.destination = stageName(stage); },
  built: (id) => { stockUp(); scene.raise(id); save(); },
  book: () => book.open(),
  close: () => closePanel(),
});
const folk = new FolkPanel(document.body, sfx, {
  face: (who) => scene.portrait(who),
  paid: (who, gem, mount, looks) => {
    scene.thank(who);
    for (const id of looks) scene.adorned(id);
    if (mount) scene.tamed(mount);
    if (gem) hud.log(fill(T.supports.found, { name: T.supports.list[gem as keyof typeof T.supports.list].name }), '#8fe8ff');
    save();
  },
  close: () => closePanel(),
});
/** Villageois qui ont déjà commenté la dernière sortie. */
const commented = new Set<string>();
let ready = false;
/** Écran affiché, ou null en jeu. */
let screen: Screen | null = 'start';
let panel: Panel | null = null;
const PER_BOSS = DATA.zones.potager!.zonesPerBoss;
/** Rien n'est écrit avant que le joueur ait vraiment commencé ou repris une partie. */
let started = false;
/** Partie toute neuve : l'introduction se raconte au premier clic. */
let untold = false;
/** Défi en cours. Tant qu'il dure, rien ne s'écrit dans la partie du joueur. */
let trial: Run | null = null;
/** Partie mise de côté pendant le défi. */
let kept: Save | null = null;
/** Secondes depuis la victoire : le boss finit sa sortie avant le résultat. */
let wonFor = 0;
const records = new Records(browserStore());
/** L'adresse du serveur est donnée à la construction (`.env`). Sans elle, le classement reste caché. */
const ladder = new Ladder(browserStore(), import.meta.env.VITE_CLASSEMENT ?? '');

/** Une zone terminée compte comme passée, même si le joueur quitte sur l'écran de fin. */
function snapshot(): Save {
  const w = scene.world;
  return toSave(scene.character, { stage: scene.stage + (w.finished && !scene.arena && !scene.village ? 1 : 0), filter: w.lootFilter });
}

function save(): void {
  if (!ready || !started || trial) return;
  saves.write(snapshot());
  writeWardrobe(browserStore(), wardrobe);
  hud.saveNote(saves.blocked ? T.save.blocked : '');
}

/** Prend une classe, sans rien charger. */
function become(cls: string): void {
  const c = new Character(DATA, cls);
  c.wardrobe = wardrobe;
  scene.play(c);
  speakAs(scene.character.hero.id);
  saves.last = cls;
}

/** Passe à une autre classe : sa partie reprend, ou une neuve attend le premier clic. */
function choose(cls: string): void {
  save();
  const stored = saves.load(cls);
  started = false;
  become(cls);
  if (stored) { install(stored); return; }
  untold = true;
  scene.restart(Date.now() % 100000, { stage: 0, arena: false });
  scene.world.lootFilter = 'normal';
  show('start');
}

/** Lance une tentative. La partie du joueur est mise de côté, en mémoire comme dans le navigateur. */
function launchTrial(): void {
  if (!ready) return;
  if (!trial) { save(); kept = started ? snapshot() : null; }
  trial = new Run(DATA, challengeOf(DATA, weekOf(Date.now())));
  scene.play(trial.character);
  speakAs(trial.challenge.style);
  enterTrial();
  title.close();
}

function enterTrial(): void {
  wonFor = 0;
  scene.restart(trial!.challenge.seed, { run: trial! });
  resumeTrial();
}

function resumeTrial(): void {
  trialScreen.close();
  hud.menu(null);
  screen = null;
  scene.input_.reset();
  scene.paused = false;
}

/** Rend sa partie au joueur, telle qu'il l'avait laissée. */
function leaveTrial(): void {
  const mine = kept;
  trial = kept = null;
  trialScreen.close();
  trialScreen.tick(null);
  become(mine?.character.class ?? ADVENTURE);
  if (mine) install(mine);
  else {
    started = false;
    scene.restart(Date.now() % 100000, { stage: 0, arena: false });
    untold = true;
    show('start');
  }
  title.open();
}

const trialScreen = new ChallengeScreen(document.body, {
  records, ladder, bindings, launch: launchTrial, resume: resumeTrial, leave: leaveTrial,
  sound: (name) => sfx.play(name),
  controls: () => { controlsMenu.open(); restore(controlsMenu.root); },
  closed: () => title.resume(),
});

function showClasses(): void {
  const current = scene.character.cls;
  // Les quatre héros d'avant ne restent proposés que s'ils ont une partie en cours.
  hud.classes([ADVENTURE, ...Object.keys(DATA.heroes)].filter((id) => id === ADVENTURE || id === current || saves.load(id)).map((id) => {
    const s = id === current ? (started ? snapshot() : null) : saves.load(id);
    return { id, detail: s ? fill(T.classes.level, { n: s.character.level, zone: stageAt(s.stage, PER_BOSS).level }) : T.classes.new };
  }), current);
}

/** Parties déjà commencées, la courante d'abord. */
function keptGames(): Kept[] {
  const current = scene.character.cls;
  return [current, ...[ADVENTURE, ...Object.keys(DATA.heroes)].filter((id) => id !== current)].flatMap((id) => {
    const s = id === current && started ? snapshot() : saves.load(id);
    return s ? [{ id, name: T.classes.list[id as keyof typeof T.classes.list].name, detail: fill(T.classes.level, { n: s.character.level, zone: stageAt(s.stage, PER_BOSS).level }) }] : [];
  });
}

const title = new Title(document.body, {
  settings,
  outfit: () => wardrobe.outfit,
  games: keptGames,
  doomed: () => keptGames().find((g) => g.id === ADVENTURE) ?? null,
  wake: () => { sfx.unlock(); if (settings.full && !document.fullscreenElement) hud.onFull(); },
  sound: (name) => sfx.play(name),
  play: (id) => { if (id !== scene.character.cls) choose(id); resume(); },
  fresh: () => {
    save();
    install(toSave(new Character(DATA, ADVENTURE), { stage: 0, filter: 'normal' }));
    untold = true;
    resume();
  },
  looks: () => hud.onLooks(),
  challenge: () => trialScreen.brief(Date.now()),
  record: () => { const best = records.of(weekOf(Date.now())); return best ? points(best.score) : ''; },
  controls: () => { controlsMenu.open(); restore(controlsMenu.root); },
  volume: (kind, value, final) => { hud.onVolume(kind, value, final); hud.volumes(settings.music, settings.sfx, settings.ambience, settings.shake); },
  scale: (scale) => hud.onDisplay({ scale, numbers: settings.numbers, infos: settings.infos }),
  full: () => hud.onFull(),
  export: () => hud.onExport(),
  import: (done) => importSave(done),
  // Un onglet ouvert par le joueur ne peut pas se fermer seul : l'écran d'adieu prend le relais.
  quit: () => { save(); setTimeout(() => window.close(), 700); },
});

/** Clavier et manette dans les menus à curseur. Vrai si la touche a servi. */
function menuKey(raw: string, repeat = false, pad = false): boolean {
  if (controlsMenu.listening) { if (pad && raw === 'Escape') controlsMenu.cancel(); return pad; }
  if (story.isOpen) return pad && story.key(raw);
  if (ceremony.isOpen) return pad && ceremony.key(raw);
  const root = controlsMenu.isOpen ? controlsMenu.root : looks.isOpen ? looks.root : trialScreen.isOpen ? trialScreen.root : null;
  const step = (['up', 'left', 'down', 'right'] as const).find((a) => bindings.get(a) === raw), code = step ? `Arrow${step[0]!.toUpperCase()}${step.slice(1)}` : raw;
  if (!root) {
    // F1 à F12 et les touches seules (Maj, Ctrl…) gardent leur rôle.
    if (!title.isOpen || /^(F\d+|Shift|Control|Alt|Meta|Audio|Launch)/.test(raw)) return false;
    return title.key(code, repeat);
  }
  const dir = ({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as Record<string, [number, number]>)[code];
  if (dir) { if (root === trialScreen.root && trialScreen.scroll(dir[1])) return true; if (move(root, ...dir)) sfx.play('menuMove'); }
  else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') { if (!repeat) act(root); }
  else if (code === 'Escape') {
    if (repeat) return true;
    if (root === trialScreen.root) { trialScreen.back(); return true; }
    (controlsMenu.isOpen ? controlsMenu : looks).close();
    sfx.play('menuBack');
  } else return false;
  if (!controlsMenu.isOpen && !looks.isOpen) { if (trialScreen.isOpen) restore(trialScreen.root); else title.resume(); }
  return true;
}
addEventListener('keydown', (e) => {
  // Dans un champ de texte, les lettres s'écrivent : ni le menu ni le jeu ne les prennent.
  if (e.target instanceof HTMLInputElement && e.target.type === 'text' && trialScreen.root.contains(e.target) && !['Escape', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) {
    e.stopImmediatePropagation();
    if (e.key === 'Enter') { e.preventDefault(); e.target.parentElement?.querySelector('button')?.click(); }
    return;
  }
  if (e.ctrlKey || e.altKey || e.metaKey || (e.target as HTMLElement).closest?.('.debug') || !menuKey(e.code, e.repeat)) return;
  e.preventDefault();
  e.stopImmediatePropagation();
}, true);
watchPads((code) => menuKey(code, false, true));

/** Installe une partie et revient à l'écran de départ. */
function install(data: Save): void {
  if (data.character.class !== scene.character.cls) become(data.character.class);
  const progress = applySave(data, scene.character, DATA);
  scene.outfit();
  speakAs(scene.character.hero.id);
  if (scene.character.village.here) enterVillage(progress.stage);
  else scene.restart(Date.now() % 100000, { stage: progress.stage, arena: false });
  scene.world.lootFilter = progress.filter;
  untold = false;
  started = true;
  save();
  show('start');
}

/** L'étal suit la meilleure étape atteinte, pas celle où l'on retourne. */
function stockUp(): void {
  const c = scene.character;
  restock(DATA, c, stageAt(c.village.best, PER_BOSS).level, new Rng(Date.now()));
}

function enterVillage(stage: number): void {
  scene.restart(1, { stage, arena: false, village: true });
  hud.destination = stageName(stage);
  stockUp();
}

/** Quitte la zone pour le refuge. Une zone inachevée sera à refaire. */
function goHome(): void {
  const c = scene.character, filter = scene.world.lootFilter;
  const done = scene.world.finished;
  if (!done) endTrip(c, scene.stage, scene.world.falls > 0 || scene.world.hero.dead ? 'death' : 'none');
  c.village.visits++;
  commented.clear();
  enterVillage(done ? c.village.best : scene.stage);
  scene.world.lootFilter = filter;
  leaveScreen();
}

const continueLabel = () => (started ? scene.village ? fill(T.village.continueHere, { level: scene.character.level }) : fill(T.save.continue, { level: scene.character.level, zone: scene.level }) : '');
const toggleDebug = createDebugMenu(document.body, () => (ready ? scene : null));

function resume(): void {
  if (!ready) return;
  sfx.unlock();
  if (untold) {
    untold = false;
    story.open('intro', resume);
    return;
  }
  if (screen === 'done') scene.restart(Date.now() % 100000, scene.arena ? { level: scene.level + 1 } : { stage: scene.stage + 1 });
  else if (screen === 'dead') {
    if (scene.arena) scene.restart(scene.seed);
    else scene.world.respawn();
  }
  leaveScreen();
}

function leaveScreen(): void {
  screen = null;
  started = true;
  scene.input_.reset();
  scene.paused = false;
  hud.menu(null);
  save();
}

function show(kind: Screen): void {
  closePanel();
  screen = kind;
  scene.paused = true;
  if (trial) {
    if (!trial.over) trialScreen.pause(trial);
    else trialScreen.result(trial, records.add(trial.challenge.week, { score: trial.score.total, seconds: Math.round(trial.time), won: trial.state === 'won' }));
    return;
  }
  const w = scene.world;
  // Le dernier souverain connu vient de tomber pour la première fois : fin provisoire, en attendant l'Automne.
  const last = kind === 'done' && !scene.arena && w.zone?.boss?.id === DATA.route.start.at(-1)!.boss && scene.character.village.best <= scene.stage;
  // La sortie est finie : breuvages et route risquée s'arrêtent là.
  if (kind === 'done' && !scene.arena) endTrip(scene.character, scene.stage + 1, w.zone?.boss ? 'boss' : w.zone?.risk ? 'risk' : w.falls > 0 ? 'death' : 'zone');
  save();
  showClasses();
  hud.tipsOver(tutorial.finished);
  if (kind === 'done') {
    const time = `${Math.floor(w.time / 60)} min ${String(Math.floor(w.time % 60)).padStart(2, '0')} s`;
    const next = stageAt(scene.stage + 1, PER_BOSS);
    const secrets = tally(w), stats = fill(T.doneStats, { level: w.level, time, kills: w.kills, deaths: scene.deaths }) + (secrets.total > 0 ? ` ${fill(T.secrets.tally, secrets)}` : '');
    const beaten = w.zone?.boss, ahead = stretchAt(DATA, next.level), region = (id: string) => T.regions[id as keyof typeof T.regions];
    hud.menu(kind, beaten ? `${bossText(beaten.id).beaten} ${stats}` : stats, next.boss ? bossText(ahead.boss).challenge : (!scene.arena && w.zone?.id !== ahead.zone && region(ahead.zone).arrive) || fill(T.next, { n: next.level }), beaten ? bossText(beaten.id).done : region(w.zone?.id ?? 'potager').done, scene.arena ? '' : T.village.go, scene.arena ? '' : T.village.nudge);
  } else hud.menu(kind, '', kind === 'start' ? continueLabel() : scene.arena ? T.retryArena : T.retry, kind === 'dead' ? T.dead[w.zone?.boss ? 'boss' : (w.zone?.id as 'neiges') ?? 'potager'] ?? T.dead.potager : '',
    scene.arena || scene.village ? '' : kind === 'start' ? '' : T.village.goPause);
  if (last) story.open('three', () => {});
}

function closePanel(): void {
  if (!panel) return;
  panel.close();
  panel = null;
  document.body.classList.remove('reading');
  scene.input_.reset();
  scene.paused = false;
  save();
}

/** Ouvre un panneau, ou le ferme s'il est déjà là. Le jeu attend pendant ce temps. */
function togglePanel(target: Panel): void {
  const same = panel === target;
  closePanel();
  if (same || scene.world.hero.dead) return;
  panel = target;
  document.body.classList.add('reading');
  scene.paused = true;
  if (target === inventory || target === workshop || target === talk || target === folk || target === powers || target === mounts) target.open(scene.world as never);
  else target.open(scene.character as never);
}

hud.onStart = () => {
  (document.activeElement as HTMLElement | null)?.blur();
  resume();
};
hud.onHome = () => {
  (document.activeElement as HTMLElement | null)?.blur();
  sfx.unlock();
  goHome();
};
hud.onControls = () => controlsMenu.open();
hud.onBook = () => book.open();
hud.onLooks = () => { sfx.unlock(); looks.open(scene.character); };
hud.onNew = () => {
  install(toSave(new Character(DATA, scene.character.cls), { stage: 0, filter: 'normal' }));
  untold = true;
};
hud.onClass = choose;
hud.onTitle = () => { save(); sfx.play('menuBack'); title.open(); };
hud.volumes(settings.music, settings.sfx, settings.ambience, settings.shake);
scene.shake = settings.shake;
const display = (): void => { hud.display(settings); scene.uiScale = uiScale(); scene.numbersShown = settings.numbers; };
addEventListener('resize', () => { hud.fit(); scene.uiScale = uiScale(); });
display();
hud.onDisplay = (d) => { Object.assign(settings, d); settings.save(); display(); };
hud.onFull = () => {
  if (document.fullscreenElement) { void document.exitFullscreen(); return; }
  // Là où le navigateur le permet, Échap reste au jeu : le maintenir quitte le plein écran.
  document.documentElement.requestFullscreen().then(() => (navigator as { keyboard?: { lock(keys: string[]): Promise<void> } }).keyboard?.lock(['Escape'])).catch(() => {});
};
document.addEventListener('fullscreenchange', () => {
  title.refresh();
  if (document.hidden) return;
  settings.full = !!document.fullscreenElement;
  settings.save();
});
hud.onVolume = (kind, value, final) => {
  settings[kind] = value;
  if (kind === 'shake') scene.shake = value;
  else (kind === 'music' ? music : kind === 'ambience' ? ambience : sfx).setVolume(value);
  if (!final) return;
  // Un son court fait entendre le nouveau réglage.
  sfx.unlock();
  if (kind === 'sfx') sfx.play('heavy');
  settings.save();
};
hud.onTips = () => {
  const over = tutorial.finished;
  if (over) tutorial.restart();
  else tutorial.skip(Object.keys(DATA.forms));
  hud.tipsOver(!over);
  hud.saveNote(over ? T.settings.replayed : T.settings.skipped);
};
hud.onExport = () => saves.export(snapshot());
const importSave = (done: (ok: boolean) => void = () => {}): void => saves.import((file) => {
  const data = file && DATA.forms[file.character.class] ? file : null;
  if (data) {
    if (data.character.wardrobe) merge(DATA, wardrobe, data.character.wardrobe, true);
    install(data);
  }
  hud.saveNote(data ? T.save.imported : T.save.invalid);
  done(!!data);
});
hud.onImport = () => importSave();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: app,
  banner: false,
  audio: { noAudio: true },
  // Sans ce réglage, Phaser ralentit le jeu pendant une seconde après chaque à-coup.
  fps: { smoothStep: false },
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
  scene: [],
});
scene.onReady = () => {
  ready = true;
  const last = saves.last && DATA.forms[saves.last] ? saves.last : saves.load(DATA.hero.id) ? DATA.hero.id : ADVENTURE;
  const stored = saves.load(last);
  // Celui qui a déjà joué avant l'arrivée des conseils n'en a pas besoin.
  if (settings.tips === null && Object.keys(DATA.heroes).some((id) => (saves.load(id)?.character.level ?? 1) >= 4)) tutorial.skip(Object.keys(DATA.forms));
  if (stored) install(stored);
  else { untold = true; become(last); scene.restart(scene.seed); showClasses(); }
  hud.tipsOver(tutorial.finished);
  if (saves.blocked) hud.saveNote(T.save.blocked);
  title.ready();
  setInterval(() => !screen && save(), 15000);
  window.addEventListener('pagehide', save);
  scene.onAward = (boss) => {
    const m = DATA.powers.majors.find((q) => q.boss === boss)!, c = scene.character;
    closePanel();
    scene.paused = true;
    scene.input_.reset();
    document.body.classList.add('reading');
    sfx.play('power');
    ceremony.open(boss, c.adventure!.styles.includes(c.hero.id), (take) => {
      document.body.classList.remove('reading');
      scene.input_.reset();
      scene.paused = false;
      if ('style' in m && take && scene.world.wear(m.style, true)) speakAs(m.style);
      else scene.dawn(scene.world.hero.x, scene.world.hero.y, 0.8);
      save();
    });
  };
  scene.onThunder = () => ambience.thunder();
  scene.onExit = () => {
    if (trial) { trial.next(); enterTrial(); return; }
    if (!scene.village) { show('done'); return; }
    // Le portail du refuge mène droit à l'étape choisie.
    const filter = scene.world.lootFilter;
    scene.restart(Date.now() % 100000, { stage: scene.stage, arena: false });
    scene.world.lootFilter = filter;
    save();
  };
  scene.onTalk = (id) => {
    if (isBuilding(id)) { talk.place = id; togglePanel(talk); return; }
    const life = scene.world.life!, a = life.get(id)!, c = scene.character;
    if (a.kind === 'chat' || a.kind === 'chien' || a.kind === 'pingouin' || a.kind === 'crabe') { scene.pet(a); return; }
    if (standing(DATA, c, id).state !== 'rest') { folk.who = id; togglePanel(folk); return; }
    // Rien à demander : quelques mots, d'abord sur la dernière sortie.
    const news = c.village.news, fresh = news !== 'none' && !commented.has(id);
    commented.add(id);
    const n = scene.world.rng.int(0, fresh ? T.village.news[news].length - 1 : 2);
    life.speak(a, fresh ? `news.${news}.${n}` : `line.${id}.${n}`, 4);
    sfx.play('talk', n);
  };
  scene.input_.onKey = (code) => {
    if (story.key(code) || ceremony.key(code)) return;
    if (controlsMenu.isOpen) {
      if (code === 'Escape') controlsMenu.close();
      return;
    }
    if (looks.isOpen) {
      if (code === 'Escape') looks.close();
      return;
    }
    if (book.isOpen) {
      if (code === 'Escape' || code === 'Enter') book.close();
      return;
    }
    // Pendant un défi : ni triche, ni changement d'équipement.
    if (trial) {
      if (screen) return;
      if (code === 'Escape' && !trial.over) show('pause');
      if (code === bindings.get('map')) hud.minimap.toggle();
      return;
    }
    if (code === 'F1') toggleDebug();
    if (screen) {
      if (code === 'Enter' || (code === 'Escape' && screen === 'pause')) resume();
      return;
    }
    if (panel === inventory && inventory.key(code)) return;
    if (code === 'Escape') {
      if (panel) closePanel();
      else if (!scene.world.hero.dead) show('pause');
    }
    if (code === bindings.get('inventory')) togglePanel(inventory);
    if (code === bindings.get('skills')) togglePanel(skills);
    if (code === bindings.get('passives')) togglePanel(passives);
    if (code === bindings.get('powers')) {
      if (scene.character.adventure) togglePanel(powers);
      else hud.log(T.powers.old, '#ffe27a');
    }
    if (code === bindings.get('mounts')) togglePanel(mounts);
    if (code === bindings.get('craft')) togglePanel(workshop);
    if (code === bindings.get('map')) hud.minimap.toggle();
  };
  let deadShown = false;
  scene.events.on(Phaser.Scenes.Events.POST_UPDATE, (_: number, delta: number) => {
    const dt = Math.min(delta / 1000, 0.1);
    scene.sys.setVisible(!title.isOpen);
    ambience.setHidden(document.hidden || (title.isOpen && title.view !== 'options'));
    music.setMuffled(!story.isOpen && !title.isOpen && (screen !== null || panel !== null || ceremony.isOpen));
    // Sur l'écran des réglages, on entend l'ambiance telle qu'elle sera en jeu.
    ambience.setMuffled(panel !== null || screen === 'dead' || screen === 'done');
    ambience.update({ region: scene.village || scene.arena ? null : scene.world.zone?.id ?? null, weather: scene.weather.id, village: scene.village, fight: scene.world.enemies.some((e) => e.alive && e.state !== 'sleep' && !e.hidden) }, dt);
    music.update(title.isOpen ? 'title' : story.isOpen || screen === 'done' || scene.world.hero.dead ? 'calm' : moodOf(scene.world), dt, scene.world.zone?.boss?.id, scene.world.zone?.id);
    const before = tutorial.success;
    if (!scene.paused && !scene.arena && !trial) tutorial.step(scene.world, dt);
    if (before === null && tutorial.success !== null) sfx.play('gem');
    hud.guide(tutorial, scene.character.hero.id, !screen && !panel && !ceremony.isOpen && !scene.arena && !trial);
    trialScreen.tick(screen ? null : trial);
    if (trial?.state === 'won' && !screen && (wonFor += dt) > 3.4) show('done');
    const dead = scene.world.hero.dead;
    if (dead && !deadShown && !screen) setTimeout(() => scene.world.hero.dead && !screen && show('dead'), 900);
    deadShown = dead;
  });
  document.addEventListener('visibilitychange', () => { music.setHidden(document.hidden); ambience.setHidden(document.hidden || title.isOpen); });
  window.addEventListener('blur', () => !screen && !panel && !ceremony.isOpen && !scene.world.hero.dead && !trial?.over && show('pause'));
  // Accès pour les tests automatisés et la console.
  Object.assign(window, { unskilled: scene, unskilledSon: { music, ambience, tutorial, title, Music, replay } });
};
game.scene.add('arena', scene, true);
