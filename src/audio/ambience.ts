import type { Sfx } from './sfx';

type Bed = 'pluie' | 'vent' | 'vagues' | 'grillons';
export interface Scene { region: string | null; weather: string | null; village: boolean; /** Une meute est réveillée : l'ambiance s'efface. */ fight: boolean }

const BEDS: readonly Bed[] = ['pluie', 'vent', 'vagues', 'grillons'];

/** Niveau de chaque fond sonore selon l'endroit et le temps qu'il fait. */
export function beds(s: Scene): Record<Bed, number> {
  const w = s.weather, night = w === 'nuit' || w === 'soir' || w === 'couchant';
  const out: Record<Bed, number> = { pluie: 0, vent: 0.06, vagues: 0, grillons: 0 };
  if (s.region === null && !s.village) { out.vent = 0; return out; }
  if (w === 'averse' || w === 'ondee') out.pluie = 0.5;
  if (w === 'orage') { out.pluie = 0.75; out.vent = 0.35; }
  if (s.region === 'neiges') out.vent = w === 'blizzard' ? 0.85 : 0.22;
  if (s.region === 'plage') { out.vagues = 0.5; if (w === 'vent') out.vent = 0.6; }
  if (night && s.region !== 'neiges') out.grillons = 0.35;
  return out;
}

/** Sons brefs entendus de loin en loin : oiseaux le jour, chouette la nuit, mouettes à la plage, rien sous la pluie. */
export function voices(s: Scene): readonly string[] {
  const w = s.weather;
  if (w === 'orage' || w === 'averse' || w === 'ondee' || w === 'blizzard') return w === 'averse' && s.region === 'potager' ? ['grenouille'] : [];
  if (s.village) return ['oiseau', 'oiseau', 'coucou'];
  if (s.region === 'neiges') return w === 'aurore' ? ['chouette', 'cristal'] : ['cristal', 'oiseau'];
  if (s.region === 'plage') return w === 'nuit' ? ['cristal'] : ['mouette', 'mouette', 'oiseau'];
  if (s.region === 'potager') return w === 'nuit' ? ['chouette', 'grenouille'] : w === 'soir' ? ['grenouille', 'oiseau', 'chouette'] : ['oiseau', 'oiseau', 'coucou', 'grenouille'];
  return [];
}

/** Fond sonore, entièrement synthétisé : pluie, vent, vagues, grillons, et quelques voix au loin. */
export class Ambience {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private readonly gains = new Map<Bed, GainNode>();
  private noise: AudioBuffer | null = null;
  private volume = 0.5;
  private muffled = false;
  private hidden = false;
  private next = 3;
  private wanted = '';

  constructor(private readonly sfx: Sfx) {}

  setVolume(v: number): void { this.volume = v; this.level(); }
  setMuffled(on: boolean): void { if (this.muffled !== on) { this.muffled = on; this.level(); } }
  setHidden(on: boolean): void { this.hidden = on; this.level(); }

  private level(): void {
    if (this.ctx && this.out) this.out.gain.setTargetAtTime(this.hidden ? 0 : this.volume * (this.muffled ? 0.35 : 1) * 0.95, this.ctx.currentTime, 0.25);
  }

  /** À appeler à chaque image. */
  update(s: Scene, dt: number): void {
    if (!this.ctx) {
      const ctx = this.sfx.audio;
      if (!ctx) return;
      this.build(ctx);
    }
    const key = `${s.region}${s.weather}${s.village}${s.fight}`;
    if (key !== this.wanted) {
      this.wanted = key;
      const goal = beds(s);
      for (const b of BEDS) this.gains.get(b)!.gain.setTargetAtTime(goal[b] * (s.fight ? 0.55 : 1), this.ctx!.currentTime, 1.1);
    }
    this.next -= dt;
    if (this.next > 0) return;
    this.next = 2.5 + Math.random() * 6;
    const list = voices(s);
    if (list.length > 0 && !s.fight && !this.muffled && !this.hidden && this.volume > 0) this.speak(list[Math.floor(Math.random() * list.length)]!);
  }

  private build(ctx: AudioContext): void {
    this.ctx = ctx;
    this.out = ctx.createGain(); this.out.gain.value = 0; this.out.connect(ctx.destination);
    this.level();
    // Quatre secondes de bruit adouci, dont la fin rejoint le début : aucune couture.
    const n = ctx.sampleRate * 4, fade = ctx.sampleRate / 4;
    this.noise = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = this.noise.getChannelData(c), extra = Float32Array.from({ length: n + fade }, () => Math.random() * 2 - 1);
      for (let i = 0; i < n; i++) { const k = i < fade ? i / fade : 1; d[i] = extra[i]! * Math.sqrt(k) + (i < fade ? extra[n + i]! * Math.sqrt(1 - k) : 0); }
    }
    const bed = (id: Bed, filters: [BiquadFilterType, number, number][], gain: number, wave?: { rate: number; depth: number; sweep?: number }) => {
      const src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
      let node: AudioNode = src, last: BiquadFilterNode | null = null;
      for (const [type, f, q] of filters) { last = ctx.createBiquadFilter(); last.type = type; last.frequency.value = f; last.Q.value = q; node.connect(last); node = last; }
      const g = ctx.createGain(), mix = ctx.createGain(); g.gain.value = gain; mix.gain.value = 0;
      if (wave) {
        const lfo = ctx.createOscillator(), amount = ctx.createGain(); lfo.frequency.value = wave.rate; amount.gain.value = gain * wave.depth; lfo.connect(amount).connect(g.gain); lfo.start();
        if (wave.sweep && last) { const s = ctx.createGain(); s.gain.value = wave.sweep; lfo.connect(s).connect(last.frequency); }
      }
      node.connect(g).connect(mix).connect(this.out!); src.start(0, Math.random() * 3);
      this.gains.set(id, mix);
    };
    bed('pluie', [['highpass', 900, 0.4], ['lowpass', 5200, 0.3]], 0.16);
    bed('vent', [['bandpass', 420, 0.9]], 0.42, { rate: 0.11, depth: 0.55, sweep: 190 });
    bed('vagues', [['lowpass', 620, 0.3]], 0.3, { rate: 0.13, depth: 0.85, sweep: 260 });
    // Grillons : une note aiguë hachée vite, puis par vagues.
    const osc = ctx.createOscillator(), chop = ctx.createGain(), pulse = ctx.createOscillator(), depth = ctx.createGain(), slow = ctx.createOscillator(), sway = ctx.createGain(), swell = ctx.createGain(), mix = ctx.createGain();
    osc.frequency.value = 4100; chop.gain.value = 0.024; pulse.type = 'square'; pulse.frequency.value = 17; depth.gain.value = 0.024;
    slow.frequency.value = 0.62; sway.gain.value = 0.5; swell.gain.value = 0.5; mix.gain.value = 0;
    pulse.connect(depth).connect(chop.gain); slow.connect(sway).connect(swell.gain);
    osc.connect(chop).connect(swell).connect(mix).connect(this.out);
    for (const o of [osc, pulse, slow]) o.start();
    this.gains.set('grillons', mix);
  }

  private note(from: number, to: number, dur: number, gain: number, delay: number, type: OscillatorType = 'sine', pan = 0): void {
    const ctx = this.ctx!, t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner();
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.03, dur * 0.3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    p.pan.value = pan; o.connect(g).connect(p).connect(this.out!); o.start(t); o.stop(t + dur + 0.02);
  }

  private speak(id: string): void {
    const pan = (Math.random() - 0.5) * 1.5, r = 0.9 + Math.random() * 0.2;
    if (id === 'oiseau') { const n = 2 + Math.floor(Math.random() * 4), base = 2300 * r; for (let i = 0; i < n; i++) this.note(base * (1 + (i % 2) * 0.22), base * (1.35 - (i % 2) * 0.25), 0.09, 0.05, i * 0.13, 'sine', pan); }
    else if (id === 'coucou') { this.note(780 * r, 760 * r, 0.2, 0.06, 0, 'sine', pan); this.note(620 * r, 605 * r, 0.3, 0.06, 0.32, 'sine', pan); }
    else if (id === 'grenouille') for (let i = 0; i < 3; i++) this.note(190 * r, 130 * r, 0.11, 0.05, i * 0.19, 'triangle', pan);
    else if (id === 'chouette') { this.note(410 * r, 395 * r, 0.22, 0.07, 0, 'sine', pan); this.note(400 * r, 350 * r, 0.65, 0.07, 0.42, 'sine', pan); }
    else if (id === 'mouette') for (let i = 0; i < 3; i++) this.note(1500 * r, 880 * r, 0.26 - i * 0.04, 0.032, i * 0.3, 'triangle', pan);
    else if (id === 'cristal') for (let i = 0; i < 3; i++) this.note(1900 * r * (1 + i * 0.26), 1880 * r * (1 + i * 0.26), 0.9, 0.022, i * 0.14, 'sine', pan);
  }

  /** Tonnerre au loin, un instant après l'éclair : un roulement grave, sans claquement. */
  thunder(): void {
    if (!this.ctx || this.volume === 0 || this.hidden) return;
    const ctx = this.ctx, t = ctx.currentTime + 0.5 + Math.random() * 0.8, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = this.noise; f.type = 'lowpass'; f.frequency.setValueAtTime(260, t); f.frequency.exponentialRampToValueAtTime(70, t + 2.6);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.75, t + 0.12); g.gain.exponentialRampToValueAtTime(0.25, t + 0.6); g.gain.exponentialRampToValueAtTime(0.42, t + 1); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.9);
    src.connect(f).connect(g).connect(this.out!); src.start(t, Math.random()); src.stop(t + 3);
  }
}
