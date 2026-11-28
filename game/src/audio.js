// All sound is synthesised with WebAudio — no audio files, nothing to fetch,
// so the game stays offline and self-contained. Sounds are short and silly on
// purpose: a gobble is two descending blips, a jump is a rising chirp.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  /** A single oscillator blip: frequency slides from `from` to `to`. */
  function blip({ from, to, duration, type = 'sine', volume = 0.12, delay = 0 }) {
    const ctx = ensure();
    if (!ctx || muted) return;
    try {
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, start);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + duration);
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  /** A short burst of filtered noise (a thud or a rustle). */
  function noise({ duration, volume = 0.15, delay = 0, lowpass = 1200 }) {
    const ctx = ensure();
    if (!ctx || muted) return;
    try {
      const start = ctx.currentTime + delay;
      const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start(start);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    /** Unlock audio on the first user gesture (browsers require it). */
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    gobble() {
      blip({ from: 320, to: 180, duration: 0.09, type: 'square', volume: 0.07 });
      blip({ from: 260, to: 140, duration: 0.09, type: 'square', volume: 0.07, delay: 0.1 });
      blip({ from: 300, to: 170, duration: 0.08, type: 'square', volume: 0.06, delay: 0.2 });
    },
    jump() {
      blip({ from: 300, to: 620, duration: 0.14, type: 'sine', volume: 0.1 });
    },
    doubleJump() {
      blip({ from: 420, to: 840, duration: 0.12, type: 'triangle', volume: 0.09 });
    },
    slide() {
      noise({ duration: 0.18, volume: 0.08, lowpass: 900 });
    },
    pickup() {
      blip({ from: 880, to: 1320, duration: 0.09, type: 'sine', volume: 0.1 });
    },
    feather() {
      blip({ from: 660, to: 990, duration: 0.1, type: 'sine', volume: 0.1 });
      blip({ from: 990, to: 1480, duration: 0.12, type: 'sine', volume: 0.1, delay: 0.09 });
    },
    hit() {
      noise({ duration: 0.25, volume: 0.2, lowpass: 700 });
      blip({ from: 200, to: 60, duration: 0.25, type: 'sawtooth', volume: 0.12 });
    },
    caught() {
      blip({ from: 392, to: 370, duration: 0.3, type: 'triangle', volume: 0.1 });
      blip({ from: 370, to: 311, duration: 0.3, type: 'triangle', volume: 0.1, delay: 0.3 });
      blip({ from: 311, to: 233, duration: 0.5, type: 'triangle', volume: 0.1, delay: 0.6 });
    },
    escaped() {
      const notes = [523, 659, 784, 1047];
      notes.forEach((note, i) => blip({ from: note, to: note, duration: 0.16, type: 'triangle', volume: 0.11, delay: i * 0.13 }));
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
