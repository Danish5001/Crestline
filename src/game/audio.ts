class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  constructor() {
    try {
      this.muted = localStorage.getItem('crestline_muted') === '1';
    } catch {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem('crestline_muted', this.muted ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    return this.muted;
  }

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureCtx();
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainLevel = 0.14,
    delay = 0
  ) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainLevel, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public jump() {
    this.tone(240, 520, 0.13, 'triangle', 0.13);
  }

  public wallJump() {
    this.tone(300, 620, 0.12, 'triangle', 0.12);
  }

  public dash() {
    this.tone(420, 140, 0.14, 'sawtooth', 0.07);
    this.tone(680, 260, 0.11, 'sine', 0.08);
  }

  public spring() {
    this.tone(190, 680, 0.22, 'sine', 0.15);
    this.tone(320, 820, 0.18, 'triangle', 0.08, 0.03);
  }

  public gem(combo = 1) {
    const base = 660 * Math.pow(1.06, Math.min(combo - 1, 10));
    this.tone(base, base * 1.25, 0.11, 'sine', 0.11);
    this.tone(base * 1.5, base * 1.5, 0.12, 'triangle', 0.06, 0.045);
  }

  public star() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.tone(n, n, 0.18, 'triangle', 0.12, i * 0.06));
  }

  public key() {
    this.tone(587.33, 880, 0.16, 'sine', 0.12);
    this.tone(880, 1174.66, 0.2, 'triangle', 0.1, 0.08);
  }

  public door() {
    this.tone(180, 320, 0.18, 'square', 0.06);
    this.tone(440, 660, 0.16, 'triangle', 0.09, 0.08);
  }

  public checkpoint() {
    this.tone(523.25, 523.25, 0.14, 'sine', 0.12);
    this.tone(783.99, 783.99, 0.22, 'sine', 0.12, 0.09);
  }

  public stomp() {
    this.tone(220, 95, 0.1, 'square', 0.08);
    this.tone(360, 620, 0.14, 'triangle', 0.1, 0.03);
  }

  public crumble() {
    this.tone(160, 75, 0.12, 'sawtooth', 0.05);
  }

  public death() {
    this.tone(340, 110, 0.28, 'sawtooth', 0.09);
    this.tone(200, 75, 0.24, 'triangle', 0.08, 0.05);
  }

  public victory() {
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    chord.forEach((n, i) => this.tone(n, n, 0.38, 'triangle', 0.11, i * 0.075));
  }

  public tick(finalGo = false) {
    if (finalGo) {
      this.tone(880, 1174.66, 0.26, 'triangle', 0.14);
    } else {
      this.tone(440, 440, 0.1, 'sine', 0.11);
    }
  }

  public place() {
    this.tone(360, 480, 0.05, 'triangle', 0.06);
  }

  public erase() {
    this.tone(280, 180, 0.05, 'triangle', 0.05);
  }

  public land(impact = 1) {
    const v = Math.min(0.08, 0.025 + impact * 0.04);
    this.tone(130, 65, 0.06, 'sine', v);
  }
}

export const sound = new SoundEngine();
