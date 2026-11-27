// All sound is synthesized with WebAudio: no audio files, no network.
// Gobbles, pickups, the farmer's alarm sting, the dash whoosh, the win jingle.
export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (muted || !ensure()) return;
    const start = context.currentTime + (delay || 0);
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + dur);
    gain.gain.setValueAtTime(vol || 0.5, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  function noise(dur, vol, lowpass, delay) {
    if (muted || !ensure()) return;
    const start = context.currentTime + (delay || 0);
    const length = Math.max(1, Math.floor(context.sampleRate * dur));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass || 1200;
    const gain = context.createGain();
    gain.gain.setValueAtTime(vol || 0.4, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
  }

  return {
    unlock() { ensure(); if (context && context.state === 'suspended') context.resume(); },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() { return muted; },
    // The turkey's signature: three quick pitch-dipping gobbles.
    gobble() {
      tone(420, 0.09, 'square', 0.35, 180);
      tone(380, 0.09, 'square', 0.35, 170, 0.11);
      tone(460, 0.14, 'square', 0.4, 160, 0.22);
    },
    pickup() { tone(660, 0.08, 'sine', 0.5); tone(990, 0.12, 'sine', 0.5, null, 0.07); },
    feather() { tone(523, 0.1, 'triangle', 0.5); tone(784, 0.1, 'triangle', 0.5, null, 0.09); tone(1047, 0.18, 'triangle', 0.5, null, 0.18); },
    dash() { noise(0.22, 0.5, 2600); },
    toss() { tone(300, 0.1, 'sine', 0.4, 520); },
    hit() { tone(220, 0.25, 'sawtooth', 0.55, 60); noise(0.2, 0.4, 700); },
    // The farmer spots the turkey: a short rising sting.
    spotted() { tone(196, 0.12, 'sawtooth', 0.5, 392); tone(392, 0.16, 'sawtooth', 0.45, 523, 0.1); },
    stageClear() { tone(523, 0.12, 'triangle', 0.5); tone(659, 0.12, 'triangle', 0.5, null, 0.11); tone(784, 0.2, 'triangle', 0.5, null, 0.22); },
    escaped() {
      const notes = [523, 659, 784, 1047, 784, 1047, 1319];
      notes.forEach((freq, i) => tone(freq, 0.22, 'triangle', 0.5, null, i * 0.13));
    },
    caught() {
      const notes = [392, 330, 262, 196];
      notes.forEach((freq, i) => tone(freq, 0.3, 'sawtooth', 0.4, null, i * 0.18));
    },
  };
}
