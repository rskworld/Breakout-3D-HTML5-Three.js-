// Lightweight audio manager using WebAudio beeps
export class AudioManager {
  constructor() {
    this.enabled = true;
    this.volume = 0.2;
    this.haptics = true;
    this.context = null;
  }

  ensureContext() {
    if (!this.context) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.context = new AudioCtx();
    }
  }

  setEnabled(on) {
    this.enabled = !!on;
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
  }

  setHaptics(on) {
    this.haptics = !!on;
  }

  vibrate(ms = 10) {
    try { if (this.haptics && navigator.vibrate) navigator.vibrate(ms); } catch (e) {}
  }

  toggle() {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  playBeep({ frequency = 440, duration = 0.06, type = 'sine', volume = this.volume }) {
    if (!this.enabled) return;
    this.ensureContext();
    if (!this.context) return;

    const now = this.context.currentTime;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain).connect(this.context.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  bounce() {
    this.playBeep({ frequency: 520, duration: 0.04, type: 'triangle' });
    this.vibrate(6);
  }

  brick() {
    this.playBeep({ frequency: 360, duration: 0.08, type: 'square' });
    this.vibrate(12);
  }

  powerUp() {
    this.playBeep({ frequency: 740, duration: 0.09, type: 'sawtooth' });
    this.vibrate(10);
  }

  loseLife() {
    this.playBeep({ frequency: 180, duration: 0.2, type: 'sine' });
    this.vibrate(30);
  }
}
