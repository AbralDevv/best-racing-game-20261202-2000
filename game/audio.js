// Procedural Web Audio engine: multi-harmonic RPM synthesizer, tire drift hiss, scrape burst, countdown tones, and finish chord.

export function createAudioEngine() {
  let ctx = null;
  let master = null;
  let engineOsc1 = null;
  let engineOsc2 = null;
  let engineGain = null;
  let driftNoise = null;
  let driftFilter = null;
  let driftGain = null;
  let muted = false;
  let initialized = false;

  function ensureStarted() {
    if (initialized || muted) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = 0.24;
      master.connect(ctx.destination);

      // Dual-oscillator race engine voice
      engineOsc1 = ctx.createOscillator();
      engineOsc2 = ctx.createOscillator();
      engineOsc1.type = 'sawtooth';
      engineOsc2.type = 'triangle';
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 620;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0.0001;

      engineOsc1.connect(engineFilter);
      engineOsc2.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(master);
      engineOsc1.start();
      engineOsc2.start();

      // Filtered noise buffer for tire drift squeal / wet spray
      const bufLen = ctx.sampleRate * 1.5;
      const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      driftNoise = ctx.createBufferSource();
      driftNoise.buffer = noiseBuf;
      driftNoise.loop = true;
      driftFilter = ctx.createBiquadFilter();
      driftFilter.type = 'bandpass';
      driftFilter.frequency.value = 1150;
      driftFilter.Q.value = 3.2;
      driftGain = ctx.createGain();
      driftGain.gain.value = 0.0001;

      driftNoise.connect(driftFilter);
      driftFilter.connect(driftGain);
      driftGain.connect(master);
      driftNoise.start();

      initialized = true;
    } catch {
      // Ignore autoplay restrictions until user gesture
    }
  }

  function resume() {
    ensureStarted();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function updateEngineAudio(driver, isRacing, isWet) {
    if (!initialized || !ctx || muted) return;
    const now = ctx.currentTime;
    if (!isRacing) {
      engineGain.gain.setTargetAtTime(0.0001, now, 0.08);
      driftGain.gain.setTargetAtTime(0.0001, now, 0.08);
      return;
    }
    const rpmNorm = Math.max(0.15, Math.min(1.2, driver.rpm / 7800));
    const baseFreq = 58 + rpmNorm * 145 + driver.gear * 9;
    engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
    engineOsc2.frequency.setTargetAtTime(baseFreq * 1.505, now, 0.04);
    engineGain.gain.setTargetAtTime(0.08 + driver.throttle * 0.11, now, 0.05);

    const slip = Math.abs(driver.slipAngle);
    const driftLevel = slip > 0.14 && driver.speed > 18 ? Math.min(0.16, (slip - 0.12) * 0.32) : 0.0001;
    driftFilter.frequency.setTargetAtTime(isWet ? 760 : 1280 + slip * 480, now, 0.05);
    driftGain.gain.setTargetAtTime(driftLevel, now, 0.05);
  }

  function playCountdownTone(isGo) {
    if (!initialized || !ctx || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = isGo ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.42 : 0.18));
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + (isGo ? 0.45 : 0.2));
  }

  function playScrapeBurst() {
    if (!initialized || !ctx || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(290, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.14);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  function playApexChime() {
    if (!initialized || !ctx || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.setValueAtTime(880, now + 0.07);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  function playFinishFanfare() {
    if (!initialized || !ctx || muted) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.085);
      g.gain.setValueAtTime(0.12, now + i * 0.085);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.085 + 0.42);
      osc.connect(g);
      g.connect(master);
      osc.start(now + i * 0.085);
      osc.stop(now + i * 0.085 + 0.45);
    });
  }

  function toggleMute() {
    muted = !muted;
    if (master && ctx) {
      master.gain.setTargetAtTime(muted ? 0.0001 : 0.24, ctx.currentTime, 0.04);
    }
    return muted;
  }

  return {
    resume,
    updateEngineAudio,
    playCountdownTone,
    playScrapeBurst,
    playApexChime,
    playFinishFanfare,
    toggleMute,
    isMuted: () => muted,
  };
}
