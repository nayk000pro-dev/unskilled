/** Effets synthétisés avec Web Audio : aucun fichier son. */
export class Sfx {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private last = new Map<string, number>();
  private volume = 0.6;
  /** Place du prochain son, de -1 (gauche) à 1 (droite). */
  pan = 0;
  /** Léger écart de hauteur, tiré à chaque son de combat : deux coups ne sonnent jamais pareil. */
  private vary = 1;
  /** Force du son en cours. Les coups répétés s'effacent peu à peu, pour ne pas fatiguer l'oreille. */
  private level = 1;
  private crowd = { n: 0, at: 0 };

  /** Les navigateurs exigent un geste de l'utilisateur avant de produire du son. */
  unlock(): void {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.out = this.ctx.createGain();
      this.out.gain.value = this.volume;
      // Arrondit les pointes quand dix coups tombent à la fois. En dessous, rien ne change.
      const half = this.ctx.createGain(), soft = this.ctx.createWaveShaper();
      half.gain.value = 1 / SOFT_RANGE;
      soft.curve = Float32Array.from({ length: 2049 }, (_, i) => {
        const x = (i / 1024 - 1) * SOFT_RANGE, over = Math.abs(x) - 0.65;
        return over <= 0 ? x : Math.sign(x) * (0.65 + 0.33 * Math.tanh(over / 0.33));
      });
      this.out.connect(half).connect(soft).connect(this.ctx.destination);
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    void this.ctx.resume();
  }

  /** Contexte partagé avec la musique, une fois le son débloqué. */
  get audio(): AudioContext | null {
    return this.ctx;
  }

  setVolume(v: number): void {
    this.volume = v;
    if (this.out) this.out.gain.value = v;
  }

  private throttled(name: string, gap: number): boolean {
    const now = this.ctx!.currentTime;
    if (now - (this.last.get(name) ?? -1) < gap) return true;
    this.last.set(name, now);
    return false;
  }

  private burst = { at: -1, n: 0 };

  /** Trois bruits de coup au plus au même instant : au-delà on n'en distingue plus aucun, et les fabriquer fait sauter des images. */
  private packed(): boolean {
    const now = this.ctx!.currentTime, b = this.burst;
    if (now - b.at > 0.03) { b.at = now; b.n = 0; }
    return ++b.n > 3;
  }

  /** Plus les coups se suivent, plus chacun est discret : jusqu'à un tiers de sa force en pleine mêlée. */
  private hush(): number {
    const now = this.ctx!.currentTime, c = this.crowd;
    c.n = c.n * Math.exp(-(now - c.at) / 0.7) + 1; c.at = now;
    return Math.max(0.35, 1 / (1 + 0.16 * Math.max(0, c.n - 2)));
  }

  private way: StereoPannerNode | null = null;

  /** Envoie une source vers la sortie, du bon côté. */
  private send(g: GainNode): void {
    if (Math.abs(this.pan) < 0.06) { g.connect(this.out!); return; }
    // Toutes les couches d'un même bruit passent par la même sortie.
    if (!this.way) {
      this.way = this.ctx!.createStereoPanner();
      this.way.pan.value = Math.max(-0.7, Math.min(0.7, this.pan));
      this.way.connect(this.out!);
    }
    g.connect(this.way);
  }

  private tone(from: number, to: number, dur: number, gain: number, type: OscillatorType = 'sine', delay = 0): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from * this.vary, t);
    osc.frequency.exponentialRampToValueAtTime(to * this.vary, t + dur);
    g.gain.setValueAtTime(gain * this.level, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    this.send(g);
    osc.start(t);
    osc.stop(t + dur);
  }

  private hiss(from: number, to: number, dur: number, gain: number, delay = 0): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(from * this.vary, t);
    filter.frequency.exponentialRampToValueAtTime(to * this.vary, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain * this.level, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(g);
    this.send(g);
    // Départ au hasard dans le bruit, pour un grain différent à chaque fois.
    src.start(t, Math.random() * 0.4);
    src.stop(t + dur);
  }

  play(name: 'menuMove' | 'menuOk' | 'menuBack' | 'menuStart' | 'monture' | 'whistle' | 'skate' | 'spotlight' | 'swing' | 'finisher' | 'hit' | 'heavy' | 'kill' | 'telegraph' | 'slam' | 'hurt' | 'roll' | 'flask' | 'death' | 'ruade' | 'sillon' | 'toupie' | 'fendoir' | 'dernier_mot' | 'crush' | 'leap' | 'shout' | 'blast' | 'denied' | 'rupture' | 'shoot' | 'rush' | 'crash' | 'heal' | 'drop' | 'dropRare' | 'dropUnique' | 'burst' | 'pickup' | 'chest' | 'exit' | 'levelUp' | 'gem' | 'bow' | 'longbow' | 'thunk' | 'pierce' | 'thud' | 'trap' | 'snap' | 'gust' | 'rain' | 'unleash' | 'scratch' | 'splat' | 'splash' | 'rune' | 'summon' | 'fade' | 'brush' | 'siphon' | 'sweep' | 'grasp' | 'reap' | 'paraphe' | 'combo' | 'boom' | 'grow' | 'comboEnd' | 'fissure' | 'dig' | 'flower' | 'roar' | 'phase' | 'bossDown' | 'cold' | 'lightning' | 'poison' | 'freeze' | 'shatter' | 'arc' | 'plague' | 'build' | 'talk' | 'drink' | 'clink' | 'cluck' | 'meow' | 'woof' | 'eliteDown' | 'land' | 'coin' | 'squeak' | 'wager' | 'mock' | 'inhale' | 'sneeze' | 'atchi' | 'avalanche' | 'snowPush' | 'bip' | 'blaze' | 'bell' | 'secret' | 'power' | 'jump' | 'touch', step = 0): void {
    if (!this.ctx || this.throttled(name + step, 0.035)) return;
    if (CROWDED.has(name) && this.packed()) return;
    this.way = null;
    this.vary = VARIED.has(name) ? 0.93 + Math.random() * 0.14 : 1;
    this.level = VARIED.has(name) || name === 'kill' ? this.hush() * (SOFT[name] ?? 1) : 1;
    switch (name) {
      case 'build': for (const d of [0, 0.16, 0.32]) { this.tone(900, 420, 0.07, 0.22, 'square', d); this.tone(180, 70, 0.12, 0.5, 'triangle', d); } for (const [i, f] of [523, 659, 784, 1047].entries()) this.tone(f, f, 0.4, 0.13, 'triangle', 0.5 + i * 0.07); break;
      case 'talk': for (let i = 0; i < 4; i++) { const f = [150, 340, 230][step]! * (0.9 + Math.random() * 0.35); this.tone(f, f * 0.85, 0.07, 0.16, 'triangle', i * 0.085); } break;
      case 'drink': for (const [i, f] of [220, 270, 330].entries()) this.tone(f, f * 1.5, 0.09, 0.25, 'sine', i * 0.12); break;
      case 'skate': this.hiss(2600, 5200, 0.22, 0.2); this.tone(900, 1500, 0.16, 0.06, 'triangle'); break;
      case 'whistle': for (const d of [0, 0.13]) { this.tone(2050, 2150, d ? 0.3 : 0.1, 0.09, 'triangle', d); this.tone(2110, 2210, d ? 0.3 : 0.1, 0.05, 'square', d); } this.hiss(3200, 2600, 0.36, 0.05); break;
      case 'spotlight': this.tone(170, 90, 0.09, 0.3, 'square'); for (const [i, f] of [440, 554, 659, 880].entries()) this.tone(f, f, 0.5, 0.09, 'triangle', 0.15 + i * 0.09); break;
      case 'clink': this.tone(1500 + Math.random() * 200, 1200, 0.16, 0.05, 'triangle'); this.tone(420, 260, 0.06, 0.05, 'square'); break;
      case 'cluck': for (const d of [0, 0.09, 0.2]) this.tone(620, 380, 0.06, 0.12, 'triangle', d); break;
      case 'meow': this.tone(520, 760, 0.14, 0.12, 'sawtooth'); this.tone(760, 430, 0.26, 0.12, 'triangle', 0.13); break;
      case 'woof': for (const d of [0, 0.17]) { this.tone(330, 170, 0.09, 0.2, 'sawtooth', d); this.tone(210, 120, 0.1, 0.25, 'triangle', d); } break;
      // Chaque coup du combo monte un peu : on entend venir le dernier.
      case 'swing': this.hiss(2000 + step * 700, 600 + step * 150, 0.12, 0.3); this.tone(150 + step * 25, 80, 0.08, 0.12, 'triangle'); break;
      case 'finisher': this.hiss(3200, 260, 0.22, 0.5); this.tone(210, 60, 0.18, 0.3, 'triangle'); break;
      // Rond et court, sans claquement aigu : c'est le son qu'on entend le plus.
      case 'hit': this.tone(250, 90, 0.08, 0.26, 'triangle'); this.tone(140, 55, 0.1, 0.26); this.hiss(1700, 600, 0.05, 0.16); break;
      case 'heavy': this.tone(130, 34, 0.26, 0.6); this.tone(270, 80, 0.11, 0.24, 'triangle'); this.hiss(1500, 220, 0.14, 0.34); break;
      case 'kill': { const k = 1 + Math.min(6, step) * 0.06; this.tone(400 * k, 130 * k, 0.12, 0.16, 'triangle'); this.tone(160, 55, 0.12, 0.2); break; }
      case 'eliteDown': this.tone(120, 27, 0.7, 0.9); this.hiss(3000, 150, 0.5, 0.65); this.tone(1100, 180, 0.09, 0.26, 'square'); for (const [i, f] of [392, 523, 784].entries()) this.tone(f, f, 0.42, 0.13, 'triangle', 0.12 + i * 0.07); break;
      case 'land': this.tone(110, 40, 0.14, 0.4); this.hiss(700, 200, 0.12, 0.25); break;
      case 'telegraph': this.tone(330, 660, 0.18, 0.14, 'sawtooth'); break;
      // Plus la zone est large, plus le choc est grave et long.
      case 'slam': this.tone(125 - step * 18, 34 - step * 4, 0.22 + step * 0.1, 0.5 + step * 0.14); this.hiss(700, 120, 0.2 + step * 0.06, 0.4 + step * 0.08); break;
      case 'hurt': this.tone(210, 66, 0.22, 0.3, 'triangle'); this.tone(105, 38, 0.24, 0.45); this.hiss(1000, 280, 0.1, 0.25); break;
      case 'roll': this.hiss(600, 1800, 0.18, 0.2); break;
      // La voix de chaque monture : caquet, glissade, sonnette, tintement de bois.
      case 'monture':
        if (step === 0) for (const d of [0.05, 0.14, 0.25]) this.tone(560, 340, 0.07, 0.14, 'triangle', d);
        else if (step === 1) { this.tone(160, 520, 0.22, 0.14, 'sine', 0.05); this.hiss(400, 1600, 0.22, 0.12, 0.05); }
        else if (step === 2) for (const d of [0.05, 0.15]) { this.tone(1760, 1740, 0.32, 0.07, 'triangle', d); this.tone(2640, 2600, 0.22, 0.03, 'sine', d); }
        else for (const [i, f] of [392, 494, 587, 784].entries()) this.tone(f, f, 0.5, 0.09, 'triangle', 0.05 + i * 0.08);
        break;
      case 'jump': this.tone(210, 430, 0.13, 0.16); this.hiss(500, 1500, 0.12, 0.13); break;
      case 'menuMove': this.tone(1320, 1240, 0.07, 0.05, 'sine'); break;
      case 'menuOk': this.tone(880, 880, 0.22, 0.12, 'sine'); this.tone(1319, 1319, 0.34, 0.1, 'sine', 0.06); break;
      case 'menuBack': this.tone(880, 860, 0.14, 0.1, 'sine'); this.tone(587, 580, 0.24, 0.1, 'sine', 0.06); break;
      case 'menuStart': for (const [i, f] of [587, 740, 880, 1175, 1480].entries()) this.tone(f, f, 1.1, 0.1, 'sine', i * 0.08); break;
      case 'touch': this.tone(150, 70, 0.08, 0.2); this.hiss(900, 300, 0.07, 0.13); break;
      case 'flask': this.tone(400, 900, 0.22, 0.25); break;
      case 'ruade': this.hiss(300, 2400, 0.4, 0.55); this.tone(70, 190, 0.35, 0.5, 'triangle'); break;
      case 'sillon': this.hiss(900, 4200, 0.35, 0.5); this.tone(620, 140, 0.4, 0.35, 'sawtooth'); this.tone(90, 45, 0.25, 0.5); break;
      case 'toupie': this.hiss(700, 1900, 0.2, 0.45); this.tone(130, 85, 0.16, 0.25, 'triangle'); break;
      case 'fendoir': this.tone(150, 34, 0.4, 0.9); this.hiss(2600, 200, 0.22, 0.65); this.tone(1400, 500, 0.12, 0.16, 'square'); break;
      case 'dernier_mot': this.tone(120, 26, 0.75, 1); this.hiss(3800, 120, 0.5, 0.8); this.tone(880, 110, 0.45, 0.3, 'sawtooth'); break;
      // S'ajoute au bruit du coup quand une compétence touche.
      case 'crush': this.tone(95, 30, 0.22, 0.6); this.hiss(1500, 260, 0.12, 0.45); break;
      case 'leap': this.hiss(400, 1500, 0.3, 0.25); break;
      case 'shout': this.tone(260, 95, 0.6, 0.5, 'sawtooth'); this.tone(390, 140, 0.5, 0.22, 'square'); this.hiss(1100, 400, 0.5, 0.45); break;
      case 'blast': this.tone(140, 26, 0.55, 1); this.hiss(1800, 110, 0.4, 0.7); break;
      case 'denied': this.tone(150, 120, 0.09, 0.18, 'square'); break;
      case 'rupture': this.tone(900, 90, 0.5, 0.45, 'square'); this.hiss(4000, 600, 0.35, 0.45); break;
      case 'shoot': this.tone(330, 80, 0.13, 0.26, 'square'); this.tone(130, 50, 0.16, 0.42); this.hiss(1800, 500, 0.08, 0.26); break;
      case 'inhale': for (const [i, f] of [260, 330, 430].entries()) { this.tone(f, f * 1.35, 0.4, 0.13, 'triangle', i * 0.62); this.hiss(900 + i * 500, 2400 + i * 900, 0.45, 0.2); } break;
      case 'sneeze': this.hiss(5200, 300, 0.7, 0.8); this.tone(620, 90, 0.4, 0.4, 'sawtooth'); this.tone(110, 32, 0.5, 0.75); break;
      case 'atchi': this.tone(520, 760, 0.07, 0.1, 'triangle'); this.hiss(3400, 700, 0.2, 0.34); this.tone(680, 240, 0.13, 0.14, 'triangle', 0.05); break;
      case 'avalanche': this.hiss(1500, 220, 0.3, 0.36); this.tone(120, 42, 0.22, 0.36); break;
      case 'rush': this.hiss(300, 1100, 0.35, 0.35); break;
      case 'crash': this.tone(95, 40, 0.3, 0.6); this.hiss(700, 200, 0.2, 0.4); break;
      case 'heal': this.tone(620, 1240, 0.3, 0.16); break;
      case 'drop': this.tone(700, 520, 0.08, 0.14, 'triangle'); break;
      case 'dropRare': this.tone(660, 1320, 0.4, 0.3, 'triangle'); break;
      case 'dropUnique': this.tone(523, 1046, 0.7, 0.3, 'triangle'); this.tone(784, 1568, 0.9, 0.25, 'triangle'); this.hiss(3000, 7000, 0.6, 0.12); break;
      case 'burst': this.tone(150, 45, 0.25, 0.5); this.hiss(1400, 250, 0.2, 0.4); break;
      case 'pickup': this.tone(520, 780, 0.09, 0.2, 'triangle'); break;
      case 'chest': this.tone(300, 900, 0.5, 0.3, 'triangle'); this.hiss(400, 900, 0.25, 0.2); break;
      case 'exit': this.tone(440, 1320, 0.8, 0.3); break;
      case 'levelUp': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, f, 0.5, 0.22, 'triangle', i * 0.09)); break;
      // Un pouvoir s'éveille : un souffle qui monte, puis un accord clair qui reste.
      case 'power': this.hiss(400, 5200, 0.5, 0.3); this.tone(110, 220, 0.5, 0.5, 'sine'); for (const [i, f] of [392, 494, 587, 784, 1175].entries()) this.tone(f, f, 1.1 - i * 0.08, 0.15, 'triangle', 0.32 + i * 0.07); break;
      case 'gem': this.tone(1180, 1760, 0.35, 0.22, 'sine'); this.tone(1760, 2340, 0.4, 0.14, 'sine', 0.08); break;
      // La corde claque, puis la flèche siffle.
      case 'bow': this.tone(620, 170, 0.07, 0.24, 'sawtooth'); this.tone(150, 60, 0.11, 0.5); this.hiss(5200, 1300, 0.12, 0.34); break;
      case 'longbow': this.tone(480, 80, 0.16, 0.4, 'sawtooth'); this.tone(120, 32, 0.38, 0.9); this.hiss(6200, 500, 0.38, 0.65); break;
      // Une flèche qui se plante : un choc sourd et court, avec un claquement sec.
      case 'thunk': this.tone(230, 62, 0.13, 0.65); this.tone(1100, 320, 0.035, 0.3, 'square'); this.hiss(2600, 500, 0.06, 0.45); break;
      case 'pierce': this.tone(170, 34, 0.32, 0.9); this.tone(1500, 260, 0.09, 0.26, 'sawtooth'); this.hiss(4200, 300, 0.2, 0.65); break;
      case 'thud': this.tone(300, 120, 0.06, 0.2, 'triangle'); this.hiss(1400, 500, 0.05, 0.16); break;
      case 'trap': this.tone(520, 340, 0.06, 0.22, 'square'); this.tone(700, 500, 0.05, 0.15, 'square', 0.07); break;
      case 'snap': this.tone(900, 120, 0.12, 0.4, 'square'); this.tone(140, 45, 0.25, 0.6); this.hiss(2400, 400, 0.15, 0.4); break;
      case 'gust': this.hiss(300, 1500, 0.5, 0.5); this.hiss(900, 300, 0.7, 0.3); break;
      case 'rain': this.hiss(5200, 1800, 0.12, 0.2); break;
      // Encre : grattement de plume, éclaboussures graves, combo qui monte d'une note par réaction.
      case 'scratch': this.hiss(3800, 1500, 0.09, 0.26); this.tone(420, 180, 0.07, 0.2, 'triangle'); break;
      case 'splat': this.tone(280, 80, 0.11, 0.5); this.hiss(1500, 400, 0.09, 0.4); break;
      case 'splash': this.tone(170, 38, 0.34, 0.8); this.hiss(2200, 240, 0.3, 0.6); this.tone(480, 900, 0.12, 0.14, 'sine', 0.05); break;
      case 'rune': this.tone(740, 990, 0.14, 0.14, 'triangle'); this.hiss(4200, 2200, 0.1, 0.16); break;
      case 'summon': this.tone(180, 520, 0.18, 0.3); this.tone(520, 780, 0.12, 0.16, 'triangle', 0.12); break;
      case 'grow': this.tone(90, 300, 0.3, 0.6, 'sawtooth'); this.hiss(400, 1800, 0.25, 0.35); break;
      case 'fade': this.tone(420, 140, 0.16, 0.18); break;
      case 'brush': this.hiss(600, 3200, 0.3, 0.55); this.tone(110, 55, 0.24, 0.5); break;
      case 'siphon': this.tone(300, 60, 0.9, 0.4); this.hiss(1200, 200, 0.9, 0.35); break;
      // Ombre : souffle de lame qui tourne, murmure qui monte, puis récolte grave avec un tintement.
      case 'sweep': for (const d of [0, 0.11, 0.22]) this.hiss(1400, 3000, 0.1, 0.28, d); this.tone(240, 120, 0.3, 0.22, 'triangle'); break;
      case 'grasp': this.tone(70, 160, 0.32, 0.45, 'triangle'); this.hiss(300, 1300, 0.3, 0.32); break;
      case 'reap': this.tone(190, 48, 0.42, 0.6); this.hiss(3600, 500, 0.26, 0.45); for (const [i, f] of [659, 494, 330].entries()) this.tone(f, f * 0.98, 0.4, 0.09, 'triangle', 0.04 + i * 0.07); break;
      case 'paraphe': this.tone(130, 26, 0.7, 1); this.hiss(3400, 120, 0.5, 0.75); this.tone(660, 165, 0.4, 0.22, 'triangle'); break;
      // Un coup de grosse caisse sous chaque réaction, plus grave et plus long à mesure que le combo monte.
      case 'boom': { const k = Math.min(5, step); this.tone(150 - k * 9, 30 - k * 1.5, 0.32 + k * 0.07, 0.8 + k * 0.06); this.hiss(2600, 130, 0.22 + k * 0.05, 0.5 + k * 0.08); this.tone(900, 160, 0.07, 0.24, 'square'); break; }
      case 'comboEnd': [523, 784, 1046].forEach((f, i) => this.tone(f, f, 0.45, 0.2, 'triangle', i * 0.05)); this.tone(80, 28, 0.6, 0.8); break;
      case 'combo': { const f = 440 * 2 ** (Math.min(12, step * 2) / 12); this.tone(f, f, 0.22, 0.2, 'triangle'); this.tone(f * 1.5, f * 1.5, 0.16, 0.1, 'sine', 0.03); break; }
      case 'unleash': this.tone(110, 440, 0.45, 0.45, 'sawtooth'); this.tone(220, 880, 0.5, 0.25, 'triangle', 0.05); this.hiss(500, 3200, 0.4, 0.4); break;
      case 'fissure': this.tone(95, 40, 0.18, 0.4); this.hiss(900, 200, 0.16, 0.3); break;
      case 'dig': this.tone(150, 48, 0.32, 0.4, 'triangle'); for (const d of [0, 0.09, 0.19]) this.hiss(800 - d * 1500, 180, 0.12, 0.3, d); break;
      // Pièce qui tinte, petit cri du navet, pari accepté, moquerie de l'autel.
      case 'coin': this.tone(1568, 1568, 0.07, 0.13, 'triangle'); this.tone(2093, 2093, 0.22, 0.13, 'triangle', 0.06); break;
      case 'squeak': this.tone(620, 1500, 0.14, 0.16, 'triangle'); this.tone(1500, 900, 0.12, 0.13, 'triangle', 0.13); break;
      case 'bip': this.tone(1240 + step * 110, 1240 + step * 110, 0.05, 0.07, 'sine'); break;
      // Une note par cloche, douce et longue. Et la petite fanfare des secrets trouvés.
      case 'bell': { const f = [523, 659, 784, 1047][step]!; this.tone(f, f, 0.7, 0.2, 'triangle'); this.tone(f * 2, f * 2, 0.4, 0.06); break; }
      case 'secret': [659, 622, 659, 988, 1319].forEach((f, i) => this.tone(f, f, i === 4 ? 0.6 : 0.16, 0.15, 'triangle', 0.12 + i * 0.1)); break;
      case 'snowPush': this.hiss(900, 260, 0.16, 0.3); this.tone(120, 60, 0.14, 0.3); break;
      case 'blaze': this.hiss(500, 2600, 0.45, 0.35); this.tone(180, 420, 0.35, 0.2, 'triangle'); break;
      case 'wager': [196, 233, 294].forEach((f, i) => this.tone(f, f, 0.5, 0.2, 'triangle', i * 0.1)); this.hiss(500, 1400, 0.35, 0.16); break;
      case 'mock': [392, 370, 349, 262].forEach((f, i) => this.tone(f, f * 0.94, 0.14, 0.17, 'triangle', i * 0.13)); break;
      case 'flower': this.tone(880, 1320, 0.16, 0.16, 'sine'); break;
      case 'roar': this.tone(210, 60, 1, 0.6, 'sawtooth'); this.tone(150, 45, 1.1, 0.5, 'square'); this.hiss(700, 160, 0.9, 0.5); break;
      case 'phase': this.tone(90, 30, 1.2, 0.9); this.tone(330, 110, 0.9, 0.4, 'sawtooth'); this.hiss(2600, 200, 0.8, 0.6); break;
      case 'bossDown': [392, 523, 659, 1046].forEach((f, i) => this.tone(f, f, 1.1, 0.25, 'triangle', 0.25 + i * 0.16)); this.tone(120, 25, 1.1, 0.9); this.hiss(1600, 100, 0.8, 0.6); break;
      // Éléments : tintement de verre, crépitement, bouillonnement.
      case 'cold': this.tone(2100, 1300, 0.12, 0.2, 'triangle'); this.hiss(6500, 3000, 0.12, 0.28); break;
      case 'lightning': this.tone(1500, 180, 0.09, 0.22, 'sawtooth'); this.hiss(5600, 1800, 0.09, 0.34); break;
      case 'poison': this.tone(170, 340, 0.12, 0.28); this.tone(250, 460, 0.1, 0.18, 'sine', 0.06); this.hiss(1500, 700, 0.14, 0.12); break;
      case 'freeze': [1568, 2093, 2637].forEach((f, i) => this.tone(f, f * 0.98, 0.36, 0.18, 'triangle', i * 0.035)); this.hiss(7000, 1800, 0.34, 0.42); this.tone(220, 90, 0.16, 0.4, 'triangle'); break;
      case 'shatter': this.hiss(8000, 900, 0.45, 0.85); [2900, 2300, 3500, 1900].forEach((f, i) => this.tone(f, f * 0.7, 0.18, 0.15, 'square', i * 0.035)); this.tone(150, 32, 0.38, 0.95); break;
      case 'arc': this.tone(2200, 80, 0.16, 0.42, 'sawtooth'); this.hiss(7600, 500, 0.3, 0.75); this.tone(130, 34, 0.42, 0.8); break;
      case 'plague': this.tone(120, 420, 0.3, 0.5); this.tone(90, 45, 0.3, 0.55); this.hiss(1100, 240, 0.5, 0.5); break;
      case 'death': this.tone(300, 45, 0.9, 0.5, 'sawtooth'); break;
    }
  }

  /** Bruit propre à chaque monstre vaincu, en plus de celui de la mort. */
  crushed(kind: string): void {
    if (!this.ctx || this.throttled(`mort_${kind}`, 0.05) || this.packed()) return;
    this.vary = 0.9 + Math.random() * 0.2;
    this.level = 0.55 * Math.max(0.35, 1 / (1 + 0.16 * Math.max(0, this.crowd.n - 2)));
    switch (kind) {
      case 'navet': this.tone(360, 90, 0.11, 0.24, 'triangle'); this.hiss(1300, 350, 0.12, 0.34); break;
      case 'escargot': for (const d of [0, 0.045, 0.08]) this.tone(1500, 520, 0.03, 0.17, 'square', d); this.hiss(5200, 2000, 0.09, 0.28); break;
      case 'courge': this.tone(200, 62, 0.28, 0.55); this.tone(400, 150, 0.1, 0.22, 'triangle'); this.hiss(900, 260, 0.2, 0.38); break;
      case 'epouvantail': this.hiss(4200, 1500, 0.2, 0.36); this.tone(620, 220, 0.05, 0.2, 'square', 0.05); this.tone(480, 170, 0.05, 0.18, 'square', 0.12); break;
      case 'luciole': this.tone(1700, 320, 0.22, 0.17); this.hiss(6000, 3000, 0.08, 0.16); break;
      case 'congere': for (const [i, f] of [2300, 1850, 2700].entries()) this.tone(f, f * 0.94, 0.14, 0.1, 'triangle', i * 0.04); this.hiss(6500, 3500, 0.14, 0.26); break;
      case 'pissenlit': this.hiss(1500, 500, 0.32, 0.32); this.tone(880, 1300, 0.12, 0.08); break;
      case 'boule': this.hiss(2600, 900, 0.1, 0.3); this.tone(420, 160, 0.08, 0.14, 'triangle'); break;
      case 'pingouin': this.tone(520, 300, 0.1, 0.16, 'square'); this.tone(420, 240, 0.12, 0.14, 'square', 0.09); this.hiss(1200, 400, 0.1, 0.25); break;
      case 'renard': this.tone(760, 420, 0.14, 0.18, 'triangle'); this.hiss(3000, 900, 0.16, 0.24); break;
      case 'marmotte': this.tone(1500, 1900, 0.09, 0.12, 'sine'); this.tone(260, 90, 0.14, 0.26, 'triangle', 0.05); break;
      case 'bonhomme': this.hiss(1500, 250, 0.32, 0.5); this.tone(150, 50, 0.26, 0.45); break;
      case 'thermos': this.tone(1250, 900, 0.14, 0.14, 'triangle'); this.tone(620, 420, 0.1, 0.14, 'square', 0.05); this.hiss(5000, 2500, 0.2, 0.2); break;
      case 'vesse': this.tone(150, 58, 0.26, 0.26, 'sawtooth'); this.hiss(700, 250, 0.3, 0.38); break;
    }
  }
}

/** Sons très fréquents, joués moins fort que les autres. */
const SOFT: Record<string, number> = { swing: 0.7, finisher: 0.6, slam: 0.75, shoot: 0.7, thunk: 0.7, splat: 0.75, bow: 0.75, crush: 0.6, thud: 0.8, toupie: 0.75 };
/** Amplitude la plus forte que l'arrondi sait traiter. */
const SOFT_RANGE = 4;
/** Sons de combat dont la hauteur varie. Les sons musicaux restent justes. */
/** Bruits qu'une mêlée empile. Ceux que le joueur doit entendre (blessure, onde de choc, roulade) n'y sont pas. */
const CROWDED = new Set(['hit', 'heavy', 'kill', 'thunk', 'thud', 'splat', 'scratch', 'burst', 'crash']);
const VARIED = new Set(['swing', 'finisher', 'hit', 'heavy', 'slam', 'hurt', 'shoot', 'rush', 'crash', 'crush', 'bow', 'thunk', 'thud', 'splat', 'scratch', 'burst', 'toupie', 'fendoir', 'land', 'snap', 'roll', 'jump', 'touch', 'atchi', 'avalanche']);
