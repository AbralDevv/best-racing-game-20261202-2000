// Vehicle physics: early-braking weight transfer, apex-exit boost, drift slip angle, slipstream drafting, and barrier/rival scrape dynamics.

import { sampleTrackAt } from './tracks.js';

export const KMH_TO_MS = 1 / 3.6;
export const MS_TO_KMH = 3.6;

export function createDriverState(opts) {
  const {
    id,
    name,
    isPlayer = false,
    carSpec,
    startDistance,
    startOffset,
    gridSlot,
    aiProfile = null,
  } = opts;

  return {
    id,
    name,
    isPlayer,
    carSpec,
    gridSlot,
    aiProfile,
    distance: startDistance,
    offset: startOffset, // -1 (left edge) .. +1 (right edge)
    speed: 0, // m/s
    steer: 0,
    throttle: 0,
    brake: 0,
    slipAngle: 0, // rad, positive = nose pointing right while tail slides left
    roll: 0,
    bounce: 0,
    gear: 1,
    rpm: 2100,
    lap: 1,
    lapStartTime: 0,
    lapTimes: [],
    bestLap: null,
    finished: false,
    finishTime: null,
    position: gridSlot + 1,
    // Early-braking & apex mastery state
    activeCornerIndex: -1,
    earlyBrakePrepared: false,
    earlyBrakeQuality: 0,
    apexClaimedCorner: -1,
    apexBoostTimer: 0,
    cleanApexCount: 0,
    totalCornerCount: 0,
    cornerFeedback: '',
    cornerFeedbackKind: 'neutral', // 'good' | 'gold' | 'warn' | 'scrape'
    cornerFeedbackTimer: 0,
    // Drift, scrape, launch & slipstream
    driftHeat: 0,
    scrapeTimer: 0,
    scrapeSide: 0,
    scrapeCount: 0,
    draftCharge: 0,
    draftTargetId: null,
    launchBoostTimer: 0,
    launchQuality: 'none',
    prevWrapped: null,
    lastSample: null,
  };
}

export function computeGearAndRpm(speedKmh, topSpeedKmh, throttle, launchMode) {
  if (launchMode) {
    return { gear: 1, rpm: Math.round(1900 + throttle * 6100) };
  }
  const ratio = Math.max(0, speedKmh / Math.max(180, topSpeedKmh));
  const thresholds = [0, 0.22, 0.40, 0.58, 0.75, 0.90, 1.25];
  let gear = 1;
  for (let g = 1; g <= 6; g++) {
    if (ratio >= thresholds[g - 1]) gear = g;
  }
  const low = thresholds[gear - 1];
  const high = thresholds[gear];
  const gearFrac = Math.max(0, Math.min(1, (ratio - low) / Math.max(0.08, high - low)));
  const rpm = Math.round(2300 + gearFrac * 5900 + (throttle > 0.2 ? 320 : 0));
  return { gear, rpm: Math.min(8600, rpm) };
}

export function evaluateBrakeZone(driver, sample, dt, pushEvent) {
  const seg = sample.segment;
  const speedKmh = driver.speed * MS_TO_KMH;
  const bz = seg.brakeZone;
  const cz = seg.cornerZone;

  if (bz) {
    if (driver.activeCornerIndex !== bz.index) {
      driver.activeCornerIndex = bz.index;
      driver.earlyBrakePrepared = false;
      driver.earlyBrakeQuality = 0;
    }
    // Reward braking early in the approach zone before turning into the apex
    if (driver.brake > 0.16 && speedKmh > 60) {
      driver.earlyBrakeQuality = Math.min(1, driver.earlyBrakeQuality + dt * 3.1);
      if (driver.earlyBrakeQuality >= 0.24 && speedKmh <= bz.targetSpeedKmh + 34) {
        driver.earlyBrakePrepared = true;
        if (driver.isPlayer && driver.cornerFeedbackTimer <= 0.05) {
          driver.cornerFeedback = `EARLY BRAKE READY · ${bz.name.toUpperCase()}`;
          driver.cornerFeedbackKind = 'good';
          driver.cornerFeedbackTimer = 0.65;
        }
      }
    }
  }

  if (cz) {
    if (driver.activeCornerIndex !== cz.index) {
      driver.activeCornerIndex = cz.index;
      driver.totalCornerCount++;
    }
    const insideOffset = cz.dir; // +1 right turn => inside kerb is +offset; -1 left => -offset
    const nearInsideApex = driver.offset * insideOffset > 0.08;
    const controlledSpeed = speedKmh <= cz.targetSpeedKmh + 32;

    if (
      seg.isApexCore &&
      driver.apexClaimedCorner !== cz.index
    ) {
      driver.apexClaimedCorner = cz.index;
      if (driver.earlyBrakePrepared && nearInsideApex && controlledSpeed) {
        driver.apexBoostTimer = 1.95;
        driver.cleanApexCount++;
        driver.earlyBrakePrepared = false;
        if (driver.isPlayer) {
          const bonusPct = Math.round((driver.carSpec.stats.apexBonus - 1) * 100);
          driver.cornerFeedback = `EARLY BRAKE · CLEAN APEX +${bonusPct}% EXIT`;
          driver.cornerFeedbackKind = 'gold';
          driver.cornerFeedbackTimer = 2.2;
          if (pushEvent) pushEvent('apex', driver);
        }
      } else if (speedKmh > cz.targetSpeedKmh + 36 && driver.isPlayer) {
        driver.cornerFeedback = 'LATE ENTRY · WASHING WIDE';
        driver.cornerFeedbackKind = 'warn';
        driver.cornerFeedbackTimer = 1.2;
      }
    }
  } else if (!bz && driver.activeCornerIndex !== -1) {
    driver.activeCornerIndex = -1;
    driver.earlyBrakePrepared = false;
    driver.earlyBrakeQuality = 0;
  }
}

export function computeSlipstream(driver, allDrivers, trackLength, dt) {
  let foundTarget = null;
  let bestDist = 44;

  for (const other of allDrivers) {
    if (other.id === driver.id) continue;
    let dGap = other.distance - driver.distance;
    if (dGap < 5 || dGap > 44) continue;
    const latDiff = Math.abs(other.offset - driver.offset);
    if (latDiff < 0.34 && dGap < bestDist && driver.speed > 26) {
      bestDist = dGap;
      foundTarget = other;
    }
  }

  if (foundTarget) {
    driver.draftCharge = Math.min(1, driver.draftCharge + dt * 1.15);
    driver.draftTargetId = foundTarget.id;
  } else {
    driver.draftCharge = Math.max(0, driver.draftCharge - dt * 1.6);
    if (driver.draftCharge <= 0.02) driver.draftTargetId = null;
  }
}

export function resolveTrackCollision(driver, allDrivers, dt, emitParticle, pushEvent) {
  // Barrier / guardrail scrape on left or right wall
  const wallLimit = 1.14;
  if (Math.abs(driver.offset) > wallLimit) {
    const side = driver.offset > 0 ? 1 : -1;
    driver.offset = side * wallLimit;
    const scrapeSeverity = Math.min(1, driver.speed / 65);
    driver.speed *= Math.max(0.92, 1 - dt * (0.95 + scrapeSeverity * 0.9));
    driver.scrapeTimer = 0.52;
    driver.scrapeSide = side;
    if (driver.isPlayer && driver.cornerFeedbackTimer < 0.35 && driver.speed > 18) {
      driver.scrapeCount++;
      driver.cornerFeedback = 'BARRIER SCRAPE · SPARKS FLYING';
      driver.cornerFeedbackKind = 'scrape';
      driver.cornerFeedbackTimer = 1.2;
      if (pushEvent) pushEvent('scrape', driver);
    }
    if (emitParticle && driver.speed > 12) {
      for (let k = 0; k < 4; k++) emitParticle('spark', driver, side);
    }
  }

  // Wheel-to-wheel rubbing between nearby cars
  for (const other of allDrivers) {
    if (other.id === driver.id) continue;
    const dLong = Math.abs(other.distance - driver.distance);
    const dLat = driver.offset - other.offset;
    if (dLong < 4.5 && Math.abs(dLat) < 0.34) {
      const pushDir = dLat >= 0 ? 1 : -1;
      const overlap = 0.34 - Math.abs(dLat);
      driver.offset += pushDir * overlap * 0.55;
      other.offset -= pushDir * overlap * 0.45;
      driver.speed *= 0.992;
      driver.scrapeTimer = Math.max(driver.scrapeTimer, 0.25);
      driver.scrapeSide = -pushDir;
      if (emitParticle && driver.speed > 18) {
        emitParticle('spark', driver, -pushDir);
      }
      if (driver.isPlayer && pushEvent) pushEvent('rub', driver);
    }
  }
}

export function stepCarPhysics(driver, control, track, allDrivers, dt, callbacks = {}) {
  const { emitParticle, recordSkidmark, pushEvent, paceScale = 1.0 } = callbacks;
  const stats = driver.carSpec.stats;
  const gripEnv = track.spec.surfaceGrip;

  driver.throttle = Math.max(0, Math.min(1, control.throttle));
  driver.brake = Math.max(0, Math.min(1, control.brake));
  const rawSteer = Math.max(-1, Math.min(1, control.steer));
  driver.steer += (rawSteer - driver.steer) * Math.min(1, dt * 11.5);

  const sample = sampleTrackAt(track, driver.distance);
  driver.lastSample = sample;

  evaluateBrakeZone(driver, sample, dt, pushEvent);
  computeSlipstream(driver, allDrivers, track.totalLength, dt);

  if (driver.apexBoostTimer > 0) driver.apexBoostTimer = Math.max(0, driver.apexBoostTimer - dt);
  if (driver.launchBoostTimer > 0) driver.launchBoostTimer = Math.max(0, driver.launchBoostTimer - dt);
  if (driver.scrapeTimer > 0) driver.scrapeTimer = Math.max(0, driver.scrapeTimer - dt);
  if (driver.cornerFeedbackTimer > 0) driver.cornerFeedbackTimer = Math.max(0, driver.cornerFeedbackTimer - dt);

  // Compute effective max speed (incorporating apex boost, slipstream draft, off-road drag, and uphill slope)
  const apexMult = driver.apexBoostTimer > 0 ? stats.apexBonus : 1.0;
  const draftBonusMs = driver.draftCharge * 4.7;
  const launchBonusMs = driver.launchBoostTimer > 0 ? 3.8 : 0;
  const offRoadPenalty = Math.abs(driver.offset) > 0.96 ? 0.74 : 1.0;
  const maxSpeedMs =
    stats.topSpeedKmh * KMH_TO_MS * paceScale * (driver.apexBoostTimer > 0 ? 1.06 : 1.0) * offRoadPenalty +
    draftBonusMs +
    launchBonusMs;

  // Longitudinal acceleration & braking
  const accelPower = (14.5 + stats.accel * 1.45) * apexMult * paceScale;
  const speedRatio = driver.speed / Math.max(10, maxSpeedMs);
  const driveForce = driver.throttle * accelPower * Math.max(0.18, 1.12 - speedRatio * 0.88);
  const brakeForce = driver.brake * (24 + stats.brake * 2.5) * (0.76 + 0.24 * gripEnv);
  const aeroDrag = 0.0046 * driver.speed * driver.speed + 1.25;
  const slopeDrag = sample.slope * 22;

  driver.speed += (driveForce - brakeForce - aeroDrag - slopeDrag) * dt;
  if (driver.speed > maxSpeedMs) {
    driver.speed += (maxSpeedMs - driver.speed) * Math.min(1, dt * 4.0);
  }
  if (driver.speed < 0) driver.speed = 0;

  // Lateral grip, early-braking front bite, centrifugal push, and controlled drift slip angle
  const speedFactor = Math.min(1, driver.speed / 24);
  const frontBite = driver.earlyBrakePrepared || driver.brake > 0.2 ? 1.28 : 1.0;
  const steerAuthority = (1.58 + stats.grip * 0.115) * gripEnv * frontBite * speedFactor;
  const centrifugal = (driver.speed * driver.speed * sample.curvature * 0.088) / Math.max(0.62, gripEnv * (0.76 + stats.grip * 0.032));

  // Handbrake or heavy steering at high speed induces controlled drift yaw
  const handbrake = control.handbrake ? 1 : 0;
  const cornerStress = Math.abs(centrifugal) + Math.abs(driver.steer) * speedFactor * (handbrake ? 1.15 : 0.48);
  const gripThreshold = 0.84 * gripEnv * (0.85 + stats.grip * 0.025);
  const targetSlip =
    cornerStress > gripThreshold && driver.speed > 20
      ? Math.max(
          -0.68,
          Math.min(
            0.68,
            (driver.steer * 0.46 - centrifugal * 0.32) * (1.28 - gripEnv * 0.35 + handbrake * 0.45)
          )
        )
      : 0;

  driver.slipAngle += (targetSlip - driver.slipAngle) * Math.min(1, dt * (5.2 + stats.driftControl * 0.35));

  const lateralVel = driver.steer * steerAuthority - centrifugal + driver.slipAngle * 0.32;
  driver.offset += lateralVel * dt;

  // Subtle suspension roll & kerb rumble bounce
  const targetRoll = Math.max(-1, Math.min(1, -driver.steer * 0.72 + centrifugal * 0.55));
  driver.roll += (targetRoll - driver.roll) * Math.min(1, dt * 10);
  const onKerb = Math.abs(driver.offset) > 0.83 && Math.abs(driver.offset) < 1.05;
  driver.bounce = onKerb && driver.speed > 14 ? Math.sin(driver.distance * 2.4) * 1.8 : 0;

  // Drift heat, tire smoke & persistent rubber skidmarks on tarmac
  const absSlip = Math.abs(driver.slipAngle);
  if (absSlip > 0.15 && driver.speed > 22) {
    driver.driftHeat = Math.min(1, driver.driftHeat + dt * 1.9);
    if (recordSkidmark) {
      recordSkidmark(sample.segFloat, driver.offset, absSlip, track.spec.weather === 'rain');
    }
    if (emitParticle) {
      emitParticle(track.spec.weather === 'rain' ? 'spray' : 'smoke', driver, 0);
      if (absSlip > 0.34) {
        emitParticle('driftSpark', driver, driver.slipAngle > 0 ? -1 : 1);
      }
    }
  } else {
    driver.driftHeat = Math.max(0, driver.driftHeat - dt * 2.4);
    if (track.spec.weather === 'rain' && driver.speed > 28 && emitParticle) {
      emitParticle('spray', driver, 0);
    }
  }

  // Advance distance along spline & resolve barrier/car collisions
  driver.distance += driver.speed * dt;
  resolveTrackCollision(driver, allDrivers, dt, emitParticle, pushEvent);

  const rpmInfo = computeGearAndRpm(
    driver.speed * MS_TO_KMH,
    stats.topSpeedKmh,
    driver.throttle,
    false
  );
  driver.gear = rpmInfo.gear;
  driver.rpm = rpmInfo.rpm;
}
