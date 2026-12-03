// Sound, synthesised live with WebAudio — no audio files, no network. An engine hum
// that follows the speed, countdown beeps, a nitro whoosh, a scrape thud, a wrench
// chime and a finish fanfare. Everything is guarded: no context exists until the
// player first presses a key or clicks, so autoplay rules never block the game.

export function createAudio() {
  let context = null;
  let engineOsc = null;
  let engineGain = null;
  let noiseBuffer = null;
  let muted = false;

  function ensure() {
    if (context) return true;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return false;
      context = new Ctor();
      noiseBuffer = context.createBuffer(1, context.sampleRate * 0.5, context.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      engineOsc = context.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter).connect(engineGain).connect(context.destination);
      engineOsc.start();
      return true;
    } catch {
      return false;
    }
  }

  function blip(frequency, duration, type, volume, when = 0) {
    if (!context || muted) return;
    const start = context.currentTime + when;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(context.destination);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  function noise(duration, volume, filterFreq) {
    if (!context || muted || !noiseBuffer) return;
    const source = context.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
    source.connect(filter).connect(gain).connect(context.destination);
    source.start();
    source.stop(context.currentTime + duration);
  }

  return {
    /** Call from the first key or click: builds the context and starts the engine hum. */
    unlock() {
      ensure();
      if (context && context.state === 'suspended') context.resume().catch(() => {});
    },
    /** The engine hum follows speed (0..1) and whether nitro is burning. */
    engine(speed01, nitroOn) {
      if (!context || !engineOsc || !engineGain || muted) return;
      const target = nitroOn ? 0.085 : 0.028 + speed01 * 0.05;
      engineGain.gain.setTargetAtTime(target, context.currentTime, 0.08);
      engineOsc.frequency.setTargetAtTime(58 + speed01 * 165 + (nitroOn ? 55 : 0), context.currentTime, 0.08);
    },
    /** Mute or unmute everything (M key). */
    toggleMute() {
      muted = !muted;
      if (engineGain && context) engineGain.gain.setTargetAtTime(0, context.currentTime, 0.05);
      return muted;
    },
    get isMuted() {
      return muted;
    },
    countBeep(final) {
      blip(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.12);
    },
    lapChime() {
      blip(660, 0.16, 'sine', 0.14);
      blip(990, 0.3, 'sine', 0.14, 0.12);
    },
    nitroWhoosh() {
      noise(0.5, 0.22, 900);
    },
    scrape() {
      noise(0.18, 0.2, 300);
    },
    bump() {
      blip(110, 0.16, 'triangle', 0.25);
      noise(0.12, 0.16, 220);
    },
    wrench() {
      blip(1046, 0.12, 'sine', 0.14);
      blip(1318, 0.22, 'sine', 0.14, 0.09);
    },
    overtake() {
      blip(784, 0.1, 'sine', 0.1);
    },
    fanfare() {
      [523, 659, 784, 1046].forEach((freq, i) => blip(freq, 0.35, 'triangle', 0.16, i * 0.14));
    },
  };
}
