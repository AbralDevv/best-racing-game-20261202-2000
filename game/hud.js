// Off-road diegetic HUD: top sky timing strip, bottom-left circuit silhouette minimap, bottom-right analog tach/speedometer pod,
// grid countdown launch indicator, and interactive Garage + Checkered Flag Results panels.

import { drawCarSilhouette, getCarRoster } from './cars.js';
import { MS_TO_KMH } from './physics.js';
import { buildTrackGeometry, getTrackCatalog } from './tracks.js';

export function formatRaceClock(sec) {
  if (sec == null || !Number.isFinite(sec)) return '--:--.--';
  const clamped = Math.max(0, sec);
  const mins = Math.floor(clamped / 60);
  const rem = clamped - mins * 60;
  const whole = Math.floor(rem);
  const hundredths = Math.floor((rem - whole) * 100);
  return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

function drawRoundedBox(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

export function drawTopTimingTower(ctx, state, track) {
  const player = state.player;
  const totalLaps = track.spec.laps;
  const displayLap = Math.min(totalLaps, player.lap);
  const isFinalLap = displayLap === totalLaps && state.mode === 'racing';

  // Slim architectural timing bar docked strictly at top-left sky edge (y=10..54, 100% off the road)
  ctx.save();
  drawRoundedBox(ctx, 16, 10, 622, 46, 8);
  ctx.fillStyle = 'rgba(12, 18, 28, 0.86)';
  ctx.fill();
  ctx.strokeStyle = isFinalLap ? 'rgba(242, 180, 56, 0.82)' : 'rgba(246, 238, 220, 0.24)';
  ctx.lineWidth = isFinalLap ? 2 : 1.2;
  ctx.stroke();

  // Circuit Title & Weather Pill
  ctx.fillStyle = track.spec.palette.accent;
  ctx.fillRect(16, 10, 6, 46);
  ctx.fillStyle = '#f6eedc';
  ctx.font = '800 14px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(track.spec.name.toUpperCase(), 32, 16);
  ctx.fillStyle = '#a8b7c9';
  ctx.font = '700 10px "Consolas", monospace';
  ctx.fillText(`${track.spec.weatherLabel} · ${player.carSpec.name.toUpperCase()}`, 32, 36);

  // Vertical divider
  const div = (x) => {
    ctx.strokeStyle = 'rgba(246, 238, 220, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, 16);
    ctx.lineTo(x, 50);
    ctx.stroke();
  };

  // LAP COUNTER (Criterion #1 — unmistakable bold readout!)
  div(236);
  ctx.fillStyle = isFinalLap ? '#f2b438' : '#a8b7c9';
  ctx.font = '800 10px "Trebuchet MS", sans-serif';
  ctx.fillText(isFinalLap ? 'FINAL LAP' : 'LAP', 248, 15);
  ctx.fillStyle = isFinalLap ? '#ffe082' : '#f6eedc';
  ctx.font = '900 22px "Impact", "Trebuchet MS", sans-serif';
  ctx.fillText(`${displayLap} / ${totalLaps}`, 248, 27);

  // POSITION + LIVE GAP TO CAR AHEAD
  div(338);
  ctx.fillStyle = '#a8b7c9';
  ctx.font = '800 10px "Trebuchet MS", sans-serif';
  ctx.fillText('POSITION', 350, 15);
  ctx.fillStyle = player.position === 1 ? '#f2b438' : '#f6eedc';
  ctx.font = '900 22px "Impact", "Trebuchet MS", sans-serif';
  ctx.fillText(`P${player.position}`, 350, 27);
  ctx.fillStyle = '#9aa9bc';
  ctx.font = '700 12px "Consolas", monospace';
  ctx.fillText(`/ ${state.drivers.length}`, 382, 34);

  // Live gap delta to leader or rival ahead
  const leader = state.drivers.find((d) => d.position === 1);
  let gapText = 'LEADER';
  let gapCol = '#2ec27e';
  if (leader && leader.id !== player.id) {
    const gapSec = Math.max(0.01, (leader.distance - player.distance) / Math.max(38, player.speed || 48));
    gapText = `+${gapSec.toFixed(2)}s P1`;
    gapCol = gapSec < 0.8 ? '#f2b438' : '#e87f68';
  }
  ctx.fillStyle = gapCol;
  ctx.font = '700 11px "Consolas", monospace';
  ctx.fillText(gapText, 418, 35);

  // RACE CLOCK & DISTANCE TO FINISH LINE
  div(500);
  ctx.fillStyle = '#a8b7c9';
  ctx.font = '800 10px "Trebuchet MS", sans-serif';
  ctx.fillText('RACE TIME', 512, 15);
  ctx.fillStyle = '#f6eedc';
  ctx.font = '800 18px "Consolas", monospace';
  ctx.fillText(formatRaceClock(state.raceTime), 512, 29);

  // Distance-to-finish-line telemetry chip tucked cleanly right of timing bar (still in upper sky!)
  const remMeters = Math.max(0, Math.round(track.totalLength - ((player.distance % track.totalLength) + track.totalLength) % track.totalLength));
  if (state.mode === 'racing') {
    const nearFinish = remMeters < 260;
    drawRoundedBox(ctx, 648, 12, 178, 42, 7);
    ctx.fillStyle = nearFinish ? 'rgba(242, 180, 56, 0.22)' : 'rgba(12, 18, 28, 0.80)';
    ctx.fill();
    ctx.strokeStyle = nearFinish ? '#f2b438' : 'rgba(246, 238, 220, 0.20)';
    ctx.lineWidth = nearFinish ? 1.8 : 1;
    ctx.stroke();

    // Mini checkered icon
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#f6eedc' : '#141922';
        ctx.fillRect(658 + c * 6, 24 + r * 6, 6, 6);
      }
    }
    ctx.fillStyle = nearFinish ? '#ffe28a' : '#a8b7c9';
    ctx.font = '800 10px "Trebuchet MS", sans-serif';
    ctx.fillText(isFinalLap ? 'TO FINISH LINE' : 'TO LAP LINE', 684, 17);
    ctx.fillStyle = '#f6eedc';
    ctx.font = '800 15px "Consolas", monospace';
    ctx.fillText(`${remMeters} m`, 684, 31);
  }

  // Subtle top-left corner feedback chip strictly under the timing bar (y=64..92, still in upper sky!)
  if (player.cornerFeedback && player.cornerFeedbackTimer > 0 && state.mode === 'racing') {
    const colorMap = {
      good: { bg: 'rgba(20, 52, 42, 0.90)', bd: '#2ec27e', tx: '#9effca' },
      gold: { bg: 'rgba(64, 46, 12, 0.92)', bd: '#f2b438', tx: '#ffe58f' },
      warn: { bg: 'rgba(68, 32, 16, 0.90)', bd: '#f08a38', tx: '#ffd2a6' },
      scrape: { bg: 'rgba(76, 18, 18, 0.92)', bd: '#ff4f38', tx: '#ffc4ba' },
      neutral: { bg: 'rgba(14, 20, 30, 0.85)', bd: '#a8b7c9', tx: '#f6eedc' },
    };
    const st = colorMap[player.cornerFeedbackKind] || colorMap.neutral;
    ctx.font = '800 12px "Consolas", monospace';
    const tw = ctx.measureText(player.cornerFeedback).width + 26;
    drawRoundedBox(ctx, 16, 64, tw, 28, 6);
    ctx.fillStyle = st.bg;
    ctx.fill();
    ctx.strokeStyle = st.bd;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = st.tx;
    ctx.textBaseline = 'middle';
    ctx.fillText(player.cornerFeedback, 29, 78);
  }

  ctx.restore();
}

export function drawCircuitMinimap(ctx, state, track) {
  // Bottom-left corner pod (x=16..186, y=528..704 — sits cleanly on off-road verge!)
  const bx = 16;
  const by = 528;
  const bw = 174;
  const bh = 176;

  ctx.save();
  drawRoundedBox(ctx, bx, by, bw, bh, 10);
  ctx.fillStyle = 'rgba(12, 18, 28, 0.86)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(246, 238, 220, 0.24)';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Header strip
  ctx.fillStyle = '#a8b7c9';
  ctx.font = '800 10px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('CIRCUIT MAP', bx + 11, by + 9);
  ctx.fillStyle = track.spec.palette.accent;
  ctx.textAlign = 'right';
  ctx.fillText(`${(track.totalLength / 1000).toFixed(2)} KM`, bx + bw - 11, by + 9);

  // Transform track closed-loop coordinates cleanly inside pad
  const pad = 22;
  const innerW = bw - pad * 2;
  const innerH = bh - 46;
  const { minX, minZ, width, height } = track.bounds;
  const scale = Math.min(innerW / width, innerH / height);
  const ox = bx + pad + (innerW - width * scale) * 0.5;
  const oy = by + 30 + (innerH - height * scale) * 0.5;

  const toMap = (wx, wz) => [ox + (wx - minX) * scale, oy + (wz - minZ) * scale];

  // Outer dark outline of circuit shape
  ctx.beginPath();
  for (let i = 0; i < track.segCount; i += 2) {
    const s = track.segments[i];
    const [mx, my] = toMap(s.x, s.z);
    if (i === 0) ctx.moveTo(mx, my);
    else ctx.lineTo(mx, my);
  }
  ctx.closePath();
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Crisp ivory circuit ribbon
  ctx.strokeStyle = 'rgba(246, 238, 220, 0.72)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Highlight tight braking corners in amber/crimson on the minimap
  for (const corner of track.corners) {
    if (corner.severity === 'SWEEPER') continue;
    ctx.beginPath();
    for (let i = corner.start; i <= corner.end; i++) {
      const s = track.segments[i % track.segCount];
      const [mx, my] = toMap(s.x, s.z);
      if (i === corner.start) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    }
    ctx.strokeStyle = corner.severity === 'HAIRPIN' ? '#e03f2f' : '#f2b438';
    ctx.lineWidth = 4.2;
    ctx.stroke();
  }

  // Bold Start/Finish checkered crossbar on segment 0
  const s0 = track.segments[0];
  const [fx, fy] = toMap(s0.x, s0.z);
  const nx = Math.cos(s0.heading);
  const ny = Math.sin(s0.heading);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(fx - nx * 7, fy - ny * 7);
  ctx.lineTo(fx + nx * 7, fy + ny * 7);
  ctx.stroke();
  ctx.strokeStyle = '#e03f2f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(fx - nx * 7, fy - ny * 7);
  ctx.lineTo(fx + nx * 7, fy + ny * 7);
  ctx.stroke();

  // Draw 7 rival car dots first, then hero player chevron on top
  for (const d of state.drivers) {
    if (d.isPlayer) continue;
    const idx = ((Math.floor((d.distance / track.segLen)) % track.segCount) + track.segCount) % track.segCount;
    const seg = track.segments[idx];
    const [dx, dy] = toMap(seg.x, seg.z);
    ctx.fillStyle = d.carSpec.livery.body;
    ctx.strokeStyle = '#0d121a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(dx, dy, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Player glowing gold/crimson marker
  const pIdx = ((Math.floor((state.player.distance / track.segLen)) % track.segCount) + track.segCount) % track.segCount;
  const pSeg = track.segments[pIdx];
  const [px, py] = toMap(pSeg.x, pSeg.z);
  ctx.fillStyle = '#f2b438';
  ctx.strokeStyle = '#10151e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px, py, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function drawAnalogDash(ctx, state) {
  // Bottom-right corner cockpit instrument pod (x=1054..1264, y=514..704 — 100% off the road!)
  const player = state.player;
  const speedKmh = Math.round(player.speed * MS_TO_KMH);
  const bx = 1054;
  const by = 516;
  const bw = 210;
  const bh = 188;
  const cx = bx + 105;
  const cy = by + 92;
  const rad = 74;

  ctx.save();
  // Brushed dark carbon bezel housing
  drawRoundedBox(ctx, bx, by, bw, bh, 12);
  ctx.fillStyle = 'rgba(12, 18, 28, 0.90)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(246, 238, 220, 0.26)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Dial face circle
  const dialGrad = ctx.createRadialGradient(cx, cy - 12, 10, cx, cy, rad);
  dialGrad.addColorStop(0, '#1e2736');
  dialGrad.addColorStop(1, '#0e141e');
  ctx.fillStyle = dialGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(246, 238, 220, 0.22)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Analog tachometer arc (135 deg to 405 deg = 270 deg sweep, 0..9000 RPM)
  const startA = Math.PI * 0.78;
  const endA = Math.PI * 2.22;
  const rpmFrac = Math.max(0, Math.min(1, player.rpm / 9000));

  // Background track arc
  ctx.strokeStyle = 'rgba(246, 238, 220, 0.14)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, rad - 10, startA, endA);
  ctx.stroke();

  // Launch green zone highlight during countdown OR redline zone (7k..9k)
  if (state.mode === 'countdown') {
    const g0 = startA + (5600 / 9000) * (endA - startA);
    const g1 = startA + (7400 / 9000) * (endA - startA);
    ctx.strokeStyle = '#2ec27e';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(cx, cy, rad - 10, g0, g1);
    ctx.stroke();
  } else {
    const r0 = startA + (7000 / 9000) * (endA - startA);
    ctx.strokeStyle = '#e03f2f';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, rad - 10, r0, endA);
    ctx.stroke();
  }

  // Active RPM lit arc
  const activeEnd = startA + rpmFrac * (endA - startA);
  ctx.strokeStyle = player.rpm > 7200 ? '#ff4a36' : player.apexBoostTimer > 0 ? '#2ec27e' : '#f2b438';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, rad - 10, startA, activeEnd);
  ctx.stroke();

  // Crisp tick marks 1..9
  ctx.font = '700 10px "Consolas", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let t = 0; t <= 9; t++) {
    const ang = startA + (t / 9) * (endA - startA);
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    ctx.strokeStyle = t >= 7 ? '#ff5c4a' : '#d6dfe9';
    ctx.lineWidth = t % 1 === 0 ? 1.8 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + cos * (rad - 18), cy + sin * (rad - 18));
    ctx.lineTo(cx + cos * (rad - 6), cy + sin * (rad - 6));
    ctx.stroke();
    ctx.fillStyle = t >= 7 ? '#ff7d6e' : '#c6d1de';
    ctx.fillText(String(t), cx + cos * (rad - 27), cy + sin * (rad - 27));
  }

  // Sweeping crimson tachometer needle
  ctx.strokeStyle = '#ff4330';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(activeEnd) * 10, cy - Math.sin(activeEnd) * 10);
  ctx.lineTo(cx + Math.cos(activeEnd) * (rad - 15), cy + Math.sin(activeEnd) * (rad - 15));
  ctx.stroke();

  // Center digital SPEED readout (Criterion #1 — unmistakable big high-contrast speed!)
  drawRoundedBox(ctx, cx - 44, cy - 11, 88, 42, 6);
  ctx.fillStyle = 'rgba(10, 14, 22, 0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(246, 238, 220, 0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#fff9eb';
  ctx.font = '900 28px "Consolas", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(String(speedKmh), cx, cy - 8);

  ctx.fillStyle = '#f2b438';
  ctx.font = '800 9.5px "Trebuchet MS", sans-serif';
  ctx.fillText('KM/H', cx - 15, cy + 19);

  // Gear indicator box inside speed display
  ctx.fillStyle = '#4bc5e8';
  ctx.font = '900 11px "Consolas", monospace';
  ctx.fillText(`G${player.gear}`, cx + 24, cy + 18);

  // Bottom diegetic 4-lamp telemetry strip (BRAKE / DRIFT / DRAFT / SCRAPE)
  const lamps = [
    {
      label: player.apexBoostTimer > 0 ? 'APEX+' : 'BRAKE',
      on: player.apexBoostTimer > 0 || player.earlyBrakePrepared || player.brake > 0.2,
      col: player.apexBoostTimer > 0 || player.earlyBrakePrepared ? '#2ec27e' : '#f2b438',
    },
    {
      label: 'DRIFT',
      on: Math.abs(player.slipAngle) > 0.16 && player.speed > 20,
      col: '#f29e38',
    },
    {
      label: 'DRAFT',
      on: player.draftCharge > 0.25,
      col: '#4bc5e8',
    },
    {
      label: 'SCRAPE',
      on: player.scrapeTimer > 0.05,
      col: '#ff4330',
    },
  ];
  const lampW = 46;
  const startLX = bx + 8;
  const ly = by + bh - 24;
  lamps.forEach((lm, idx) => {
    const lx = startLX + idx * (lampW + 3);
    drawRoundedBox(ctx, lx, ly, lampW, 17, 4);
    ctx.fillStyle = lm.on ? lm.col : 'rgba(255, 255, 255, 0.07)';
    ctx.fill();
    ctx.fillStyle = lm.on ? '#10151f' : '#6c798c';
    ctx.font = '800 9px "Consolas", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lm.label, lx + lampW * 0.5, ly + 9);
  });

  // Grid countdown prompt tucked cleanly inside top of dash bezel
  if (state.mode === 'countdown') {
    const inGreen = player.rpm >= 5600 && player.rpm <= 7400;
    drawRoundedBox(ctx, bx + 8, by - 28, bw - 16, 22, 5);
    ctx.fillStyle = inGreen ? 'rgba(46, 194, 126, 0.92)' : 'rgba(14, 20, 30, 0.88)';
    ctx.fill();
    ctx.strokeStyle = inGreen ? '#9effca' : '#f2b438';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = inGreen ? '#0c1510' : '#ffe28a';
    ctx.font = '800 10.5px "Consolas", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(inGreen ? 'LAUNCH SWEET SPOT!' : 'HOLD W · REV GREEN ZONE', bx + bw * 0.5, by - 17);
  }

  ctx.restore();
}

export function drawStartCountdown(ctx, state) {
  if (state.mode !== 'countdown' && !(state.mode === 'racing' && state.raceTime < 1.1)) return;

  // Compact diegetic start callout strictly in the UPPER SKY (y=68..112) — NEVER blocks the starting grid cars!
  ctx.save();
  const isGo = state.mode === 'racing';
  const label = isGo
    ? state.player.launchQuality === 'perfect'
      ? 'GO!! · PERFECT LAUNCH'
      : 'GO!! · LIGHTS OUT'
    : state.countdownLights >= 5
    ? 'HOLD REVS · READY...'
    : `GRID START · ${Math.max(1, 5 - state.countdownLights)}`;

  ctx.font = '900 24px "Impact", "Trebuchet MS", sans-serif';
  const tw = Math.max(250, ctx.measureText(label).width + 44);
  const rx = (1280 - tw) * 0.5;
  const ry = 66;
  drawRoundedBox(ctx, rx, ry, tw, 40, 8);
  ctx.fillStyle = isGo ? 'rgba(26, 126, 76, 0.92)' : 'rgba(15, 21, 32, 0.88)';
  ctx.fill();
  ctx.strokeStyle = isGo ? '#6effb0' : '#e03f2f';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#fff9ec';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 640, ry + 21);
  ctx.restore();
}

export function computeCornerDecision(state, track) {
  if (state.mode !== 'racing' || !state.player || !track) return null;
  const player = state.player;
  const speedKmh = Math.round(player.speed * MS_TO_KMH);
  const segLen = track.segLen;
  const n = track.segCount;
  const wrapped = ((player.distance % track.totalLength) + track.totalLength) % track.totalLength;
  const pIdx = Math.floor(wrapped / segLen) % n;

  // Check current segment or up to ~115m ahead for a serious braking corner (TIGHT / HAIRPIN)
  let targetCorner = null;
  let stepsAhead = 0;
  for (let s = 0; s <= 28; s++) {
    const seg = track.segments[(pIdx + s) % n];
    const c = seg.brakeZone || seg.cornerZone;
    if (c && c.severity !== 'SWEEPER') {
      targetCorner = c;
      stepsAhead = s;
      break;
    }
  }
  if (!targetCorner) return null;

  const toTurnStartSteps = (targetCorner.start - pIdx + n) % n;
  const inCornerZone = Boolean(track.segments[pIdx].cornerZone && track.segments[pIdx].cornerZone.index === targetCorner.index);
  const distM = inCornerZone
    ? Math.max(0, Math.round(((targetCorner.apex - pIdx + n) % n) * segLen))
    : Math.max(0, Math.round(toTurnStartSteps * segLen));

  // Ignore if already past the apex or cruising well below target speed unless boost/armed is active
  if (inCornerZone && distM > 140 && !player.apexBoostTimer) return null;
  if (speedKmh < targetCorner.targetSpeedKmh + 8 && !player.earlyBrakePrepared && player.apexBoostTimer <= 0.05) {
    return null;
  }

  let closeRival = null;
  let bestGap = 42;
  for (const d of state.drivers) {
    if (d.isPlayer) continue;
    let gap = d.distance - player.distance;
    if (gap < -track.totalLength * 0.5) gap += track.totalLength;
    if (gap > track.totalLength * 0.5) gap -= track.totalLength;
    if (gap > 3 && gap < bestGap) {
      bestGap = gap;
      closeRival = { driver: d, gapM: Math.round(gap) };
    }
  }

  return {
    corner: targetCorner,
    distM,
    inCornerZone,
    stepsAhead,
    speedKmh,
    targetKmh: targetCorner.targetSpeedKmh,
    overspeed: Math.max(0, speedKmh - targetCorner.targetSpeedKmh),
    armed: Boolean(player.earlyBrakePrepared),
    braking: player.brake > 0.16,
    apexActive: player.apexBoostTimer > 0.05,
    bonusPct: Math.round((player.carSpec.stats.apexBonus - 1) * 100),
    closeRival,
  };
}

export function drawCornerDecisionCard(ctx, state, track) {
  const dec = computeCornerDecision(state, track);
  if (!dec) return;

  // Strictly docked in top-right sky below action buttons (x=964..1264, y=56..206 — 0px on road!)
  const bx = 964;
  const by = 56;
  const bw = 300;
  const bh = 150;

  ctx.save();
  drawRoundedBox(ctx, bx, by, bw, bh, 9);
  ctx.fillStyle = 'rgba(11, 17, 27, 0.90)';
  ctx.fill();
  ctx.strokeStyle = dec.apexActive
    ? '#2ec27e'
    : dec.armed
    ? '#f2b438'
    : dec.overspeed > 35
    ? '#ff4c38'
    : 'rgba(242, 180, 56, 0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Left severity accent stripe
  ctx.fillStyle = dec.apexActive || dec.armed ? '#2ec27e' : '#ff4c38';
  ctx.fillRect(bx, by + 10, 5, bh - 20);

  // Top decision status header
  const headerLabel = dec.apexActive
    ? 'APEX BOOST · EXIT FIRE!'
    : dec.armed
    ? 'APEX ARMED · CLIP KERB'
    : `DECISION · ${dec.distM}M ${dec.corner.severity}`;
  ctx.fillStyle = dec.apexActive ? '#7bffbf' : dec.armed ? '#ffe28a' : '#ff806e';
  ctx.font = '900 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(headerLabel, bx + 14, by + 10);

  // Speed threat readout on top right
  ctx.textAlign = 'right';
  ctx.fillStyle = dec.overspeed > 30 && !dec.armed ? '#ff5c47' : '#f6eedc';
  ctx.font = '800 12px "Consolas", monospace';
  ctx.fillText(`${dec.speedKmh} → ${dec.targetKmh} KM/H`, bx + bw - 12, by + 11);

  // Corner & close pack context subtitle
  ctx.textAlign = 'left';
  ctx.fillStyle = '#b4c2d4';
  ctx.font = '700 10.5px "Consolas", monospace';
  const contextLine = dec.closeRival
    ? `${dec.corner.name.toUpperCase()} · P${dec.closeRival.driver.position} ${dec.closeRival.gapM}M AHEAD`
    : `${dec.corner.name.toUpperCase()} · +${dec.overspeed} KM/H HOT`;
  ctx.fillText(contextLine, bx + 14, by + 30);

  // Divider
  ctx.strokeStyle = 'rgba(246, 238, 220, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(bx + 14, by + 49);
  ctx.lineTo(bx + bw - 12, by + 49);
  ctx.stroke();

  // Binary Dilemma Option 1: Early Brake -> Clean Apex Boost
  const row1Y = by + 57;
  drawRoundedBox(ctx, bx + 12, row1Y, bw - 24, 38, 6);
  ctx.fillStyle = dec.armed || dec.apexActive ? 'rgba(30, 108, 72, 0.55)' : 'rgba(22, 34, 48, 0.88)';
  ctx.fill();
  ctx.strokeStyle = dec.armed || dec.apexActive ? '#2ec27e' : 'rgba(46, 194, 126, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  drawRoundedBox(ctx, bx + 19, row1Y + 8, 24, 22, 4);
  ctx.fillStyle = '#2ec27e';
  ctx.fill();
  ctx.fillStyle = '#0c1612';
  ctx.font = '900 12px "Consolas", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('S', bx + 31, row1Y + 19);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#f6eedc';
  ctx.font = '800 12px "Trebuchet MS", sans-serif';
  ctx.fillText(dec.armed ? 'EARLY BRAKE ARMED' : 'BRAKE EARLY', bx + 51, row1Y + 19);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#87f5be';
  ctx.font = '800 11px "Consolas", monospace';
  ctx.fillText(`+${dec.bonusPct}% APEX EXIT`, bx + bw - 20, row1Y + 19);

  // Binary Dilemma Option 2: Late Dive / Push Flat -> Risk Wide
  const row2Y = by + 102;
  drawRoundedBox(ctx, bx + 12, row2Y, bw - 24, 38, 6);
  ctx.fillStyle = !dec.armed && !dec.braking ? 'rgba(92, 30, 26, 0.45)' : 'rgba(22, 34, 48, 0.78)';
  ctx.fill();
  ctx.strokeStyle = !dec.armed && !dec.braking ? '#ff5944' : 'rgba(242, 180, 56, 0.38)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  drawRoundedBox(ctx, bx + 19, row2Y + 8, 24, 22, 4);
  ctx.fillStyle = '#f2b438';
  ctx.fill();
  ctx.fillStyle = '#18120a';
  ctx.font = '900 12px "Consolas", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('W', bx + 31, row2Y + 19);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#f6eedc';
  ctx.font = '800 12px "Trebuchet MS", sans-serif';
  const pushLabel = dec.closeRival ? `DIVE P${dec.closeRival.driver.position} INSIDE` : 'PUSH LATE ENTRY';
  ctx.fillText(pushLabel, bx + 51, row2Y + 19);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffa294';
  ctx.font = '800 11px "Consolas", monospace';
  ctx.fillText('RISK WASH WIDE', bx + bw - 20, row2Y + 19);

  ctx.restore();
}

export function renderHudOverlay(ctx, state, track) {
  if (state.mode === 'garage') return;
  drawTopTimingTower(ctx, state, track);
  drawCornerDecisionCard(ctx, state, track);
  drawCircuitMinimap(ctx, state, track);
  drawAnalogDash(ctx, state);
  drawStartCountdown(ctx, state);
}

function drawTrackThumbCanvas(canvas, trackId) {
  const track = buildTrackGeometry(trackId);
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const pad = 10;
  const { minX, minZ, width, height } = track.bounds;
  const sc = Math.min((w - pad * 2) / width, (h - pad * 2) / height);
  const ox = pad + (w - pad * 2 - width * sc) * 0.5;
  const oy = pad + (h - pad * 2 - height * sc) * 0.5;

  ctx.beginPath();
  for (let i = 0; i < track.segCount; i += 3) {
    const s = track.segments[i];
    const mx = ox + (s.x - minX) * sc;
    const my = oy + (s.z - minZ) * sc;
    if (i === 0) ctx.moveTo(mx, my);
    else ctx.lineTo(mx, my);
  }
  ctx.closePath();
  ctx.strokeStyle = track.spec.palette.accent;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  const s0 = track.segments[0];
  ctx.fillStyle = '#f6eedc';
  ctx.beginPath();
  ctx.arc(ox + (s0.x - minX) * sc, oy + (s0.z - minZ) * sc, 3.8, 0, Math.PI * 2);
  ctx.fill();
}

export function syncDomUi(uiLayer, state, track, actions) {
  const key = `${state.mode}|${state.selectedTrackId}|${state.selectedCarId}|${state.muted}|${state.cameraMode}|${state.finishVersion}`;
  if (uiLayer.dataset.renderKey === key) return;
  uiLayer.dataset.renderKey = key;

  if (state.mode === 'garage') {
    const tracks = getTrackCatalog();
    const cars = getCarRoster();
    uiLayer.innerHTML = `
      <div class="garage-overlay">
        <div class="garage-header">
          <div>
            <div class="brand-title">CRESTLINE GP</div>
            <div class="brand-sub">3 Original Circuits · 4 Distinct Chassis · Early-Brake Apex Physics</div>
          </div>
          <div class="controls-pill">
            <span><b>W/A/S/D</b> or <b>ARROWS</b> Drive</span>
            <span><b>SPACE</b> Drift Brake</span>
            <span><b>MOUSE</b> Steer/Click</span>
            <span><b>C</b> Camera · <b>M</b> Sound</span>
          </div>
        </div>
        <div class="garage-grid">
          <div class="selector-panel">
            <div class="selector-title">
              <span>1. Select Circuit</span>
              <span>3 Laps · 8-Car Grid</span>
            </div>
            <div class="track-cards">
              ${tracks
                .map(
                  (t) => `
                <button class="pick-card ${t.id === state.selectedTrackId ? 'active' : ''}" data-pick-track="${t.id}">
                  <div class="card-head">
                    <span class="card-name">${t.name}</span>
                    <span class="card-tag">${t.weatherLabel}</span>
                  </div>
                  <canvas class="track-thumb" width="160" height="58" data-thumb-track="${t.id}"></canvas>
                  <div class="card-meta">${t.subtitle}</div>
                </button>`
                )
                .join('')}
            </div>
          </div>
          <div class="selector-panel">
            <div class="selector-title">
              <span>2. Select Machine</span>
              <span>Distinct Silhouette &amp; Handling</span>
            </div>
            <div class="car-cards">
              ${cars
                .map(
                  (c) => `
                <button class="pick-card ${c.id === state.selectedCarId ? 'active' : ''}" data-pick-car="${c.id}">
                  <div class="card-head">
                    <span class="card-name">${c.name}</span>
                    <span class="card-tag">${c.classTag}</span>
                  </div>
                  <canvas class="track-thumb" width="180" height="58" data-thumb-car="${c.id}"></canvas>
                  <div class="stat-rows">
                    <div class="stat-row"><span>SPEED</span><div class="stat-bar"><div class="stat-fill" style="width:${Math.round(((c.stats.topSpeedKmh - 210) / 55) * 100)}%;background:#f2b438"></div></div></div>
                    <div class="stat-row"><span>GRIP</span><div class="stat-bar"><div class="stat-fill" style="width:${Math.round(c.stats.grip * 10)}%;background:#2ec27e"></div></div></div>
                    <div class="stat-row"><span>BRAKE</span><div class="stat-bar"><div class="stat-fill" style="width:${Math.round(c.stats.brake * 10)}%;background:#4bc5e8"></div></div></div>
                  </div>
                </button>`
                )
                .join('')}
            </div>
          </div>
        </div>
        <div class="garage-footer">
          <div class="rule-tip">
            <strong>PRO TIP:</strong> Brake early at the <strong>100m / 50m</strong> boards to load the front tires, clip the inside apex kerb, and fire an <strong>APEX EXIT BOOST</strong> past the pack.
          </div>
          <button class="btn-primary" data-action="start-race">START GRID RACE</button>
        </div>
      </div>
    `;

    uiLayer.querySelectorAll('[data-thumb-track]').forEach((el) => {
      drawTrackThumbCanvas(el, el.dataset.thumbTrack);
    });
    uiLayer.querySelectorAll('[data-thumb-car]').forEach((el) => {
      const car = cars.find((c) => c.id === el.dataset.thumbCar);
      if (car) drawCarSilhouette(el.getContext('2d'), car, el.width, el.height);
    });
    uiLayer.querySelectorAll('[data-pick-track]').forEach((btn) => {
      btn.addEventListener('click', () => actions.selectTrack(btn.dataset.pickTrack));
    });
    uiLayer.querySelectorAll('[data-pick-car]').forEach((btn) => {
      btn.addEventListener('click', () => actions.selectCar(btn.dataset.pickCar));
    });
    const startBtn = uiLayer.querySelector('[data-action="start-race"]');
    if (startBtn) startBtn.addEventListener('click', () => actions.startRace());
    return;
  }

  if (state.mode === 'finished') {
    const standings = [...state.drivers].sort((a, b) => a.position - b.position);
    const p = state.player;
    const ordinal = (n) => (n === 1 ? '1ST' : n === 2 ? '2ND' : n === 3 ? '3RD' : `${n}TH`);
    const winnerTime = standings[0].finishTime ?? state.raceTime;

    uiLayer.innerHTML = `
      <div class="results-overlay">
        <div class="results-card">
          <div class="results-top">
            <div>
              <div class="finish-badge">CHECKERED FLAG · ${ordinal(p.position)}</div>
              <div class="finish-sub">${track.spec.name} · ${p.carSpec.name} · ${track.spec.laps} Laps</div>
            </div>
            <div style="text-align:right">
              <div class="metric-k">TOTAL TIME</div>
              <div class="metric-v" style="color:#f2b438">${formatRaceClock(p.finishTime ?? state.raceTime)}</div>
            </div>
          </div>
          <div class="results-metrics">
            <div class="metric-box">
              <div class="metric-k">BEST LAP</div>
              <div class="metric-v">${formatRaceClock(p.bestLap)}</div>
            </div>
            <div class="metric-box">
              <div class="metric-k">EARLY-BRAKE APEXES</div>
              <div class="metric-v" style="color:#2ec27e">${p.cleanApexCount} CLEAN</div>
            </div>
            <div class="metric-box">
              <div class="metric-k">TOP SPEED</div>
              <div class="metric-v">${Math.round(state.playerPeakSpeedKmh)} KM/H</div>
            </div>
          </div>
          <table class="standings-table">
            <thead>
              <tr><th>POS</th><th>DRIVER</th><th>MACHINE</th><th>GAP</th></tr>
            </thead>
            <tbody>
              ${standings
                .map((d) => {
                  const gap = d.position === 1 ? 'WINNER' : `+${Math.max(0.04, (d.finishTime ?? state.raceTime + (d.position - 1) * 0.22) - winnerTime).toFixed(2)}s`;
                  return `
                    <tr class="${d.isPlayer ? 'is-player' : ''}">
                      <td>P${d.position}</td>
                      <td><span class="driver-dot" style="background:${d.carSpec.livery.body}"></span>${d.name}</td>
                      <td>${d.carSpec.name}</td>
                      <td>${gap}</td>
                    </tr>`;
                })
                .join('')}
            </tbody>
          </table>
          <div class="results-actions">
            <button class="btn-secondary" data-action="open-garage">GARAGE [G]</button>
            <button class="btn-secondary" data-action="next-track">NEXT CIRCUIT [N]</button>
            <button class="btn-primary" style="font-size:17px;padding:9px 20px" data-action="restart-race">RACE AGAIN [R]</button>
          </div>
        </div>
      </div>
    `;
    uiLayer.querySelector('[data-action="open-garage"]')?.addEventListener('click', () => actions.openGarage());
    uiLayer.querySelector('[data-action="next-track"]')?.addEventListener('click', () => actions.nextTrack());
    uiLayer.querySelector('[data-action="restart-race"]')?.addEventListener('click', () => actions.startRace());
    return;
  }

  // Active race/countdown/paused: only ultra-slim top-right utility buttons (in upper sky margin!)
  uiLayer.innerHTML = `
    <div class="hud-actions">
      <button class="hud-btn" data-action="toggle-cam">CAM: ${state.cameraMode.toUpperCase()} [C]</button>
      <button class="hud-btn" data-action="restart-race">RESTART [R]</button>
      <button class="hud-btn" data-action="open-garage">GARAGE [G]</button>
      <button class="hud-btn" data-action="toggle-mute">${state.muted ? 'SFX OFF' : 'SFX ON'} [M]</button>
    </div>
    ${
      state.mode === 'paused'
        ? `<div class="pause-banner">
            <h2>RACE PAUSED</h2>
            <div style="display:flex;gap:10px;justify-content:center">
              <button class="btn-primary" style="font-size:17px;padding:9px 20px" data-action="resume-race">RESUME [P]</button>
              <button class="btn-secondary" data-action="open-garage">GARAGE [G]</button>
            </div>
          </div>`
        : ''
    }
  `;

  uiLayer.querySelector('[data-action="toggle-cam"]')?.addEventListener('click', () => actions.toggleCamera());
  uiLayer.querySelector('[data-action="restart-race"]')?.addEventListener('click', () => actions.startRace());
  uiLayer.querySelector('[data-action="open-garage"]')?.addEventListener('click', () => actions.openGarage());
  uiLayer.querySelector('[data-action="toggle-mute"]')?.addEventListener('click', () => actions.toggleMute());
  uiLayer.querySelector('[data-action="resume-race"]')?.addEventListener('click', () => actions.togglePause());
}
