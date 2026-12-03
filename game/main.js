// Game loop, race state machine (garage, grid countdown, racing, finished), lap & standings tracker, and deterministic simulation step.

import { computePackPacing, createAiField, updateAiDriver } from './ai.js';
import { createAudioEngine } from './audio.js';
import { computeCornerDecision, renderHudOverlay, syncDomUi } from './hud.js';
import { createInputController, readDriverInput } from './input.js';
import { computeGearAndRpm, KMH_TO_MS, MS_TO_KMH, stepCarPhysics } from './physics.js';
import { createRenderer, renderRaceFrame } from './renderer.js';
import { buildTrackGeometry, getTrackCatalog } from './tracks.js';

const FIXED_DT = 1 / 60;
const COUNTDOWN_DURATION = 3.2;

function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function initGame() {
  const canvas = document.getElementById('race-canvas');
  const uiLayer = document.getElementById('ui-layer');
  const renderer = createRenderer(canvas);
  const audio = createAudioEngine();

  let rng = createRng(20261202);
  let track = buildTrackGeometry('caldera');

  const state = {
    mode: 'garage', // 'garage' | 'countdown' | 'racing' | 'paused' | 'finished'
    selectedTrackId: 'caldera',
    selectedCarId: 'kestrel',
    cameraMode: 'chase', // 'chase' | 'wide'
    muted: false,
    animTime: 0,
    raceTime: 0,
    countdownTimer: COUNTDOWN_DURATION,
    countdownLights: 0,
    lastCountdownBeep: 0,
    finishVersion: 0,
    playerPeakSpeedKmh: 0,
    stageFrozen: false,
    drivers: [],
    player: null,
    particles: [],
    skidmarks: [],
  };

  function emitParticle(kind, driver, side) {
    if (state.particles.length > 260) return;
    const spread = (rng() - 0.5) * 0.16;
    if (kind === 'spark' || kind === 'driftSpark') {
      const dir = side || (rng() > 0.5 ? 1 : -1);
      state.particles.push({
        kind,
        distance: driver.distance - 1.2 + (rng() - 0.5) * 2.0,
        offset: driver.offset + dir * 0.16,
        vxOff: -dir * (0.25 + rng() * 0.65),
        alt: 0.35 + rng() * 0.45,
        tailX: dir * (0.45 + rng() * 0.9),
        tailY: 0.35 + rng() * 0.5,
        size: kind === 'spark' ? 0.16 + rng() * 0.14 : 0.12 + rng() * 0.1,
        life: 0.24 + rng() * 0.22,
        maxLife: 0.46,
      });
    } else {
      state.particles.push({
        kind,
        distance: driver.distance - 1.5,
        offset: driver.offset + (rng() > 0.5 ? 0.08 : -0.08) + spread,
        vxOff: (rng() - 0.5) * 0.22,
        alt: 0.2 + rng() * 0.3,
        tailX: 0,
        tailY: 0,
        size: 0.24 + rng() * 0.18,
        life: 0.42 + rng() * 0.24,
        maxLife: 0.66,
      });
    }
  }

  function recordSkidmark(segFloat, offset, slipAbs, wet) {
    if (state.skidmarks.length > 420) {
      state.skidmarks.shift();
    }
    state.skidmarks.push({ segFloat, offset, slipAbs, wet });
  }

  function handleRaceEvent(kind) {
    if (kind === 'apex') audio.playApexChime();
    if (kind === 'scrape' || kind === 'rub') audio.playScrapeBurst();
  }

  function setupGrid(mode = 'countdown') {
    rng = createRng(20261202 + state.selectedTrackId.length * 131 + state.selectedCarId.length * 17);
    track = buildTrackGeometry(state.selectedTrackId);
    state.drivers = createAiField(track, state.selectedCarId);
    state.player = state.drivers.find((d) => d.isPlayer);
    state.particles = [];
    state.skidmarks = [];
    state.raceTime = 0;
    state.countdownTimer = COUNTDOWN_DURATION;
    state.countdownLights = 0;
    state.lastCountdownBeep = 0;
    state.playerPeakSpeedKmh = 0;
    state.mode = mode;

    // In garage preview, let the pack cruise smoothly around the scenic track!
    if (mode === 'garage') {
      state.drivers.forEach((d, idx) => {
        d.distance = 220 + (7 - idx) * 16;
        d.speed = 46;
      });
    }
    syncUiNow();
  }

  function advanceLapCounter(driver) {
    const L = track.totalLength;
    const completedLaps = Math.floor(driver.distance / L);
    const targetLap = completedLaps + 1;

    if (driver.distance >= 0 && targetLap > driver.lap) {
      const lapDuration = Math.max(8, state.raceTime - driver.lapStartTime);
      driver.lapTimes.push(lapDuration);
      if (driver.bestLap === null || lapDuration < driver.bestLap) {
        driver.bestLap = lapDuration;
      }
      driver.lapStartTime = state.raceTime;
      driver.lap = targetLap;

      if (driver.lap > track.spec.laps && !driver.finished) {
        driver.finished = true;
        driver.finishTime = state.raceTime;
        if (driver.isPlayer) {
          finishRace();
        }
      } else if (driver.isPlayer && driver.lap === track.spec.laps) {
        driver.cornerFeedback = 'FINAL LAP · CHECKERED FLAG NEXT PASS';
        driver.cornerFeedbackKind = 'gold';
        driver.cornerFeedbackTimer = 2.6;
      }
    }
  }

  function updateRaceStandings() {
    const ranked = [...state.drivers].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.distance - a.distance;
    });
    ranked.forEach((d, idx) => {
      d.position = idx + 1;
    });
  }

  function finishRace() {
    if (state.mode === 'finished') return;
    state.mode = 'finished';
    state.finishVersion++;
    // Estimate final finish times for any rivals still just behind the checkered line
    const totalRaceDist = track.totalLength * track.spec.laps;
    for (const d of state.drivers) {
      if (!d.finished) {
        const rem = Math.max(2, totalRaceDist - d.distance);
        d.finishTime = state.raceTime + rem / Math.max(42, d.speed || 50);
      }
    }
    updateRaceStandings();
    audio.playFinishFanfare();
    syncUiNow();
  }

  function stepSimulation(dt, controlOverride = null) {
    state.animTime += dt;

    // Update particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life -= dt;
      p.alt += dt * (p.kind === 'smoke' ? 1.15 : 0.6);
      p.offset += p.vxOff * dt * 0.25;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    if (state.mode === 'paused' || state.stageFrozen) return;

    const playerControl = controlOverride || readDriverInput(input);

    if (state.mode === 'garage') {
      // Live animated scenic attract-mode cruise behind the garage selector
      for (const d of state.drivers) {
        const aiCtl = d.isPlayer
          ? { steer: 0, throttle: 0.72, brake: 0, handbrake: false }
          : updateAiDriver(d, track, state.drivers, dt);
        if (d.isPlayer) {
          const sampleAhead = track.segments[(Math.floor(d.distance / track.segLen) + 12) % track.segCount];
          aiCtl.steer = Math.max(-0.8, Math.min(0.8, -d.offset * 1.4 + sampleAhead.curvature * 30));
        }
        stepCarPhysics(d, aiCtl, track, state.drivers, dt, { paceScale: 0.84 });
      }
      updateRaceStandings();
      return;
    }

    if (state.mode === 'countdown') {
      state.countdownTimer -= dt;
      const elapsed = COUNTDOWN_DURATION - state.countdownTimer;
      const lights = Math.min(5, Math.floor((elapsed / (COUNTDOWN_DURATION - 0.35)) * 5) + 1);
      if (lights > state.lastCountdownBeep && lights <= 5) {
        state.lastCountdownBeep = lights;
        audio.playCountdownTone(false);
      }
      state.countdownLights = Math.max(1, lights);

      // Player revs engine on the grid to aim for the green launch zone
      const revTarget = computeGearAndRpm(0, state.player.carSpec.stats.topSpeedKmh, playerControl.throttle, true).rpm;
      state.player.rpm += (revTarget - state.player.rpm) * Math.min(1, dt * 8.5);
      state.player.throttle = playerControl.throttle;
      state.player.steer = playerControl.steer * 0.4;

      // Subtle exhaust puffs on the idling 8-car starting grid
      if (Math.floor(state.animTime * 14) !== Math.floor((state.animTime - dt) * 14)) {
        const puffCar = state.drivers[Math.floor(rng() * state.drivers.length)];
        emitParticle('smoke', puffCar, 0);
      }

      if (state.countdownTimer <= 0) {
        state.mode = 'racing';
        state.raceTime = 0;
        if (state.player.rpm >= 5600 && state.player.rpm <= 7400) {
          state.player.launchBoostTimer = 1.9;
          state.player.launchQuality = 'perfect';
          state.player.cornerFeedback = 'PERFECT LAUNCH · MAXIMUM TRACTION!';
          state.player.cornerFeedbackKind = 'gold';
          state.player.cornerFeedbackTimer = 2.0;
        } else {
          state.player.launchQuality = 'standard';
        }
        audio.playCountdownTone(true);
        syncUiNow();
      }
      audio.updateEngineAudio(state.player, true, track.spec.weather === 'rain');
      return;
    }

    if (state.mode === 'finished') {
      // Cooldown celebration glide past the checkered finish gantry
      for (const d of state.drivers) {
        const sampleAhead = track.segments[(Math.floor(d.distance / track.segLen) + 10) % track.segCount];
        const glideCtl = {
          steer: Math.max(-0.6, Math.min(0.6, -d.offset * 1.1 + sampleAhead.curvature * 24)),
          throttle: 0.34,
          brake: d.speed > 34 ? 0.25 : 0,
          handbrake: false,
        };
        stepCarPhysics(d, glideCtl, track, state.drivers, dt, { paceScale: 0.65 });
      }
      audio.updateEngineAudio(state.player, false, false);
      return;
    }

    // Active racing simulation
    state.raceTime += dt;
    for (const d of state.drivers) {
      const ctl = d.isPlayer ? playerControl : updateAiDriver(d, track, state.drivers, dt);
      const paceScale = computePackPacing(d, state.player, track.totalLength);
      stepCarPhysics(d, ctl, track, state.drivers, dt, {
        emitParticle,
        recordSkidmark,
        pushEvent: handleRaceEvent,
        paceScale,
      });
      advanceLapCounter(d);
    }

    const pSpeedKmh = state.player.speed * MS_TO_KMH;
    if (pSpeedKmh > state.playerPeakSpeedKmh) state.playerPeakSpeedKmh = pSpeedKmh;

    updateRaceStandings();
    audio.updateEngineAudio(state.player, true, track.spec.weather === 'rain');
  }

  function stageShot(shotName) {
    const preset = String(shotName || '').toLowerCase();
    if (!preset) return false;
    state.stageFrozen = false;

    if (preset === 'cover') {
      state.selectedTrackId = 'caldera';
      state.selectedCarId = 'kestrel';
      setupGrid('racing');
      const L = track.totalLength;
      const baseDist = L * 2 + 29 * track.segLen; // Final lap approaching Lighthouse Hairpin brake zone (150/100/50 boards)
      const p = state.player;
      p.distance = baseDist;
      p.lap = 3;
      p.offset = -0.22;
      p.speed = 166 * KMH_TO_MS;
      p.steer = 0.42;
      p.slipAngle = 0.25;
      p.roll = -0.35;
      p.draftCharge = 0.72;
      p.brake = 0;
      p.throttle = 1;
      p.earlyBrakePrepared = false;
      p.cornerFeedback = '';
      p.cornerFeedbackTimer = 0;
      const gr = computeGearAndRpm(166, p.carSpec.stats.topSpeedKmh, 1, false);
      p.gear = gr.gear;
      p.rpm = gr.rpm;
      state.raceTime = 84.18;
      state.animTime = 1.65;
      state.playerPeakSpeedKmh = 178;
      // v3: real lap history so the LAST LAP delta chip reads −0.32s (30.87 vs best 31.19)
      p.lapTimes = [30.87];
      p.bestLap = 31.19;
      p.lapStartTime = 84.18 - 12.4;

      // Place 3 distinct-silhouette rivals tightly within 14-33m ahead for contested wheel-to-wheel action
      const placeMap = {
        'ai-3': { gap: 14.5, off: 0.34, spd: 161, brake: 0.75, slip: 0.14 }, // P3 Okafor (Bullion V8)
        'ai-2': { gap: 23.5, off: -0.38, spd: 158, brake: 0.85, slip: 0.18 }, // P2 Vance (Spire Mk-II)
        'ai-1': { gap: 32.5, off: 0.14, spd: 156, brake: 0.6, slip: 0.12 }, // P1 Soler (Vespaio R-90)
        'ai-4': { gap: -11.0, off: -0.25, spd: 163, brake: 0, slip: 0.08 },
        'ai-5': { gap: -28.0, off: 0.22, spd: 160, brake: 0, slip: 0 },
        'ai-6': { gap: -52.0, off: -0.1, spd: 157, brake: 0, slip: 0 },
        'ai-7': { gap: -78.0, off: 0.2, spd: 154, brake: 0, slip: 0 },
      };
      for (const d of state.drivers) {
        if (d.isPlayer) continue;
        const cfg = placeMap[d.id];
        if (!cfg) continue;
        d.distance = baseDist + cfg.gap;
        d.lap = 3;
        d.offset = cfg.off;
        d.speed = cfg.spd * KMH_TO_MS;
        d.brake = cfg.brake;
        d.slipAngle = cfg.slip;
      }
      // Twin dark drift skidmarks trailing behind the hero car into the braking approach
      for (let k = 0; k < 14; k++) {
        const sf = ((baseDist - k * 1.45) / track.segLen) % track.segCount;
        recordSkidmark(sf < 0 ? sf + track.segCount : sf, -0.22 + k * 0.008, 0.28, false);
      }
      updateRaceStandings();
      state.stageFrozen = true;
      syncUiNow();
      return true;
    }

    if (preset === 'rain') {
      state.selectedTrackId = 'glasswater';
      state.selectedCarId = 'vespaio';
      setupGrid('racing');
      const L = track.totalLength;
      const baseDist = L * 1 + 97.9 * track.segLen; // Past seg 95 tower, right beside brake board 50 + crane + bridge in twilight rain
      const p = state.player;
      p.distance = baseDist;
      p.lap = 2;
      p.offset = -1.14;
      p.speed = 158 * KMH_TO_MS;
      p.steer = -0.34;
      p.slipAngle = -0.22;
      p.scrapeTimer = 0.44;
      p.scrapeSide = -1;
      p.scrapeCount = 1;
      p.throttle = 0.85;
      p.brake = 0.25;
      p.cornerFeedback = 'BARRIER SCRAPE · SPARKS FLYING';
      p.cornerFeedbackKind = 'scrape';
      p.cornerFeedbackTimer = 1.1;
      const gr = computeGearAndRpm(158, p.carSpec.stats.topSpeedKmh, 0.85, false);
      p.gear = gr.gear;
      p.rpm = gr.rpm;
      state.raceTime = 48.62;
      state.animTime = 2.15;
      state.playerPeakSpeedKmh = 169;

      const placeMap = {
        'ai-3': { gap: 19.0, off: 0.28, spd: 155, brake: 0.55 },
        'ai-2': { gap: 31.0, off: -0.18, spd: 151, brake: 0.7 },
        'ai-1': { gap: 45.0, off: 0.12, spd: 154, brake: 0.45 },
        'ai-4': { gap: -14.0, off: 0.2, spd: 152, brake: 0 },
        'ai-5': { gap: -34.0, off: -0.2, spd: 149, brake: 0 },
        'ai-6': { gap: -56.0, off: 0.1, spd: 147, brake: 0 },
        'ai-7': { gap: -80.0, off: -0.3, spd: 145, brake: 0 },
      };
      for (const d of state.drivers) {
        if (d.isPlayer) continue;
        const cfg = placeMap[d.id];
        if (!cfg) continue;
        d.distance = baseDist + cfg.gap;
        d.lap = 2;
        d.offset = cfg.off;
        d.speed = cfg.spd * KMH_TO_MS;
        d.brake = cfg.brake;
      }
      for (let k = 0; k < 12; k++) {
        const sf = ((baseDist - k * 1.4) / track.segLen) % track.segCount;
        recordSkidmark(sf < 0 ? sf + track.segCount : sf, -1.08 + k * 0.015, 0.24, true);
      }
      for (let s = 0; s < 10; s++) emitParticle('spark', p, -1);
      updateRaceStandings();
      state.stageFrozen = true;
      syncUiNow();
      return true;
    }

    if (preset === 'finish') {
      state.selectedTrackId = 'redrock';
      state.selectedCarId = 'spire';
      setupGrid('racing');
      const totalRaceDist = track.totalLength * track.spec.laps;
      const p = state.player;
      p.distance = totalRaceDist + 68; // Post-checkered celebration glide framing Redrock mesas & sandstone arch
      p.lap = 4;
      p.offset = -0.26;
      p.speed = 186 * KMH_TO_MS;
      p.bestLap = 31.19;
      p.cleanApexCount = 3;
      p.finished = true;
      p.finishTime = 98.42;
      const gr = computeGearAndRpm(186, p.carSpec.stats.topSpeedKmh, 1, false);
      p.gear = gr.gear;
      p.rpm = gr.rpm;
      state.raceTime = 98.42;
      state.animTime = 1.15;
      state.playerPeakSpeedKmh = 192;

      const finishGaps = {
        'ai-1': { dist: -18, off: 0.35, ft: 101.15 },
        'ai-3': { dist: -32, off: -0.15, ft: 102.38 },
        'ai-2': { dist: -48, off: 0.25, ft: 103.64 },
        'ai-6': { dist: -62, off: -0.3, ft: 104.22 },
        'ai-4': { dist: -76, off: 0.15, ft: 104.95 },
        'ai-5': { dist: -92, off: -0.22, ft: 105.54 },
        'ai-7': { dist: -110, off: 0.28, ft: 106.18 },
      };
      for (const d of state.drivers) {
        if (d.isPlayer) continue;
        const cfg = finishGaps[d.id];
        if (!cfg) continue;
        d.distance = totalRaceDist + cfg.dist;
        d.offset = cfg.off;
        d.finished = true;
        d.finishTime = cfg.ft;
      }
      finishRace();
      state.stageFrozen = true;
      return true;
    }

    if (preset === 'grid') {
      state.selectedTrackId = 'caldera';
      state.selectedCarId = 'kestrel';
      setupGrid('countdown');
      state.countdownLights = 4;
      state.countdownTimer = 0.85;
      state.player.rpm = 6380;
      state.player.throttle = 0.74;
      state.stageFrozen = true;
      syncUiNow();
      return true;
    }

    return false;
  }

  const actions = {
    selectTrack(trackId) {
      state.stageFrozen = false;
      state.selectedTrackId = trackId;
      setupGrid('garage');
    },
    selectCar(carId) {
      state.stageFrozen = false;
      state.selectedCarId = carId;
      setupGrid('garage');
    },
    startRace() {
      state.stageFrozen = false;
      audio.resume();
      setupGrid('countdown');
    },
    openGarage() {
      state.stageFrozen = false;
      setupGrid('garage');
    },
    nextTrack() {
      state.stageFrozen = false;
      const catalog = getTrackCatalog();
      const idx = catalog.findIndex((t) => t.id === state.selectedTrackId);
      state.selectedTrackId = catalog[(idx + 1) % catalog.length].id;
      audio.resume();
      setupGrid('countdown');
    },
    toggleCamera() {
      state.cameraMode = state.cameraMode === 'chase' ? 'wide' : 'chase';
      syncUiNow();
    },
    togglePause() {
      state.stageFrozen = false;
      if (state.mode === 'racing') state.mode = 'paused';
      else if (state.mode === 'paused') state.mode = 'racing';
      syncUiNow();
    },
    toggleMute() {
      state.muted = audio.toggleMute();
      syncUiNow();
    },
  };

  function syncUiNow() {
    syncDomUi(uiLayer, state, track, actions);
  }

  const input = createInputController(canvas, (code) => {
    audio.resume();
    if (state.stageFrozen) state.stageFrozen = false;
    if (state.mode === 'garage' && (code === 'Enter' || code === 'Space')) {
      actions.startRace();
      return;
    }
    if (code === 'KeyC') actions.toggleCamera();
    if (code === 'KeyG') actions.openGarage();
    if (code === 'KeyR' && state.mode !== 'garage') actions.startRace();
    if (code === 'KeyP' || code === 'Escape') actions.togglePause();
    if (code === 'KeyM') actions.toggleMute();
    if (code === 'KeyN' && state.mode === 'finished') actions.nextTrack();
    if (state.mode === 'garage') {
      const carKeys = { Digit1: 'kestrel', Digit2: 'vespaio', Digit3: 'bullion', Digit4: 'spire' };
      if (carKeys[code]) actions.selectCar(carKeys[code]);
    }
  });

  // Expose read-only telemetry snapshot for automated Chrome playtesting.
  window.__CRESTLINE_TELEMETRY__ = () => {
    const wrapped = ((state.player.distance % track.totalLength) + track.totalLength) % track.totalLength;
    const sample = track.segments[Math.floor(wrapped / track.segLen) % track.segCount];
    const lookAhead = track.segments[(Math.floor(wrapped / track.segLen) + 14) % track.segCount];
    const lookFar = track.segments[(Math.floor(wrapped / track.segLen) + 26) % track.segCount];
    const aiDrivers = state.drivers.filter((d) => !d.isPlayer);
    const gaps = aiDrivers.map((d) => Math.abs(d.distance - state.player.distance));
    const nearRivals = aiDrivers.filter((d) => {
      const g = d.distance - state.player.distance;
      return g > 4 && g < 95;
    }).length;
    return {
      mode: state.mode,
      trackId: track.id,
      trackLength: track.totalLength,
      carId: state.player.carSpec.id,
      raceTime: state.raceTime,
      countdownLights: state.countdownLights,
      player: {
        distance: state.player.distance,
        wrappedDistance: wrapped,
        distToFinish: track.totalLength - wrapped,
        offset: state.player.offset,
        speedKmh: state.player.speed * MS_TO_KMH,
        gear: state.player.gear,
        rpm: state.player.rpm,
        lap: state.player.lap,
        position: state.player.position,
        slipAngle: state.player.slipAngle,
        scrapeTimer: state.player.scrapeTimer,
        apexBoostTimer: state.player.apexBoostTimer,
        cleanApexCount: state.player.cleanApexCount,
        scrapeCount: state.player.scrapeCount,
        draftCharge: state.player.draftCharge,
        finished: state.player.finished,
      },
      road: {
        curvature: sample.curvature,
        lookCurvature: lookAhead.curvature,
        farCurvature: lookFar.curvature,
        inBrakeZone: Boolean(sample.brakeZone),
        brakeTargetKmh: sample.brakeZone ? sample.brakeZone.targetSpeedKmh : (lookAhead.cornerZone ? lookAhead.cornerZone.targetSpeedKmh : 260),
        cornerDir: sample.cornerZone ? sample.cornerZone.dir : (lookAhead.cornerZone ? lookAhead.cornerZone.dir : 0),
        zoneName: sample.zoneName,
      },
      decision: computeCornerDecision(state, track),
      pack: {
        aiCount: aiDrivers.length,
        aiAvgDistance: aiDrivers.reduce((s, d) => s + d.distance, 0) / Math.max(1, aiDrivers.length),
        minGapMeters: Math.min(...gaps),
        within60m: gaps.filter((g) => g <= 60).length,
        nearAhead: nearRivals,
      },
    };
  };

  // Expose deterministic screenshot staging hook for reproducible captures.
  window.__CRESTLINE_STAGE__ = stageShot;

  // Start in interactive Garage unless a deterministic ?shot= preset is requested.
  const shotParam = new URLSearchParams(window.location.search).get('shot');
  if (!shotParam || !stageShot(shotParam)) {
    setupGrid('garage');
  }

  let lastTs = performance.now();
  let acc = 0;

  function frameLoop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
    lastTs = now;
    acc += dt;
    while (acc >= FIXED_DT) {
      stepSimulation(FIXED_DT);
      acc -= FIXED_DT;
    }
    renderRaceFrame(renderer, state, track);
    renderHudOverlay(renderer.ctx, state, track);
    requestAnimationFrame(frameLoop);
  }

  requestAnimationFrame(frameLoop);
}

initGame();
