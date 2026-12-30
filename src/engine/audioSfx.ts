/**
 * Zero-dependency Web Audio API synthesizer for pirate SFX and ambient ocean/shanty drone.
 */
class AudioSfxManager {
  private ctx: AudioContext | null = null;
  private muted = false;
  private ambientGain: GainNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private ambientOsc: OscillatorNode | null = null;
  private ambientOn = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playCannon(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.28);
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  playDash(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.18);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  playLoot(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);
      gain.gain.setValueAtTime(0.16, now + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.18);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.19);
    });
  }

  toggleAmbient(): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (this.ambientOn) {
      this.ambientOsc?.stop();
      this.ambientOsc?.disconnect();
      this.ambientFilter?.disconnect();
      this.ambientGain?.disconnect();
      this.ambientOsc = null;
      this.ambientFilter = null;
      this.ambientGain = null;
      this.ambientOn = false;
      return false;
    }
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 16000;
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 110;
    gain.gain.value = 0.035;
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start();
    this.ambientOsc = osc;
    this.ambientFilter = filter;
    this.ambientGain = gain;
    this.ambientOn = true;
    return true;
  }

  /**
   * Muffle ambient audio below -10m to distinguish Surface (0m),
   * Twilight Shelf (-60m), and Seabed (-120m).
   */
  setDepth(depthY: number): void {
    if (!this.ctx || !this.ambientFilter) return;
    const targetCutoff = depthY < -10 ? Math.max(240, 620 + depthY * 3.2) : 16000;
    this.ambientFilter.frequency.setTargetAtTime(targetCutoff, this.ctx.currentTime, 0.25);
  }
}

export const audioSfx = new AudioSfxManager();
