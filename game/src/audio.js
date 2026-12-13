// Synthesized WebAudio bleeps — no audio files, no network. A tiny
// two-oscillator synth gives every pickup and hazard its own voice.

export class PrismAudio {
  constructor() {
    this.context = null;
    this.muted = false;
  }

  ensureContext() {
    if (!this.context) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioCtor) this.context = new AudioCtor();
    }
    if (this.context && this.context.state === 'suspended') this.context.resume();
    return this.context;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playTone(frequency, seconds, type = 'sine', volume = 0.12, slideTo = null, delay = 0) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.02);
  }

  playStep() { this.playTone(190 + Math.random() * 40, 0.05, 'triangle', 0.025); }
  playGem() { this.playTone(1180, 0.14, 'sine', 0.1, 1760); }
  playKey() { [660, 880, 1320].forEach((f, i) => this.playTone(f, 0.16, 'triangle', 0.11, null, i * 0.07)); }
  playDoor() { this.playTone(140, 0.4, 'sawtooth', 0.07, 320); }
  playSwitch() { this.playTone(420, 0.12, 'square', 0.06, 840); }
  playPortal() { this.playTone(300, 0.45, 'sine', 0.11, 1500); }
  playHurt() { this.playTone(320, 0.3, 'sawtooth', 0.13, 90); }
  playAlarm() { this.playTone(980, 0.1, 'square', 0.045); }
  playWin() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.playTone(f, 0.34, 'triangle', 0.12, null, i * 0.11)); }
  playLose() { [392, 330, 262, 196].forEach((f, i) => this.playTone(f, 0.36, 'triangle', 0.11, null, i * 0.14)); }
  playClick() { this.playTone(720, 0.06, 'triangle', 0.06); }
}
