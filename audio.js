/* ==========================================================================
   抽屉地图 · Drawer Atlas — Pure Web Audio Tactile Carpentry Synthesizer
   ========================================================================== */

window.DRAWER_AUDIO = (() => {
  let ctx = null;
  let enabled = true;

  function ensureCtx() {
    if (!enabled) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function setEnabled(val) {
    enabled = Boolean(val);
  }

  function isEnabled() {
    return enabled;
  }

  // Soft wooden slide + gentle end stop
  function playDrawerSlide(opening = true) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;

    // Filtered friction noise
    const dur = 0.14;
    const bufferSize = Math.floor(c.sampleRate * dur);
    const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
    }

    const noise = c.createBufferSource();
    noise.buffer = buffer;

    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(opening ? 320 : 260, now);
    filter.frequency.exponentialRampToValueAtTime(opening ? 520 : 190, now + dur);
    filter.Q.value = 1.8;

    const gain = c.createGain();
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter).connect(gain).connect(c.destination);
    noise.start(now);
    noise.stop(now + dur);

    // Subtle wooden thud latch
    const osc = c.createOscillator();
    const oscGain = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(opening ? 145 : 118, now + 0.05);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.13);
    oscGain.gain.setValueAtTime(0.06, now + 0.05);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(oscGain).connect(c.destination);
    osc.start(now + 0.05);
    osc.stop(now + 0.14);
  }

  // Crisp card tuck tap
  function playTuck() {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.065);
    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(gain).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  // Warm two-tone radar locate chime
  function playRadarLocate() {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const notes = [587.33, 880]; // D5 -> A5 warm fifth
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.075;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.07, start);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.28);
      osc.connect(gain).connect(c.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  // Soft dust brush swish
  function playDustBrush() {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const dur = 0.18;
    const bufferSize = Math.floor(c.sampleRate * dur);
    const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = c.createBufferSource();
    noise.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1200;
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter).connect(gain).connect(c.destination);
    noise.start(now);
    noise.stop(now + dur);
  }

  return {
    setEnabled,
    isEnabled,
    playDrawerSlide,
    playTuck,
    playRadarLocate,
    playDustBrush
  };
})();
