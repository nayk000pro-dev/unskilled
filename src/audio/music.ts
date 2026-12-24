import { BAR, type Bar, hertz, unroll } from '../core/score';
import type { Mood } from '../core/mood';
import { MUSIC } from '../data';
import type { Sfx } from './sfx';

/** Mesures d'avance : assez pour ne jamais bégayer quand une image prend du retard. */
const AHEAD = 0.45;
/** Le combat retombe seulement après ce silence, pour ne pas hacher la musique entre deux meutes. */
const CALM_AFTER = 4;
const CALM: ReadonlySet<Mood> = new Set<Mood>(['calm', 'home', 'title']);

interface Track { id: string; bars: Bar[]; step: number; next: number; out: GainNode; calm: GainNode; fight: GainNode }

/**
 * Musique jouée par synthèse, sans fichier. L'exploration et le combat partagent le même morceau : le combat ajoute la batterie, la basse
 * et les accords piqués par-dessus, sans coupure. Le boss a son thème.
 */
export class Music {
  private ctx: BaseAudioContext | null = null;
  private master!: GainNode;
  private veil!: BiquadFilterNode;
  private noise!: AudioBuffer;
  private track: Track | null = null;
  private volume = 0.5;
  private mood: Mood = 'calm';
  private quiet = 0;
  private muffled = true;
  private hidden = false;

  /** Boss dont le thème doit jouer. */
  private boss = 'rhubarbe';
  private region = 'potager';

  constructor(private readonly sfx: Sfx | null) {}

  setVolume(v: number): void {
    this.volume = v;
    this.level();
  }

  /** Étouffée dans les menus, coupée quand la page est cachée. */
  setMuffled(on: boolean): void {
    if (this.muffled === on) return;
    this.muffled = on;
    this.level();
  }

  setHidden(on: boolean): void {
    this.hidden = on;
    this.level();
  }

  /** À appeler à chaque image, avec l'ambiance voulue. */
  update(wanted: Mood, dt: number, boss?: string, region?: string): void {
    if (region && MUSIC[region]) this.region = region;
    if (boss) this.boss = boss;
    if (!this.ctx) {
      const audio = this.sfx?.audio;
      if (!audio) return;
      this.attach(audio);
    }
    this.quiet = CALM.has(wanted) ? this.quiet + dt : 0;
    if (!CALM.has(wanted) || wanted === 'home' || wanted === 'title' || this.quiet > CALM_AFTER || this.mood === 'home' || this.mood === 'title') this.setMood(wanted);
    if (!this.hidden) this.schedule(this.ctx!.currentTime + AHEAD);
  }

  /** Branche la musique sur un contexte audio. Séparé de `update` pour pouvoir la rendre dans un fichier. */
  attach(ctx: BaseAudioContext): void {
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.veil = ctx.createBiquadFilter();
    this.veil.type = 'lowpass';
    this.veil.frequency.value = 700;
    this.veil.connect(this.master).connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.level();
  }

  setMood(mood: Mood): void {
    const before = this.mood;
    this.mood = mood;
    if (this.track && before !== mood && this.track.id === themeOf(mood, this.boss, this.region)) this.track.fight.gain.setTargetAtTime(CALM.has(mood) ? 0 : 1, this.ctx!.currentTime, CALM.has(mood) ? 0.9 : 0.12);
  }

  /** Écrit les notes jusqu'à l'instant donné. */
  schedule(until: number): void {
    const ctx = this.ctx!;
    const id = themeOf(this.mood, this.boss, this.region);
    if (this.track?.id !== id) this.change(id);
    const t = this.track!;
    const score = MUSIC[id]!;
    const sixteenth = 15 / score.bpm;
    // Après une longue pause de la page, on reprend maintenant au lieu de rattraper le retard.
    if (t.next < ctx.currentTime) t.next = ctx.currentTime + 0.05;
    while (t.next < until) {
      const swing = t.step % 4 === 2 ? sixteenth * 2 * score.swing : t.step % 4 === 3 ? sixteenth * score.swing : 0;
      this.play(t, t.next + swing, sixteenth);
      t.step = (t.step + 1) % (t.bars.length * BAR);
      t.next += sixteenth;
    }
  }

  private level(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.hidden ? 0 : this.volume * (this.muffled ? 0.55 : 1), now, this.hidden ? 0.05 : 0.25);
    this.veil.frequency.setTargetAtTime(this.muffled ? 700 : 16000, now, 0.25);
  }

  private change(id: string): void {
    const ctx = this.ctx!, now = ctx.currentTime;
    const old = this.track;
    if (old) {
      old.out.gain.setTargetAtTime(0, now, 0.35);
      setTimeout(() => old.out.disconnect(), 4000);
    }
    const gain = (value: number, to: AudioNode) => {
      const g = ctx.createGain();
      g.gain.value = value;
      g.connect(to);
      return g;
    };
    const out = gain(1, this.veil);
    this.track = { id, bars: unroll(MUSIC[id]!), step: 0, next: now + (old ? 0.35 : 0.1), out, calm: gain(1, out), fight: gain(CALM.has(this.mood) ? 0 : 1, out) };
  }

  /** Une double croche de tout l'orchestre. */
  private play(t: Track, at: number, unit: number): void {
    const bar = t.bars[Math.floor(t.step / BAR)]!, s = t.step % BAR;
    const chord = bar.chords[Math.floor((s * bar.chords.length) / BAR)]!;
    const [root, third, fifth] = chord as [number, number, number];
    const starts = s % (BAR / bar.chords.length) === 0;
    const note = bar.melody.find((n) => n.at === s);
    if (t.id === 'potager') {
      if (note) this.flute(t.calm, note.midi, at, note.length * unit, 0.2);
      if (starts) {
        this.pad(t.calm, chord.map((n) => n + 12), at, (BAR / bar.chords.length) * unit, 0.035);
        this.pluck(t.calm, root, at, 0.7, 0.24);
      }
      if (s === 8 && bar.chords.length === 1) this.pluck(t.calm, fifth - 12 >= 36 ? fifth - 12 : fifth, at, 0.5, 0.17);
      // Harpe : l'accord égrené en croches.
      if (s % 2 === 0) this.pluck(t.calm, [root + 12, fifth + 12, third + 24, fifth + 12][(s / 2) % 4]!, at, 0.32, 0.085);
      if (s === 4 || s === 12) this.wood(t.calm, at, 0.07);
      this.drums(t.fight, s, at, [0, 6, 8], [4, 12], 0.75);
      if (s % 2 === 0) this.bass(t.fight, s % 8 === 6 ? root + 12 : root, at, unit * 1.6, 0.2);
      if (s % 4 === 2) for (const n of chord) this.stab(t.fight, n + 12, at, unit * 1.2, 0.045);
      if (note && note.length >= 4) this.pluck(t.fight, note.midi + 12, at, 0.3, 0.05);
      return;
    }
    if (t.id === 'neiges') {
      // Aux Neiges : clochettes, célesta et basse feutrée. Le combat ajoute grelots et cordes piquées.
      if (note) { this.chime(t.calm, note.midi + 12, at, 0.9, 0.14); this.flute(t.calm, note.midi, at, note.length * unit, 0.2); }
      if (starts) {
        this.pad(t.calm, chord.map((n) => n + 12), at, (BAR / bar.chords.length) * unit, 0.055);
        this.pluck(t.calm, root, at, 1, 0.34);
      }
      if (s % 4 === 2) this.chime(t.calm, [fifth + 24, third + 24, root + 36, third + 24][(s - 2) / 4]!, at, 0.6, 0.055);
      this.drums(t.fight, s, at, [0, 8, 10], [4, 12], 0.7);
      if (s % 2 === 0) { this.bass(t.fight, s % 8 === 4 ? fifth : root, at, unit * 1.5, 0.2); this.chime(t.fight, 96, at, 0.08, s % 4 === 0 ? 0.03 : 0.018); }
      if (s % 4 === 2 || s === 15) for (const n of chord) this.stab(t.fight, n + 12, at, unit, 0.045);
      return;
    }
    if (t.id === 'plage') {
      // À la Plage : ukulélé à contretemps, marimba et basse chaloupée. Le combat ajoute claves et cuivres.
      if (note) { this.pluck(t.calm, note.midi, at, 0.4, 0.2); this.wood(t.calm, at, 0.05); }
      if (starts) this.pad(t.calm, chord.map((n) => n + 12), at, (BAR / bar.chords.length) * unit, 0.028);
      if (s === 0 || s === 6 || s === 10) this.pluck(t.calm, s === 6 ? fifth : root, at, 0.55, 0.3);
      if (s === 3 || s === 7 || s === 11 || s === 14) for (const [i, n] of chord.entries()) this.pluck(t.calm, n + 24, at + i * 0.012, 0.2, 0.05);
      this.drums(t.fight, s, at, [0, 6, 10], [4, 12], 0.7);
      if ([0, 3, 6, 10, 12].includes(s)) this.wood(t.fight, at, 0.12);
      if (s % 2 === 0) this.bass(t.fight, s % 8 === 6 ? fifth : root, at, unit * 1.5, 0.2);
      if (s === 3 || s === 11) for (const n of chord) this.stab(t.fight, n + 12, at, unit * 1.5, 0.05);
      return;
    }
    if (t.id === 'titre') {
      // Écran titre : un piano égrené qui résonne, une nappe, et une voix lointaine doublée de clochettes.
      if (starts) this.pad(t.calm, [root + 12, fifth + 12, third + 24], at, BAR * unit, 0.04);
      if (s % 2 === 0) this.pluck(t.calm, [root, fifth, root + 12, third + 12, fifth + 12, third + 12, root + 12, fifth][s / 2]!, at, s === 0 ? 2.6 : 1.7, s === 0 ? 0.24 : 0.11);
      if (note) {
        this.flute(t.calm, note.midi, at, note.length * unit, 0.13);
        this.chime(t.calm, note.midi + 12, at, 1.8, 0.05);
        // Un écho, trois croches plus tard.
        this.chime(t.calm, note.midi + 12, at + unit * 6, 1.4, 0.018);
      }
      return;
    }
    if (t.id === 'refuge') {
      // Au refuge : une guitare, une flûte et rien d'autre.
      if (note) this.flute(t.calm, note.midi, at, note.length * unit, 0.17);
      if (starts) {
        this.pad(t.calm, chord.map((n) => n + 12), at, (BAR / bar.chords.length) * unit, 0.03);
        this.pluck(t.calm, root, at, 0.9, 0.22);
      }
      if (s === 8 && bar.chords.length === 1) this.pluck(t.calm, fifth, at, 0.6, 0.14);
      if (s % 2 === 0 && s % 8 !== 0) this.pluck(t.calm, [root + 12, fifth + 12, third + 24, root + 24, third + 24, fifth + 12, third + 24, fifth + 12][s / 2]!, at, 0.45, 0.075);
      if (note && note.length >= 6) this.pluck(t.calm, note.midi + 12, at + unit * 2, 0.6, 0.03);
      return;
    }
    const rage = this.mood === 'rage';
    if (note) {
      this.horn(t.fight, note.midi, at, note.length * unit * 0.92, 0.15);
      if (rage) this.horn(t.fight, note.midi + 12, at, note.length * unit * 0.8, 0.05);
    }
    if (starts) this.pad(t.fight, chord.map((n) => n + 12), at, (BAR / bar.chords.length) * unit, 0.045);
    if (s % 2 === 0) this.bass(t.fight, s % 4 === 2 ? root + 12 : root, at, unit * 1.5, 0.24);
    if (s % 8 === 4 || s % 8 === 6) for (const n of chord) this.stab(t.fight, n + 12, at, unit, 0.05);
    if (rage && s % 2 === 1) this.pluck(t.fight, [root + 24, third + 24, fifth + 24, third + 24][(s - 1) / 2 % 4]!, at, 0.14, 0.05);
    this.drums(t.fight, s, at, rage ? [0, 3, 6, 8, 11, 14] : [0, 6, 8, 14], [4, 12], 1);
  }

  /** Clochette : une fondamentale et un partiel aigu, qui s'éteignent doucement. */
  private chime(to: AudioNode, midi: number, at: number, length: number, gain: number): void {
    const f = 440 * 2 ** ((midi - 69) / 12);
    this.voice(to, 'sine', f, at, 0.004, 0, length, gain);
    this.voice(to, 'sine', f * 2.76, at, 0.003, 0, length * 0.35, gain * 0.35);
  }

  // --- Instruments ------------------------------------------------------------------------------

  private voice(to: AudioNode, type: OscillatorType, freq: number, at: number, attack: number, hold: number, release: number, gain: number, detune = 0): OscillatorNode {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    osc.detune.value = detune;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(gain, at + attack);
    g.gain.setValueAtTime(gain, at + Math.max(attack, hold));
    g.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(attack, hold) + release);
    osc.connect(g).connect(to);
    osc.start(at);
    osc.stop(at + Math.max(attack, hold) + release + 0.02);
    return osc;
  }

  private filtered(to: AudioNode, type: BiquadFilterType, freq: number): BiquadFilterNode {
    const f = this.ctx!.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.connect(to);
    return f;
  }

  private flute(to: AudioNode, note: number, at: number, length: number, gain: number): void {
    const f = hertz(note);
    const osc = this.voice(to, 'triangle', f, at, 0.035, length * 0.75, 0.16, gain);
    this.voice(to, 'sine', f * 2, at, 0.05, length * 0.5, 0.12, gain * 0.16);
    if (length < 0.45) return;
    // Un léger vibrato sur les notes tenues.
    const lfo = this.ctx!.createOscillator(), depth = this.ctx!.createGain();
    lfo.frequency.value = 5.2;
    depth.gain.setValueAtTime(0, at + 0.18);
    depth.gain.linearRampToValueAtTime(f * 0.006, at + 0.4);
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(at);
    lfo.stop(at + length + 0.2);
  }

  private pluck(to: AudioNode, note: number, at: number, length: number, gain: number): void {
    this.voice(to, 'triangle', hertz(note), at, 0.004, 0.004, length, gain);
    this.voice(to, 'sine', hertz(note + 12), at, 0.003, 0.003, length * 0.4, gain * 0.35);
  }

  private pad(to: AudioNode, notes: readonly number[], at: number, length: number, gain: number): void {
    const f = this.filtered(to, 'lowpass', 850);
    for (const n of notes) for (const d of [-7, 7]) this.voice(f, 'sawtooth', hertz(n), at, 0.18, length * 0.8, 0.4, gain, d);
  }

  private bass(to: AudioNode, note: number, at: number, length: number, gain: number): void {
    const f = this.filtered(to, 'lowpass', 520);
    this.voice(f, 'sawtooth', hertz(note), at, 0.008, length * 0.4, length * 0.6, gain * 0.7);
    this.voice(to, 'sine', hertz(note), at, 0.008, length * 0.5, length * 0.5, gain);
  }

  private stab(to: AudioNode, note: number, at: number, length: number, gain: number): void {
    this.voice(this.filtered(to, 'lowpass', 1900), 'sawtooth', hertz(note), at, 0.006, length * 0.4, length * 0.6, gain);
  }

  /** Cuivre un peu pompeux, pour Sa Majesté. */
  private horn(to: AudioNode, note: number, at: number, length: number, gain: number): void {
    const f = this.filtered(to, 'lowpass', 900);
    f.frequency.setValueAtTime(700, at);
    f.frequency.linearRampToValueAtTime(2400, at + 0.06);
    f.frequency.linearRampToValueAtTime(1300, at + Math.max(0.12, length));
    for (const d of [-6, 6]) this.voice(f, 'sawtooth', hertz(note), at, 0.025, length * 0.75, length * 0.25 + 0.03, gain * 0.6, d);
    this.voice(f, 'square', hertz(note - 12), at, 0.03, length * 0.7, length * 0.3 + 0.02, gain * 0.25);
  }

  private wood(to: AudioNode, at: number, gain: number): void {
    this.voice(to, 'sine', 880, at, 0.002, 0.002, 0.06, gain);
  }

  private brush(to: AudioNode, type: BiquadFilterType, freq: number, at: number, length: number, gain: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = this.noise;
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    src.connect(this.filtered(g, type, freq));
    g.connect(to);
    src.start(at, Math.random() * 0.7, length);
  }

  private drums(to: AudioNode, s: number, at: number, kicks: readonly number[], snares: readonly number[], force: number): void {
    if (kicks.includes(s)) {
      const osc = this.voice(to, 'sine', 130, at, 0.002, 0.03, 0.17, 0.42 * force);
      osc.frequency.setValueAtTime(130, at);
      osc.frequency.exponentialRampToValueAtTime(46, at + 0.11);
    }
    if (snares.includes(s)) {
      this.brush(to, 'bandpass', 1900, at, 0.13, 0.3 * force);
      this.voice(to, 'triangle', 190, at, 0.002, 0.01, 0.09, 0.16 * force);
    }
    if (s % 2 === 0) this.brush(to, 'highpass', 7500, at, s % 4 === 2 ? 0.07 : 0.035, (s % 4 === 2 ? 0.09 : 0.055) * force);
  }
}

const themeOf = (mood: Mood, boss: string, region: string): string => (mood === 'boss' || mood === 'rage' ? (MUSIC[boss] ? boss : 'rhubarbe') : mood === 'home' ? 'refuge' : mood === 'title' ? 'titre' : region);
