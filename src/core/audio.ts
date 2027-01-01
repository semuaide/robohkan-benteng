export class Sound {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  musicGain: GainNode | null = null;
  sfxGain: GainNode | null = null;
  musicOn = true;
  sfxOn = true;
  noiseBuf: AudioBuffer | null = null;
  musicT = 0;
  step = 0;
  intense = false;

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.7;
      const comp = this.ctx.createDynamicsCompressor();
      this.master.connect(comp); comp.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.connect(this.master);
      this.sfxGain.connect(this.master);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.apply();
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }
  apply() {
    if (this.musicGain) this.musicGain.gain.value = this.musicOn ? 0.22 : 0;
    if (this.sfxGain) this.sfxGain.gain.value = this.sfxOn ? 0.8 : 0;
  }
  suspend() { void this.ctx?.suspend(); }
  resume() { if (this.ctx) void this.ctx.resume(); }

  tone(f0: number, f1: number, dur: number, type: OscillatorType, vol: number, delay = 0, music = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(music ? this.musicGain! : this.sfxGain!);
    o.start(t); o.stop(t + dur + 0.02);
  }
  noise(dur: number, f0: number, f1: number, vol: number, delay = 0) {
    if (!this.ctx || !this.noiseBuf) return;
    const t = this.ctx.currentTime + delay;
    const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter(); f.type = "lowpass";
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfxGain!);
    s.start(t); s.stop(t + dur + 0.02);
  }
  click() { this.tone(720, 980, 0.05, "triangle", 0.05); }
  boom() { this.noise(0.45, 900, 80, 0.45); this.tone(140, 40, 0.4, "sine", 0.28); }
  hit() { this.noise(0.16, 1800, 200, 0.28); this.tone(220, 90, 0.12, "square", 0.06); }
  pull() { this.tone(280, 640, 0.28, "sine", 0.1); this.tone(420, 880, 0.22, "triangle", 0.06, 0.04); }
  crystal() { [0, 7, 12, 16].forEach((s, i) => this.tone(523 * Math.pow(2, s / 12), 523 * Math.pow(2, s / 12), 0.22, "sine", 0.08, i * 0.05)); }
  win() { [0, 4, 7, 12, 16].forEach((s, i) => this.tone(392 * Math.pow(2, s / 12), 392 * Math.pow(2, s / 12), 0.2, "triangle", 0.08, i * 0.08)); }
  lose() { [0, -3, -7].forEach((s, i) => this.tone(330 * Math.pow(2, s / 12), 300 * Math.pow(2, s / 12), 0.22, "sine", 0.08, i * 0.12)); }
  power() { this.tone(660, 990, 0.16, "triangle", 0.08); }
  music(dt: number) {
    if (!this.ctx || !this.musicOn) return;
    this.musicT -= dt;
    if (this.musicT > 0) return;
    this.musicT += this.intense ? 0.22 : 0.28;
    const roots = [196, 174.6, 146.8, 164.8];
    const root = roots[Math.floor(this.step / 8) % 4];
    const s = this.step % 8;
    if (s % 2 === 0) this.tone(root / 2, root / 2, 0.2, "sine", 0.07, 0, true);
    if (s === 0 || s === 4) this.tone(root, root, 0.16, "triangle", 0.04, 0, true);
    const arp = [0, 4, 7, 12, 7, 4, 2, 7];
    this.tone(root * 2 * Math.pow(2, arp[s] / 12), root * 2 * Math.pow(2, arp[s] / 12), 0.12, "sine", 0.025, 0, true);
    this.step++;
  }
}
