// Competitive 7-car AI pack with distinct chassis silhouettes, corner anticipation, overtaking lanes, and fair pack-closeness pacing.

import { createCarSpecs, getCarRoster } from './cars.js';
import { createDriverState, MS_TO_KMH } from './physics.js';
import { sampleTrackAt } from './tracks.js';

const AI_ROSTER_PROFILES = [
  { name: 'M. Soler', carId: 'vespaio', basePace: 1.032, aggression: 0.76, lineBias: -0.22, livery: { body: '#1e64b4', stripe: '#f2ad2e', number: '90' } },
  { name: 'T. Vance', carId: 'spire', basePace: 1.024, aggression: 0.68, lineBias: 0.22, livery: { body: '#f0e8d4', stripe: '#e55923', number: '11' } },
  { name: 'K. Okafor', carId: 'bullion', basePace: 1.016, aggression: 0.82, lineBias: -0.32, livery: { body: '#1f6a4b', stripe: '#e3b247', number: '88' } },
  { name: 'E. Lindholm', carId: 'kestrel', basePace: 1.008, aggression: 0.62, lineBias: 0.30, livery: { body: '#d98a1c', stripe: '#18202c', number: '07' } },
  { name: 'R. Castell', carId: 'vespaio', basePace: 1.000, aggression: 0.70, lineBias: -0.14, livery: { body: '#6b3fa0', stripe: '#f2cf63', number: '23' } },
  { name: 'H. Sato', carId: 'spire', basePace: 0.992, aggression: 0.64, lineBias: 0.34, livery: { body: '#278791', stripe: '#f6eedc', number: '19' } },
  { name: 'D. Kowalski', carId: 'bullion', basePace: 0.985, aggression: 0.76, lineBias: -0.26, livery: { body: '#9c2d3b', stripe: '#e9dcc6', number: '54' } },
];

export function createAiField(track, playerCarId) {
  const drivers = [];
  const roster = getCarRoster();
  // Ensure player starts P6 on a 2x4 staggered grid (behind 5 rivals and ahead of 2 rivals) for immediate pack racing.
  const totalSlots = 8;
  const playerSlot = 5;
  let aiIdx = 0;

  for (let slot = 0; slot < totalSlots; slot++) {
    // Grid slots sit just behind the Start/Finish line (distance negative wraps cleanly behind segment 0).
    const row = Math.floor(slot / 2);
    const col = slot % 2; // 0 = left, 1 = right
    const startDist = -13.5 - row * 12.0 - col * 4.8;
    const startOffset = col === 0 ? -0.36 : 0.36;

    if (slot === playerSlot) {
      drivers.push(
        createDriverState({
          id: 'player',
          name: 'YOU',
          isPlayer: true,
          carSpec: createCarSpecs(playerCarId),
          startDistance: startDist,
          startOffset,
          gridSlot: slot,
        })
      );
    } else {
      const profile = AI_ROSTER_PROFILES[aiIdx++];
      // If player chose the exact same livery color, shift AI livery subtly so every silhouette & color reads distinctly.
      const baseCar = roster.find((c) => c.id === profile.carId) || roster[0];
      const override = {
        ...profile.livery,
        bodyShade: baseCar.livery.bodyShade,
        bodyHighlight: baseCar.livery.bodyHighlight,
      };
      if (profile.carId === playerCarId && aiIdx === 1) {
        override.body = '#3876b8';
        override.stripe = '#f6eedc';
      }
      drivers.push(
        createDriverState({
          id: `ai-${aiIdx}`,
          name: profile.name,
          isPlayer: false,
          carSpec: createCarSpecs(profile.carId, override),
          startDistance: startDist,
          startOffset,
          gridSlot: slot,
          aiProfile: {
            ...profile,
            laneOffset: startOffset,
            overtakeTimer: 0,
            overtakeSide: 0,
          },
        })
      );
    }
  }

  return drivers;
}

export function computePackPacing(driver, player, trackLength) {
  if (!player || driver.isPlayer) return 1.0;
  const gap = driver.distance - player.distance; // positive = AI is ahead of player
  const base = driver.aiProfile ? driver.aiProfile.basePace : 0.98;

  // Bounded fair pack-closeness: keeps a tight multi-car battle across all 3 laps without ever feeling artificial.
  if (gap > 64) {
    return base * 0.875;
  }
  if (gap > 24) {
    return base * (1 - ((gap - 24) / 40) * 0.115);
  }
  if (gap < -52) {
    return base * 1.125;
  }
  if (gap < -14) {
    return base * (1 + ((-gap - 14) / 38) * 0.115);
  }
  return base;
}

export function updateAiDriver(driver, track, allDrivers, dt) {
  const prof = driver.aiProfile;
  const speedKmh = driver.speed * MS_TO_KMH;

  // Look ahead 40m to 110m to anticipate braking zones and hit racing apexes cleanly.
  const lookNear = sampleTrackAt(track, driver.distance + 28);
  const lookMid = sampleTrackAt(track, driver.distance + 64);
  const lookFar = sampleTrackAt(track, driver.distance + 102);

  let desiredSpeedKmh = driver.carSpec.stats.topSpeedKmh;
  const upcomingCorner = lookMid.segment.cornerZone || lookFar.segment.cornerZone || lookNear.segment.cornerZone;
  if (upcomingCorner) {
    desiredSpeedKmh = Math.min(desiredSpeedKmh, upcomingCorner.targetSpeedKmh + 18);
  }

  // Compute ideal racing line: outside on entry -> hug inside apex kerb -> track out on exit
  let targetOffset = prof.lineBias * 0.6;
  if (lookNear.segment.cornerZone) {
    targetOffset = lookNear.segment.cornerZone.dir * 0.56;
  } else if (lookMid.segment.cornerZone) {
    targetOffset = -lookMid.segment.cornerZone.dir * 0.48;
  }

  // Check for slower car directly ahead and pick an overtaking lane
  if (prof.overtakeTimer > 0) prof.overtakeTimer -= dt;
  for (const other of allDrivers) {
    if (other.id === driver.id) continue;
    const dLong = other.distance - driver.distance;
    const dLat = other.offset - driver.offset;
    if (dLong > 3 && dLong < 24 && Math.abs(dLat) < 0.44) {
      if (prof.overtakeTimer <= 0) {
        prof.overtakeSide = other.offset > 0 ? -0.52 : 0.52;
        prof.overtakeTimer = 1.4;
      }
      targetOffset = prof.overtakeSide;
      if (dLong < 8 && Math.abs(dLat) < 0.30) {
        desiredSpeedKmh = Math.min(desiredSpeedKmh, other.speed * MS_TO_KMH * 0.96);
      }
    }
  }

  // Smooth steering toward target line + curve feed-forward
  const latErr = targetOffset - driver.offset;
  const steer = Math.max(-1, Math.min(1, latErr * 2.35 + lookNear.curvature * 32));

  // Throttle & brake modulation
  let throttle = 1.0;
  let brake = 0.0;
  if (speedKmh > desiredSpeedKmh + 8) {
    throttle = 0.05;
    brake = Math.min(1, (speedKmh - desiredSpeedKmh) / 48);
  } else if (speedKmh > desiredSpeedKmh - 2) {
    throttle = 0.55;
  }

  return {
    steer,
    throttle,
    brake,
    handbrake: false,
  };
}
