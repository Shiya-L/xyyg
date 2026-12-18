// Pure Web Audio API campus soundscape & school bell synthesizer (zero audio files).
export function createCampusAudio() {
  let ctx = null;
  let master = null;
  let windGain = null;
  let windFilter = null;
  let enabled = false;
  let mode = 'day'; // 'day' | 'dusk' | 'night'
  let bioTimer = null;

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    // 4-second looping pink-ish noise buffer for soft campus breeze
    const sr = ctx.sampleRate;
    const len = sr * 4;
    const buf = ctx.createBuffer(1, len, sr);
    const out = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      out[i] = (b0 + b1 + b2 + white * 0.018) * 0.35;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 420;
    windFilter.Q.value = 0.7;

    // Gentle LFO breathing on the breeze filter
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.11;
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain).connect(windFilter.frequency);
    lfo.start();

    windGain = ctx.createGain();
    windGain.gain.value = 0.08;
    src.connect(windFilter).connect(windGain).connect(master);
    src.start();
    return ctx;
  }

  function applyProfile() {
    if (!ctx || !windFilter || !windGain) return;
    const now = ctx.currentTime;
    if (mode === 'night') {
      windFilter.frequency.setTargetAtTime(250, now, 0.4);
      windGain.gain.setTargetAtTime(0.055, now, 0.4);
    } else if (mode === 'dusk') {
      windFilter.frequency.setTargetAtTime(360, now, 0.4);
      windGain.gain.setTargetAtTime(0.075, now, 0.4);
    } else {
      windFilter.frequency.setTargetAtTime(460, now, 0.4);
      windGain.gain.setTargetAtTime(0.085, now, 0.4);
    }
  }

  function chirpBird() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime + 0.03;
    const notes = 2 + (Math.random() < 0.45 ? 1 : 0);
    const baseFreq = 2600 + Math.random() * 1600;
    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.value = (Math.random() - 0.5) * 1.4;
      panner.connect(master);
    }
    const dest = panner || master;
    for (let i = 0; i < notes; i++) {
      const t = now + i * (0.11 + Math.random() * 0.05);
      const dur = 0.075 + Math.random() * 0.05;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const f0 = baseFreq * (0.9 + Math.random() * 0.25);
      const f1 = f0 * (Math.random() < 0.55 ? 1.28 : 0.78);
      osc.frequency.setValueAtTime(f0, t);
      osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.022 + Math.random() * 0.015, t + 0.016);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g).connect(dest);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }
  }

  function chirpCricket() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime + 0.03;
    const pulses = 3 + (Math.random() < 0.5 ? 1 : 0);
    const freq = 4150 + Math.random() * 480;
    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.value = (Math.random() - 0.5) * 1.6;
      panner.connect(master);
    }
    const dest = panner || master;
    for (let i = 0; i < pulses; i++) {
      const t = now + i * 0.068;
      const dur = 0.042;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.012 + Math.random() * 0.007, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g).connect(dest);
      osc.start(t);
      osc.stop(t + dur + 0.015);
    }
  }

  function scheduleBio() {
    clearTimeout(bioTimer);
    if (!enabled) return;
    const delay = mode === 'night'
      ? 1400 + Math.random() * 2600
      : mode === 'dusk'
        ? 2800 + Math.random() * 4200
        : 2000 + Math.random() * 3800;
    bioTimer = setTimeout(() => {
      if (!enabled) return;
      if (mode === 'night') chirpCricket();
      else chirpBird();
      scheduleBio();
    }, delay);
  }

  function setEnabled(next) {
    enabled = !!next;
    if (enabled) {
      const c = ensureContext();
      if (!c) { enabled = false; return false; }
      applyProfile();
      master.gain.cancelScheduledValues(c.currentTime);
      master.gain.setTargetAtTime(0.9, c.currentTime, 0.25);
      scheduleBio();
    } else {
      clearTimeout(bioTimer);
      if (ctx && master) {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
      }
    }
    return enabled;
  }

  function setMode(timeIndex) {
    mode = timeIndex === 2 ? 'night' : timeIndex === 1 ? 'dusk' : 'day';
    applyProfile();
  }

  // Classic gentle 3-note campus bell chime (usable even when ambience is muted)
  function playBell(kind = 'break') {
    const c = ensureContext();
    if (!c) return;
    const out = c.createGain();
    out.gain.value = 0.18;
    out.connect(c.destination);
    const notes = kind === 'break'
      ? [659.25, 523.25, 587.33, 392.00] // E5 C5 D5 G4 (classic school bell)
      : [392.00, 587.33, 659.25, 523.25];
    const now = c.currentTime + 0.04;
    notes.forEach((freq, i) => {
      const t = now + i * 0.42;
      const osc = c.createOscillator();
      const overtone = c.createOscillator();
      const g = c.createGain();
      osc.type = 'sine';
      overtone.type = 'triangle';
      osc.frequency.value = freq;
      overtone.frequency.value = freq * 2;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.65, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
      const og = c.createGain();
      og.gain.value = 0.15;
      osc.connect(g);
      overtone.connect(og).connect(g);
      g.connect(out);
      osc.start(t);
      overtone.start(t);
      osc.stop(t + 0.9);
      overtone.stop(t + 0.9);
    });
  }

  function playHeartbeat(intensity = 0.6) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + 0.01;
    const vol = 0.08 + Math.max(0, Math.min(1, intensity)) * 0.16;
    [0, 0.18].forEach((offset, idx) => {
      const t = now + offset;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 66 : 56, t);
      osc.frequency.exponentialRampToValueAtTime(34, t + 0.14);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(idx === 0 ? vol : vol * 0.72, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(g).connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  function playWhistle(kind = 'broadcast') {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + 0.02;
    const tones = kind === 'taunt'
      ? [[1320, 1760, 0.14, 0], [1560, 2120, 0.22, 0.17]]
      : kind === 'final'
        ? [[880, 1320, 0.18, 0], [1320, 990, 0.22, 0.2]]
        : kind === 'still'
          ? [[720, 520, 0.11, 0]]
          : [[1180, 1480, 0.16, 0]];
    const peak = kind === 'taunt' ? 0.11 : kind === 'final' ? 0.1 : 0.055;
    for (const [f0, f1, dur, offset] of tones) {
      const t = now + offset;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0, t);
      osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g).connect(c.destination);
      osc.start(t);
      osc.stop(t + dur + 0.03);
    }
  }

  function playTagSound() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + 0.01;
    [523.25, 659.25, 1046.5].forEach((freq, i) => {
      const t = now + i * 0.075;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      osc.connect(g).connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  function playFlashlightClick(on = true) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + 0.005;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(on ? 1500 : 980, now);
    osc.frequency.exponentialRampToValueAtTime(on ? 600 : 420, now + 0.03);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
    osc.connect(g).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  function playTerrCapture(gained = 10, hasIsland = false) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + 0.01;
    const notes = hasIsland
      ? [523.25, 659.25, 783.99, 1046.5] // C5 E5 G5 C6 for Go island capture!
      : gained >= 30
        ? [523.25, 659.25, 783.99]
        : [587.33, 783.99];
    notes.forEach((freq, i) => {
      const t = now + i * 0.055;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(hasIsland ? 0.13 : 0.095, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(g).connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  function playTerrCut(isSelfVictim = false) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + 0.01;
    const tones = isSelfVictim
      ? [[440, 196, 0.24, 0], [311, 147, 0.26, 0.09]]
      : [[987.77, 1318.5, 0.12, 0], [1318.5, 1760, 0.18, 0.08]];
    for (const [f0, f1, dur, off] of tones) {
      const t = now + off;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = isSelfVictim ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f0, t);
      osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(isSelfVictim ? 0.09 : 0.12, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g).connect(c.destination);
      osc.start(t);
      osc.stop(t + dur + 0.03);
    }
  }

  function playTerrGolden() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + 0.01;
    [880, 1174.66, 1318.5].forEach((freq, i) => {
      const t = now + i * 0.07;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.08, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      osc.connect(g).connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  return {
    setEnabled,
    setMode,
    playBell,
    playHeartbeat,
    playWhistle,
    playTagSound,
    playFlashlightClick,
    playTerrCapture,
    playTerrCut,
    playTerrGolden,
    isEnabled: () => enabled,
  };
}
