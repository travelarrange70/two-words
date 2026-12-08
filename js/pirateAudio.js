/**
 * pirateAudio.js - Synthesized Web Audio Sound FX & Haptics Engine
 * Zero external audio files required — produces crisp naval battle FX natively!
 */

window.pirateAudio = (function() {
  let ctx = null;
  let masterGain = null;
  let muted = false;

  try {
    muted = localStorage.getItem('tw_audio_muted') === '1';
  } catch (e) {}

  function getAudioContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        masterGain.gain.value = muted ? 0 : 0.85;
        masterGain.connect(ctx.destination);
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume();
    }
    return ctx;
  }

  function getOutput() {
    const audioCtx = getAudioContext();
    if (!audioCtx) return null;
    return masterGain || audioCtx.destination;
  }

  function haptic(pattern) {
    if (muted) return;
    try {
      if (navigator && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch (e) {}
  }

  return {
    isMuted: function() {
      return muted;
    },

    setMuted: function(value) {
      muted = Boolean(value);
      try {
        localStorage.setItem('tw_audio_muted', muted ? '1' : '0');
      } catch (e) {}
      if (masterGain && ctx) {
        masterGain.gain.setValueAtTime(muted ? 0 : 0.85, ctx.currentTime);
      }
      return muted;
    },

    toggleMute: function() {
      return this.setMuted(!muted);
    },

    haptic: haptic,

    // 🖱️ Crisp UI tap
    playClick: function() {
      const audioCtx = getAudioContext();
      const out = getOutput();
      if (!audioCtx || !out || muted) return;

      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(320, audioCtx.currentTime + 0.045);

      gain.gain.setValueAtTime(0.18, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.05);

      osc.connect(gain);
      gain.connect(out);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.055);
      haptic(10);
    },

    // 💣 Cannon shot explosion + rumble
    playCannon: function() {
      const audioCtx = getAudioContext();
      const out = getOutput();
      if (!audioCtx || !out || muted) return;

      const bufferSize = audioCtx.sampleRate * 0.8;
      const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);

      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (audioCtx.sampleRate * 0.12));
      }

      const noise = audioCtx.createBufferSource();
      noise.buffer = buffer;

      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(340, audioCtx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(30, audioCtx.currentTime + 0.6);

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(1.0, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.7);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(out);

      noise.start();
      haptic([25, 20, 40]);
    },

    // 💥 Hull impact thud
    playHit: function() {
      const audioCtx = getAudioContext();
      const out = getOutput();
      if (!audioCtx || !out || muted) return;

      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(150, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(42, audioCtx.currentTime + 0.18);

      gain.gain.setValueAtTime(0.7, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.2);

      osc.connect(gain);
      gain.connect(out);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.22);
      haptic(30);
    },

    // ⚡ Critical hit metallic ring + punch
    playCrit: function() {
      const audioCtx = getAudioContext();
      const out = getOutput();
      if (!audioCtx || !out || muted) return;

      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(220, audioCtx.currentTime + 0.22);

      gain.gain.setValueAtTime(0.45, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.25);

      osc.connect(gain);
      gain.connect(out);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.26);
      haptic([35, 15, 55]);
    },

    // ⚔️ Sword clashing steel sound for boarding
    playSwordClash: function() {
      const audioCtx = getAudioContext();
      const out = getOutput();
      if (!audioCtx || !out || muted) return;

      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(2400, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(800, audioCtx.currentTime + 0.25);

      gain.gain.setValueAtTime(0.8, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.28);

      osc.connect(gain);
      gain.connect(out);

      osc.start();
      osc.stop(audioCtx.currentTime + 0.3);
      haptic([20, 15, 25]);
    },

    // 💨 Wind whoosh / tacking evasion sound
    playWhoosh: function() {
      const audioCtx = getAudioContext();
      const out = getOutput();
      if (!audioCtx || !out || muted) return;

      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(180, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(450, audioCtx.currentTime + 0.15);
      osc.frequency.exponentialRampToValueAtTime(120, audioCtx.currentTime + 0.35);

      gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gain.gain.linearRampToValueAtTime(0.5, audioCtx.currentTime + 0.15);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);

      osc.connect(gain);
      gain.connect(out);

      osc.start();
      osc.stop(audioCtx.currentTime + 0.45);
      haptic(15);
    },

    // 💰 Gold doubloons / loot pickup sparkle
    playLootPickup: function() {
      const audioCtx = getAudioContext();
      const out = getOutput();
      if (!audioCtx || !out || muted) return;

      const notes = [880, 1174.66, 1567.98]; // A5, D6, G6
      notes.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        const t = audioCtx.currentTime + idx * 0.065;

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.32, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

        osc.connect(gain);
        gain.connect(out);
        osc.start(t);
        osc.stop(t + 0.24);
      });
      haptic([15, 25, 30]);
    },

    // 🏆 Victory fanfare / plundered doubloons jingle
    playVictory: function() {
      const audioCtx = getAudioContext();
      const out = getOutput();
      if (!audioCtx || !out || muted) return;

      const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
      notes.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        const t = audioCtx.currentTime + idx * 0.12;

        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, t);

        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.25, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);

        osc.connect(gain);
        gain.connect(out);

        osc.start(t);
        osc.stop(t + 0.38);
      });
      haptic([30, 40, 30, 40, 80]);
    }
  };
})();
