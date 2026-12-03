// Pseudo-3D chase-cam world renderer: parallax biomes, spline road ribbon, elevation hill clipping,
// painted start grid & checkered finish gantry, braking markers, persistent skidmarks, drift smoke, and scrape sparks.

import { drawCarRearView } from './cars.js';
import { MS_TO_KMH } from './physics.js';
import { sampleTrackAt } from './tracks.js';

const DRAW_DISTANCE = 116;

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, Math.abs(w) * 0.5, Math.abs(h) * 0.5);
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

function drawQuad(ctx, x1, y1, w1, x2, y2, w2, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1 - w1, y1 + 1.1);
  ctx.lineTo(x1 + w1, y1 + 1.1);
  ctx.lineTo(x2 + w2, y2);
  ctx.lineTo(x2 - w2, y2);
  ctx.closePath();
  ctx.fill();
}

function drawStrip(ctx, x1L, x1R, y1, x2L, x2R, y2, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1L, y1 + 1.1);
  ctx.lineTo(x1R, y1 + 1.1);
  ctx.lineTo(x2R, y2);
  ctx.lineTo(x2L, y2);
  ctx.closePath();
  ctx.fill();
}

function drawPolygon(ctx, pts, fill, stroke = null, lineWidth = 1) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const rainDrops = [];
  for (let i = 0; i < 110; i++) {
    rainDrops.push({
      x: (i * 97.3) % 1280,
      y: (i * 61.7) % 720,
      len: 14 + (i % 5) * 5,
      speed: 620 + (i % 7) * 75,
    });
  }
  return {
    ctx,
    width: canvas.width,
    height: canvas.height,
    rainDrops,
    skyHeadingOffset: 0,
  };
}

export function renderBiomeSky(renderer, track, horizonY, heading, timeSec) {
  const { ctx, width: W } = renderer;
  const pal = track.spec.palette;
  const weather = track.spec.weather;

  // Sky gradient dome
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY + 18);
  skyGrad.addColorStop(0, pal.skyTop);
  skyGrad.addColorStop(0.56, pal.skyMid);
  skyGrad.addColorStop(1, pal.skyHorizon);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, horizonY + 24);

  // Parallax angle shift linked directly to real track heading
  const parallax = (((heading * 340) % W) + W) % W;

  // Sun / Moon & Atmospheric Glow
  const sunX = ((W * 0.72 - parallax * 0.45) % W + W) % W;
  const sunY = weather === 'rain' ? horizonY - 122 : horizonY - 82;
  const glowR = weather === 'rain' ? 92 : 148;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, glowR);
  sunGlow.addColorStop(0, pal.sunCore);
  sunGlow.addColorStop(0.32, pal.sunGlow);
  sunGlow.addColorStop(1, 'rgba(255, 190, 110, 0)');
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, glowR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = pal.sunCore;
  ctx.beginPath();
  ctx.arc(sunX, sunY, weather === 'rain' ? 22 : 34, 0, Math.PI * 2);
  ctx.fill();

  // Layered cloud bands
  ctx.fillStyle = weather === 'rain' ? 'rgba(30, 50, 74, 0.55)' : 'rgba(255, 232, 196, 0.24)';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 255 - parallax * 0.28) % (W + 260) + (W + 260)) % (W + 260) - 130;
    const cy = 62 + (i % 3) * 42;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 98 + (i % 2) * 38, 16 + (i % 3) * 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Far mountain / coastal headland / harbour crane skyline silhouette
  const drawRidge = (shiftFactor, color, baseH, amp, freq, step) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 12);
    for (let x = 0; x <= W + step; x += step) {
      const worldX = x + parallax * shiftFactor;
      let h = baseH;
      if (weather === 'canyon') {
        // Flat-topped terraced desert mesas
        const wave = Math.sin(worldX * freq) + 0.55 * Math.sin(worldX * freq * 2.1 + 1.4);
        const mesa = Math.max(-0.4, Math.min(0.85, Math.round(wave * 2.2) / 2.2));
        h += mesa * amp;
      } else if (weather === 'rain') {
        // Industrial docks & distant city skyline
        const block = Math.floor(worldX / 44);
        const bHash = Math.abs(Math.sin(block * 12.9898) * 43758.5453) % 1;
        h += (bHash > 0.35 ? bHash * amp : amp * 0.12);
      } else {
        // Rolling Mediterranean sea headlands
        h += (Math.sin(worldX * freq) * 0.65 + Math.cos(worldX * freq * 2.3 + 0.8) * 0.35) * amp;
      }
      ctx.lineTo(x, horizonY - Math.max(8, h));
    }
    ctx.lineTo(W, horizonY + 14);
    ctx.closePath();
    ctx.fill();
  };

  drawRidge(0.55, pal.mountainFar, 42, 46, 0.0068, 22);
  drawRidge(0.95, pal.mountainNear, 22, 30, 0.0105, 18);

  // Coastal sea shimmer or twilight harbour water band along horizon
  if (weather === 'dusk' || weather === 'rain') {
    const seaH = 26;
    const seaGrad = ctx.createLinearGradient(0, horizonY - 12, 0, horizonY + seaH);
    seaGrad.addColorStop(0, pal.seaDeep);
    seaGrad.addColorStop(1, pal.seaNear);
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, horizonY - 8, W, seaH);

    // Shimmering sunlight / harbour lamp reflections on water
    ctx.fillStyle = weather === 'dusk' ? 'rgba(255, 220, 140, 0.42)' : 'rgba(242, 180, 56, 0.34)';
    for (let i = 0; i < 14; i++) {
      const rx = weather === 'dusk'
        ? sunX + Math.sin(timeSec * 1.8 + i) * (16 + i * 3.5) - (18 + i * 2) * 0.5
        : ((i * 112 - parallax * 0.9) % W + W) % W;
      const rw = weather === 'dusk' ? 24 + i * 3 : 8 + (i % 3) * 4;
      const ry = horizonY - 4 + (i % 7) * 2.5;
      ctx.fillRect(rx, ry, rw, 2);
    }
  }

  // Distant harbour cranes / twinkling lights on Glasswater night circuit
  if (weather === 'rain') {
    ctx.strokeStyle = 'rgba(242, 173, 46, 0.42)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const cx = ((i * 290 + 110 - parallax * 0.85) % (W + 160) + (W + 160)) % (W + 160) - 80;
      ctx.beginPath();
      ctx.moveTo(cx, horizonY - 8);
      ctx.lineTo(cx, horizonY - 72);
      ctx.lineTo(cx + 52, horizonY - 58);
      ctx.moveTo(cx - 12, horizonY - 8);
      ctx.lineTo(cx, horizonY - 72);
      ctx.stroke();
      ctx.fillStyle = '#ffbe44';
      ctx.beginPath();
      ctx.arc(cx, horizonY - 72, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function renderStartGantry(ctx, proj, state, track) {
  const { sx, sy, rw, scale } = proj;
  if (scale < 2.2) return;
  const pillarW = Math.max(4, rw * 0.11);
  const deckH = Math.max(12, scale * 6.4);
  const beamH = Math.max(8, scale * 2.0);
  const leftX = sx - rw * 1.24;
  const rightX = sx + rw * 1.24;
  const topY = sy - deckH;

  ctx.save();
  // Left & Right steel/timber gantry towers
  ctx.fillStyle = '#202836';
  ctx.strokeStyle = '#0e131b';
  ctx.lineWidth = Math.max(1, scale * 0.14);
  ctx.fillRect(leftX - pillarW, topY, pillarW, deckH);
  ctx.strokeRect(leftX - pillarW, topY, pillarW, deckH);
  ctx.fillRect(rightX, topY, pillarW, deckH);
  ctx.strokeRect(rightX, topY, pillarW, deckH);

  // Diagonal truss cross-bracing
  ctx.strokeStyle = '#d9cfc0';
  ctx.lineWidth = Math.max(1, scale * 0.12);
  ctx.beginPath();
  ctx.moveTo(leftX - pillarW, sy);
  ctx.lineTo(leftX, topY + beamH);
  ctx.moveTo(rightX, sy);
  ctx.lineTo(rightX + pillarW, topY + beamH);
  ctx.stroke();

  // Main overhead span bridge
  const spanW = rightX - leftX + pillarW * 2;
  ctx.fillStyle = '#18202c';
  ctx.fillRect(leftX - pillarW, topY, spanW, beamH);
  ctx.strokeStyle = '#f2b438';
  ctx.lineWidth = Math.max(1, scale * 0.15);
  ctx.strokeRect(leftX - pillarW, topY, spanW, beamH);

  // Iconic Checkered Valance along top & bottom edge of gantry span
  const sq = Math.max(4, beamH * 0.24);
  const cols = Math.floor(spanW / sq);
  for (let c = 0; c < cols; c++) {
    ctx.fillStyle = c % 2 === 0 ? '#f6eedc' : '#141922';
    ctx.fillRect(leftX - pillarW + c * sq, topY, sq + 0.5, sq * 0.85);
    ctx.fillStyle = c % 2 === 1 ? '#f6eedc' : '#141922';
    ctx.fillRect(leftX - pillarW + c * sq, topY + beamH - sq * 0.85, sq + 0.5, sq * 0.85);
  }

  // Bold Gantry Text Banner (auto-fitted cleanly inside bridge span!)
  if (beamH > 12) {
    const bannerLabel =
      state.mode === 'countdown'
        ? `START GRID · ${track.spec.name.toUpperCase()}`
        : state.player.lap >= track.spec.laps
        ? 'FINISH LINE · FINAL LAP'
        : `FINISH · ${track.spec.name.toUpperCase()}`;
    const fittedPx = Math.max(9, Math.min(beamH * 0.44, (spanW * 0.84) / Math.max(8, bannerLabel.length * 0.56)));
    ctx.fillStyle = '#f6eedc';
    ctx.font = `900 ${Math.round(fittedPx)}px "Impact", "Trebuchet MS", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(bannerLabel, sx, topY + beamH * 0.52);
  }

  // 5 Overhead Starting Light Pods hanging under the gantry bridge!
  const podW = Math.max(24, rw * 0.72);
  const podH = Math.max(8, scale * 0.92);
  const podY = topY + beamH + Math.max(1, scale * 0.12);
  ctx.fillStyle = '#10151f';
  drawRoundedRect(ctx, sx - podW * 0.5, podY, podW, podH, Math.max(2, podH * 0.2));
  ctx.fill();
  ctx.strokeStyle = 'rgba(246, 238, 220, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const litRed = state.mode === 'countdown' ? state.countdownLights : 0;
  const allGreen = state.mode === 'racing' && state.raceTime < 2.2;
  const finishFlash = state.mode === 'finished' || (state.player.lap >= track.spec.laps && state.mode === 'racing');

  for (let i = 0; i < 5; i++) {
    const lx = sx - podW * 0.36 + (i / 4) * podW * 0.72;
    const ly = podY + podH * 0.5;
    const lr = Math.max(2.2, podH * 0.32);
    let lampColor = '#2a303c';
    let glowColor = null;
    if (allGreen) {
      lampColor = '#34e888';
      glowColor = '#2ec27e';
    } else if (state.mode === 'countdown' && i < litRed) {
      lampColor = '#ff3629';
      glowColor = '#ff261b';
    } else if (finishFlash && i % 2 === Math.floor(state.animTime * 4) % 2) {
      lampColor = '#f6eedc';
      glowColor = '#f2b438';
    }
    if (glowColor) {
      ctx.save();
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = Math.max(6, lr * 2.4);
      ctx.fillStyle = lampColor;
      ctx.beginPath();
      ctx.arc(lx, ly, lr, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.fillStyle = lampColor;
      ctx.beginPath();
      ctx.arc(lx, ly, lr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Waving checkered flags mounted on top corners of the gantry!
  if (scale > 4.5) {
    const wave = Math.sin(state.animTime * 7.5) * scale * 0.25;
    const drawFlag = (fx) => {
      const fh = scale * 1.9;
      const fw = scale * 1.4;
      ctx.strokeStyle = '#e5dac6';
      ctx.lineWidth = Math.max(1.5, scale * 0.14);
      ctx.beginPath();
      ctx.moveTo(fx, topY);
      ctx.lineTo(fx, topY - fh);
      ctx.stroke();
      const rows = 3;
      const colsF = 4;
      const cw = fw / colsF;
      const ch = (fh * 0.48) / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < colsF; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#f6eedc' : '#141922';
          ctx.fillRect(fx + c * cw, topY - fh + r * ch + (c * wave * 0.25), cw + 0.5, ch + 0.5);
        }
      }
    };
    drawFlag(leftX - pillarW * 0.5);
    drawFlag(rightX + pillarW * 0.5);
  }
  ctx.restore();
}

function renderStoneArch(ctx, proj) {
  const { sx, sy, rw, scale } = proj;
  if (scale < 2.5) return;
  const span = rw * 1.48;
  const archH = scale * 7.2;
  ctx.save();
  ctx.fillStyle = '#a84f32';
  ctx.strokeStyle = '#5c2616';
  ctx.lineWidth = Math.max(1.2, scale * 0.16);
  ctx.beginPath();
  ctx.moveTo(sx - span * 1.25, sy + 2);
  ctx.lineTo(sx - span * 1.1, sy - archH);
  ctx.lineTo(sx + span * 1.1, sy - archH * 0.94);
  ctx.lineTo(sx + span * 1.25, sy + 2);
  ctx.lineTo(sx + span * 0.92, sy + 2);
  ctx.quadraticCurveTo(sx + span * 0.85, sy - archH * 0.72, sx, sy - archH * 0.74);
  ctx.quadraticCurveTo(sx - span * 0.85, sy - archH * 0.72, sx - span * 0.92, sy + 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function renderRoadsideProp(ctx, prop, proj, animTime) {
  const { sx, sy, rw, scale } = proj;
  if (scale < 1.6) return;
  const px = sx + prop.side * rw * prop.offset;
  const s = scale * (prop.scale || 1);

  ctx.save();
  if (prop.kind === 'brakeBoard') {
    const bw = Math.max(12, s * 1.35);
    const bh = Math.max(14, s * 1.65);
    const poleH = Math.max(6, s * 0.9);
    ctx.fillStyle = '#2a303c';
    ctx.fillRect(px - bw * 0.08, sy - poleH, bw * 0.16, poleH);
    ctx.fillStyle = '#f6eedc';
    ctx.strokeStyle = '#d93829';
    ctx.lineWidth = Math.max(1.2, bw * 0.08);
    ctx.fillRect(px - bw * 0.5, sy - poleH - bh, bw, bh);
    ctx.strokeRect(px - bw * 0.5, sy - poleH - bh, bw, bh);
    // Red diagonal stripes + meter numeral
    ctx.fillStyle = '#d93829';
    ctx.fillRect(px - bw * 0.45, sy - poleH - bh + bh * 0.1, bw * 0.9, bh * 0.18);
    if (bh > 15) {
      ctx.fillStyle = '#141922';
      ctx.font = `900 ${Math.round(bh * 0.42)}px "Consolas", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(prop.label, px, sy - poleH - bh * 0.42);
    }
  } else if (prop.kind === 'chevron') {
    const cw = Math.max(10, s * 1.15);
    const ch = Math.max(10, s * 1.05);
    ctx.fillStyle = '#1a202b';
    ctx.fillRect(px - cw * 0.5, sy - ch * 1.25, cw, ch);
    ctx.fillStyle = '#f2b438';
    const d = prop.dir;
    ctx.beginPath();
    ctx.moveTo(px - d * cw * 0.25, sy - ch * 1.15);
    ctx.lineTo(px + d * cw * 0.28, sy - ch * 0.75);
    ctx.lineTo(px - d * cw * 0.25, sy - ch * 0.35);
    ctx.lineTo(px - d * cw * 0.02, sy - ch * 0.75);
    ctx.closePath();
    ctx.fill();
  } else if (prop.kind === 'lighthouse') {
    const tw = s * 1.9;
    const th = s * 7.6;
    drawPolygon(
      ctx,
      [
        [px - tw * 0.55, sy],
        [px - tw * 0.32, sy - th],
        [px + tw * 0.32, sy - th],
        [px + tw * 0.55, sy],
      ],
      '#f6eedc',
      '#1e2430',
      Math.max(1, s * 0.1)
    );
    // Red lighthouse bands
    ctx.fillStyle = '#d93829';
    ctx.fillRect(px - tw * 0.45, sy - th * 0.38, tw * 0.9, th * 0.18);
    ctx.fillRect(px - tw * 0.38, sy - th * 0.74, tw * 0.76, th * 0.16);
    // Beacon dome + warm light halo
    ctx.fillStyle = '#fff1a8';
    ctx.beginPath();
    ctx.arc(px, sy - th * 1.05, tw * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 224, 128, 0.34)';
    ctx.beginPath();
    ctx.arc(px, sy - th * 1.05, tw * 1.35, 0, Math.PI * 2);
    ctx.fill();
  } else if (prop.kind === 'cypress') {
    const tw = s * 0.95;
    const th = s * 3.8;
    ctx.fillStyle = '#4f3524';
    ctx.fillRect(px - tw * 0.16, sy - th * 0.25, tw * 0.32, th * 0.25);
    ctx.fillStyle = '#254a32';
    ctx.strokeStyle = '#142a1c';
    ctx.lineWidth = Math.max(1, s * 0.08);
    ctx.beginPath();
    ctx.ellipse(px, sy - th * 0.62, tw * 0.48, th * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#366844';
    ctx.beginPath();
    ctx.ellipse(px - tw * 0.12, sy - th * 0.68, tw * 0.22, th * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (prop.kind === 'villa') {
    const vw = s * 4.2;
    const vh = s * 2.5;
    ctx.fillStyle = '#ebd7bc';
    ctx.strokeStyle = '#3d2f24';
    ctx.lineWidth = Math.max(1, s * 0.08);
    ctx.fillRect(px - vw * 0.5, sy - vh, vw, vh);
    ctx.strokeRect(px - vw * 0.5, sy - vh, vw, vh);
    drawPolygon(
      ctx,
      [
        [px - vw * 0.58, sy - vh],
        [px, sy - vh * 1.48],
        [px + vw * 0.58, sy - vh],
      ],
      '#b84c32',
      '#3d2f24',
      Math.max(1, s * 0.08)
    );
  } else if (prop.kind === 'viaductPillar') {
    const pw = Math.max(4, s * 0.65);
    const ph = Math.max(8, s * 1.35);
    ctx.fillStyle = '#cfc3ae';
    ctx.strokeStyle = '#574e42';
    ctx.lineWidth = 1;
    ctx.fillRect(px - pw * 0.5, sy - ph, pw, ph);
    ctx.strokeRect(px - pw * 0.5, sy - ph, pw, ph);
  } else if (prop.kind === 'bollards') {
    const bw = Math.max(3, s * 0.25);
    const bh = Math.max(6, s * 0.85);
    ctx.fillStyle = '#f6eedc';
    ctx.fillRect(px - bw * 0.5, sy - bh, bw, bh);
    ctx.fillStyle = '#d93829';
    ctx.fillRect(px - bw * 0.5, sy - bh * 0.82, bw, bh * 0.24);
  } else if (prop.kind === 'mesaSpire') {
    const mw = s * 3.4;
    const mh = s * 5.1;
    // Broad sandstone talus skirt
    drawPolygon(
      ctx,
      [
        [px - mw * 0.72, sy],
        [px - mw * 0.54, sy - mh * 0.42],
        [px + mw * 0.52, sy - mh * 0.38],
        [px + mw * 0.72, sy],
      ],
      '#9e4429',
      '#572112',
      Math.max(1, s * 0.08)
    );
    // Stepped upper red-rock butte
    drawPolygon(
      ctx,
      [
        [px - mw * 0.46, sy - mh * 0.38],
        [px - mw * 0.38, sy - mh * 0.88],
        [px - mw * 0.06, sy - mh],
        [px + mw * 0.32, sy - mh * 0.92],
        [px + mw * 0.44, sy - mh * 0.36],
      ],
      '#b85334',
      '#572112',
      Math.max(1, s * 0.09)
    );
    // Sunlit ochre left face highlight & deep shaded right face
    drawPolygon(
      ctx,
      [
        [px - mw * 0.45, sy - mh * 0.38],
        [px - mw * 0.38, sy - mh * 0.88],
        [px - mw * 0.06, sy - mh],
        [px - mw * 0.08, sy - mh * 0.38],
      ],
      '#d97b4a'
    );
    drawPolygon(
      ctx,
      [
        [px + mw * 0.14, sy - mh * 0.36],
        [px + mw * 0.16, sy - mh * 0.94],
        [px + mw * 0.32, sy - mh * 0.92],
        [px + mw * 0.44, sy - mh * 0.36],
      ],
      'rgba(66, 22, 12, 0.36)'
    );
    // Horizontal geological sandstone strata bands
    ctx.fillStyle = 'rgba(245, 198, 134, 0.38)';
    ctx.fillRect(px - mw * 0.37, sy - mh * 0.68, mw * 0.72, mh * 0.065);
    ctx.fillRect(px - mw * 0.42, sy - mh * 0.48, mw * 0.84, mh * 0.055);
  } else if (prop.kind === 'cactus') {
    const cw = Math.max(4, s * 0.36);
    const ch = Math.max(12, s * 2.1);
    ctx.fillStyle = '#3c6e47';
    drawRoundedRect(ctx, px - cw * 0.5, sy - ch, cw, ch, cw * 0.4);
    ctx.fill();
    drawRoundedRect(ctx, px - cw * 1.45, sy - ch * 0.72, cw * 1.1, cw * 0.65, cw * 0.3);
    ctx.fill();
    drawRoundedRect(ctx, px - cw * 1.45, sy - ch * 0.92, cw * 0.55, ch * 0.26, cw * 0.25);
    ctx.fill();
    drawRoundedRect(ctx, px + cw * 0.35, sy - ch * 0.58, cw * 1.1, cw * 0.65, cw * 0.3);
    ctx.fill();
    drawRoundedRect(ctx, px + cw * 0.9, sy - ch * 0.84, cw * 0.55, ch * 0.32, cw * 0.25);
    ctx.fill();
  } else if (prop.kind === 'harbourCrane') {
    const h = s * 6.8;
    const w = s * 3.2;
    // Steel portal legs + lattice cross-bracing
    ctx.strokeStyle = '#d98a22';
    ctx.lineWidth = Math.max(2, s * 0.22);
    ctx.beginPath();
    ctx.moveTo(px - w * 0.42, sy);
    ctx.lineTo(px - w * 0.22, sy - h * 0.86);
    ctx.moveTo(px + w * 0.42, sy);
    ctx.lineTo(px + w * 0.22, sy - h * 0.86);
    // Top horizontal cantilever boom
    ctx.moveTo(px - w * 0.78, sy - h * 0.78);
    ctx.lineTo(px + w * 1.15, sy - h * 0.92);
    // Suspension stay cables from apex
    ctx.moveTo(px - w * 0.22, sy - h * 0.86);
    ctx.lineTo(px, sy - h * 1.06);
    ctx.lineTo(px + w * 0.22, sy - h * 0.86);
    ctx.moveTo(px, sy - h * 1.06);
    ctx.lineTo(px + w * 1.05, sy - h * 0.91);
    ctx.moveTo(px, sy - h * 1.06);
    ctx.lineTo(px - w * 0.70, sy - h * 0.79);
    ctx.stroke();

    // Cross-braces & operator cab
    ctx.strokeStyle = '#a86516';
    ctx.lineWidth = Math.max(1.2, s * 0.12);
    ctx.beginPath();
    ctx.moveTo(px - w * 0.35, sy - h * 0.28);
    ctx.lineTo(px + w * 0.32, sy - h * 0.56);
    ctx.moveTo(px + w * 0.35, sy - h * 0.28);
    ctx.lineTo(px - w * 0.32, sy - h * 0.56);
    ctx.stroke();
    ctx.fillStyle = '#202c3c';
    ctx.fillRect(px - w * 0.16, sy - h * 0.76, w * 0.32, h * 0.14);
    ctx.fillStyle = '#ffe082';
    ctx.fillRect(px - w * 0.10, sy - h * 0.73, w * 0.20, h * 0.06);
    // Aviation warning light
    ctx.fillStyle = '#ffbe44';
    ctx.beginPath();
    ctx.arc(px + w * 1.15, sy - h * 0.92, Math.max(2.5, s * 0.2), 0, Math.PI * 2);
    ctx.fill();
  } else if (prop.kind === 'lampPost') {
    const lh = s * 4.4;
    ctx.strokeStyle = '#6c8299';
    ctx.lineWidth = Math.max(1.5, s * 0.14);
    ctx.beginPath();
    ctx.moveTo(px, sy);
    ctx.lineTo(px, sy - lh);
    ctx.lineTo(px - prop.side * s * 1.15, sy - lh * 0.96);
    ctx.stroke();
    const lx = px - prop.side * s * 1.15;
    const ly = sy - lh * 0.96;
    const g = ctx.createRadialGradient(lx, ly, 1, lx, ly, Math.max(8, s * 1.6));
    g.addColorStop(0, 'rgba(255, 224, 146, 0.95)');
    g.addColorStop(0.35, 'rgba(255, 184, 72, 0.38)');
    g.addColorStop(1, 'rgba(255, 184, 72, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, Math.max(8, s * 1.6), 0, Math.PI * 2);
    ctx.fill();
  } else if (prop.kind === 'bridgeTower') {
    const bw = Math.max(5, s * 0.75);
    const bh = Math.max(20, s * 5.2);
    ctx.fillStyle = '#2d445c';
    ctx.fillRect(px - bw * 0.5, sy - bh, bw, bh);
    ctx.fillStyle = '#4bc5e8';
    ctx.fillRect(px - bw * 0.22, sy - bh * 0.92, bw * 0.44, bh * 0.78);
  } else if (prop.kind === 'grandstand') {
    const gw = s * 5.8;
    const gh = s * 2.9;
    ctx.fillStyle = '#212938';
    ctx.strokeStyle = '#f6eedc';
    ctx.lineWidth = Math.max(1, s * 0.08);
    ctx.fillRect(px - gw * 0.5, sy - gh, gw, gh);
    ctx.strokeRect(px - gw * 0.5, sy - gh, gw, gh);
    // Colorful spectator rows
    const colors = ['#d93829', '#f2b438', '#4bc5e8', '#f6eedc'];
    for (let r = 0; r < 3; r++) {
      ctx.fillStyle = colors[r % colors.length];
      ctx.fillRect(px - gw * 0.44, sy - gh * (0.28 + r * 0.22), gw * 0.88, gh * 0.11);
    }
    ctx.fillStyle = '#d93829';
    ctx.fillRect(px - gw * 0.54, sy - gh * 1.15, gw * 1.08, gh * 0.18);
  } else if (prop.kind === 'sailboat') {
    const sh = s * 3.1;
    const sw = s * 1.9;
    // Hull
    drawPolygon(
      ctx,
      [
        [px - sw * 0.55, sy - sh * 0.14],
        [px + sw * 0.55, sy - sh * 0.14],
        [px + sw * 0.34, sy],
        [px - sw * 0.34, sy],
      ],
      '#f6eedc',
      '#1e2a38',
      1
    );
    // Warm sunset-lit triangular sail
    drawPolygon(
      ctx,
      [
        [px - sw * 0.04, sy - sh * 0.18],
        [px - sw * 0.04, sy - sh],
        [px + sw * 0.44, sy - sh * 0.22],
      ],
      '#fff2d6',
      '#b87a4a',
      1
    );
  } else if (prop.kind === 'marshalStand') {
    const mw = Math.max(10, s * 1.2);
    const mh = Math.max(14, s * 2.2);
    ctx.fillStyle = '#242c38';
    ctx.fillRect(px - mw * 0.5, sy - mh, mw, mh);
    ctx.fillStyle = '#f2b438';
    ctx.fillRect(px - mw * 0.5, sy - mh * 0.55, mw, mh * 0.18);
    // Animated waving marshal flag
    const wave = Math.sin(animTime * 9) * s * 0.3;
    ctx.strokeStyle = '#f6eedc';
    ctx.lineWidth = Math.max(1.5, s * 0.12);
    ctx.beginPath();
    ctx.moveTo(px, sy - mh);
    ctx.lineTo(px + s * 0.6, sy - mh * 1.65 + wave);
    ctx.stroke();
    ctx.fillStyle = '#2ec27e';
    ctx.fillRect(px + s * 0.45, sy - mh * 1.68 + wave, s * 0.8, s * 0.55);
  }
  ctx.restore();
}

export function renderWeatherAndEffects(renderer, state, track) {
  const { ctx, width: W, height: H, rainDrops } = renderer;
  const player = state.player;
  const speedKmh = player.speed * MS_TO_KMH;

  // High-speed tapered edge motion-blur streaks (strictly at peripheral frame corners, never scratching over the sun!)
  if (speedKmh > 165 && state.mode === 'racing') {
    const intensity = Math.min(1, (speedKmh - 165) / 90);
    ctx.save();
    const count = 14;
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const fracY = 0.18 + ((i * 0.19 + state.animTime * 1.4) % 0.62);
      const y0 = H * fracY;
      const xOuter = side < 0 ? 0 : W;
      const xInner = side < 0 ? 48 + intensity * 72 : W - (48 + intensity * 72);
      const grad = ctx.createLinearGradient(xOuter, y0, xInner, y0 + (fracY - 0.44) * 30);
      grad.addColorStop(0, `rgba(255, 248, 228, ${(0.22 + intensity * 0.28).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(255, 248, 228, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.2 + intensity * 1.6;
      ctx.beginPath();
      ctx.moveTo(xOuter, y0);
      ctx.lineTo(xInner, y0 + (fracY - 0.44) * 30);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Slipstream air-wake ribbons when drafting behind a rival
  if (player.draftCharge > 0.18 && state.mode === 'racing') {
    ctx.save();
    ctx.strokeStyle = `rgba(116, 224, 255, ${0.28 + player.draftCharge * 0.42})`;
    ctx.lineWidth = 2.4;
    for (let side of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        const yOff = (state.animTime * 320 + k * 90) % 180;
        ctx.beginPath();
        ctx.moveTo(W * 0.5 + side * (58 + k * 28), 440 + yOff * 0.4);
        ctx.quadraticCurveTo(
          W * 0.5 + side * (86 + k * 34),
          520 + yOff * 0.45,
          W * 0.5 + side * (112 + k * 40),
          600 + yOff * 0.5
        );
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Rain streaks on Glasswater twilight circuit
  if (track.spec.weather === 'rain') {
    ctx.save();
    ctx.strokeStyle = 'rgba(182, 220, 248, 0.34)';
    ctx.lineWidth = 1.3;
    const windX = -110 - player.steer * 60;
    for (const drop of rainDrops) {
      const rx = ((drop.x + windX * state.animTime) % W + W) % W;
      const ry = ((drop.y + drop.speed * state.animTime) % H + H) % H;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 5, ry + drop.len);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Checkered celebration confetti on photo-finish!
  if (state.mode === 'finished') {
    const colors = ['#f2b438', '#f6eedc', '#e03f2f', '#4bc5e8', '#2ec27e'];
    ctx.save();
    for (let i = 0; i < 42; i++) {
      const cx = ((i * 89 + state.animTime * (45 + (i % 4) * 18)) % (W * 0.62));
      const cy = ((i * 53 + state.animTime * (90 + (i % 5) * 26)) % H);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(state.animTime * 4 + i);
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(-5, -3, 10, 6);
      ctx.restore();
    }
    ctx.restore();
  }
}

function renderParticles(ctx, particles, track, camDist, camX, camY, horizonY, focal, W, segProjMap) {
  for (const p of particles) {
    let dGap = p.distance - camDist;
    if (dGap < 4 || dGap > 240) continue;
    const segStep = Math.round(dGap / track.segLen);
    const proj = segProjMap[segStep];
    if (!proj) continue;
    const px = proj.sx + p.offset * proj.rw + p.vxOff * proj.scale;
    const py = proj.sy - p.alt * proj.scale;
    const r = Math.max(1.5, p.size * proj.scale);
    const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));

    ctx.save();
    if (p.kind === 'spark' || p.kind === 'driftSpark') {
      ctx.strokeStyle = p.kind === 'spark' ? `rgba(255, 196, 72, ${alpha})` : `rgba(255, 165, 55, ${alpha * 0.9})`;
      ctx.lineWidth = Math.max(1.8, r * 0.45);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - p.tailX * proj.scale * 0.55, py + p.tailY * proj.scale * 0.55);
      ctx.stroke();
      ctx.fillStyle = `rgba(255, 248, 212, ${alpha})`;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(1.4, r * 0.35), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'smoke') {
      ctx.fillStyle = `rgba(235, 232, 224, ${alpha * 0.46})`;
      ctx.beginPath();
      ctx.arc(px, py, r * (1.2 + (1 - alpha) * 1.4), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'spray') {
      ctx.fillStyle = `rgba(182, 220, 244, ${alpha * 0.42})`;
      ctx.beginPath();
      ctx.arc(px, py, r * (1.1 + (1 - alpha) * 1.3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export function renderRoadRibbon(renderer, state, track) {
  const { ctx, width: W, height: H } = renderer;
  const pal = track.spec.palette;
  const player = state.player;
  const camWide = state.cameraMode === 'wide';

  const speedKmh = player.speed * MS_TO_KMH;
  const camFollowDist = state.mode === 'countdown' ? 14.5 : camWide ? 14.2 : 11.2;
  const camDist = player.distance - camFollowDist;
  const camSample = sampleTrackAt(track, camDist);
  const playerSample = sampleTrackAt(track, player.distance);

  const focal = (camWide ? 710 : 760) - Math.min(48, speedKmh * 0.16);
  const camHeight = camWide ? 5.1 : 4.45;
  const camY = camSample.y + camHeight;
  const camVisualHalfW = camSample.halfWidth * 0.72;
  const camX = player.offset * camVisualHalfW * 0.68;

  // Subtle vertical horizon shift from road slope + wall scrape camera jolt
  const shakeX = player.scrapeTimer > 0 ? Math.sin(state.animTime * 85) * 5.5 * (player.scrapeTimer / 0.42) : 0;
  const shakeY = player.scrapeTimer > 0 ? Math.cos(state.animTime * 70) * 3.5 * (player.scrapeTimer / 0.42) : 0;
  const horizonY = Math.round(H * 0.435 - camSample.slope * 95 + shakeY);

  ctx.save();
  ctx.translate(shakeX, 0);

  // 1. Render illustrated sky, sun/moon, coastal cliffs/canyons/harbour cranes
  renderBiomeSky(renderer, track, horizonY, camSample.heading, state.animTime);

  // Base terrain fill below horizon
  ctx.fillStyle = pal.grassDark;
  ctx.fillRect(0, horizonY, W, H - horizonY + 12);

  // 2. Project forward segments from near (1) to far (DRAW_DISTANCE)
  const baseIdx = camSample.index;
  const frac = camSample.segFloat - Math.floor(camSample.segFloat);
  const segLen = track.segLen;
  const projected = [];

  let xCurve = 0;
  let dx = -(camSample.curvature * segLen * segLen * 1.45) * frac;

  for (let n = 1; n <= DRAW_DISTANCE; n++) {
    const segIdx = (baseIdx + n) % track.segCount;
    const seg = track.segments[segIdx];
    const z = (n - frac) * segLen;
    if (z <= 0.6) continue;

    xCurve += dx;
    dx += seg.curvature * segLen * segLen * 1.48;

    const scale = focal / z;
    const sx = W * 0.5 + (xCurve - camX) * scale;
    const sy = horizonY - (seg.y - camY) * scale;
    const rw = seg.halfWidth * 0.72 * scale;

    projected.push({
      step: n,
      segIdx,
      seg,
      z,
      scale,
      sx,
      sy,
      rw,
      clipY: H,
    });
  }

  // Forward pass to record hill occlusion ceiling (clipY) for sprites/cars/gantries
  let maxY = H;
  for (let i = 0; i < projected.length; i++) {
    projected[i].clipY = maxY;
    if (projected[i].sy < maxY) {
      maxY = projected[i].sy;
    }
  }

  // Build quick lookup of skidmarks and drivers by segment step
  const skidBySeg = new Map();
  for (const sk of state.skidmarks) {
    const idx = Math.floor(sk.segFloat) % track.segCount;
    let arr = skidBySeg.get(idx);
    if (!arr) {
      arr = [];
      skidBySeg.set(idx, arr);
    }
    arr.push(sk);
  }

  const segProjMap = {};
  for (const p of projected) segProjMap[p.step] = p;

  // Map every rival car to its projected step ahead of camera (cull cars behind/too close to camera lens!)
  const carsByStep = new Map();
  const minCarGap = camFollowDist - 1.2;
  for (const d of state.drivers) {
    if (d.isPlayer) continue;
    let dGap = d.distance - camDist;
    // Handle wrap-around cleanly across Start/Finish boundary!
    if (dGap < -track.totalLength * 0.5) dGap += track.totalLength;
    if (dGap > track.totalLength * 0.5) dGap -= track.totalLength;
    if (dGap <= minCarGap || dGap >= DRAW_DISTANCE * segLen * 0.95) continue;
    const step = Math.max(1, Math.min(DRAW_DISTANCE - 1, Math.round(dGap / segLen)));
    let arr = carsByStep.get(step);
    if (!arr) {
      arr = [];
      carsByStep.set(step, arr);
    }
    arr.push({ driver: d, z: dGap });
  }

  // 3. Painter's back-to-front draw of biome off-road world, road strips, kerbs, racing ribbon, skidmarks, props, gantries & rival cars
  for (let i = projected.length - 1; i >= 1; i--) {
    const far = projected[i];
    const near = projected[i - 1];
    if (near.sy <= far.sy) continue; // backface / occluded behind hill crest

    const band = Math.floor(far.segIdx / 2) % 2 === 0;
    const isStartLine = far.segIdx === 0 || far.segIdx === 1;
    const yTop = Math.floor(far.sy);
    const yH = Math.ceil(near.sy) - yTop + 2;

    // Rich biome-specific off-road terrain (Coastal Sea on left of Caldera, Wet Harbour on left of Glasswater, Desert Canyon on Redrock!)
    if (track.spec.weather === 'dusk') {
      // Right hillside lush Mediterranean grass
      ctx.fillStyle = band ? pal.grassLight : pal.grassDark;
      ctx.fillRect(0, yTop, W, yH);
      // Left coastal turquoise sea beyond cliff edge!
      const seaRightNear = near.sx - near.rw * 1.46;
      const seaRightFar = far.sx - far.rw * 1.46;
      ctx.fillStyle = band ? '#1b6d88' : '#165f79';
      ctx.beginPath();
      ctx.moveTo(0, yTop);
      ctx.lineTo(Math.max(0, seaRightFar), yTop);
      ctx.lineTo(Math.max(0, seaRightNear), yTop + yH);
      ctx.lineTo(0, yTop + yH);
      ctx.closePath();
      ctx.fill();
      // White coastal foam ribbon & stone cliff parapet wall along sea edge
      if (seaRightNear > 0) {
        drawQuad(ctx, near.sx - near.rw * 1.54, near.sy, near.rw * 0.08, far.sx - far.rw * 1.54, far.sy, far.rw * 0.08, 'rgba(240, 248, 252, 0.42)');
        drawQuad(ctx, near.sx - near.rw * 1.32, near.sy, near.rw * 0.07, far.sx - far.rw * 1.32, far.sy, far.rw * 0.07, band ? '#d4c3a8' : '#bda98c');
      }
      // Sunlit gold ocean sparkle flecks
      if (band && far.segIdx % 6 === 0 && seaRightNear > 60) {
        ctx.fillStyle = 'rgba(255, 224, 148, 0.36)';
        const glintX = seaRightNear * (0.28 + ((far.segIdx * 17) % 50) * 0.01);
        ctx.fillRect(glintX, yTop, Math.max(12, near.rw * 0.16), Math.max(2, yH * 0.45));
      }
    } else if (track.spec.weather === 'rain') {
      // Right wet dockyard concrete
      ctx.fillStyle = band ? pal.grassLight : pal.grassDark;
      ctx.fillRect(0, yTop, W, yH);
      // Left dark mirror-gloss twilight harbour water!
      const waterRightNear = near.sx - near.rw * 1.44;
      const waterRightFar = far.sx - far.rw * 1.44;
      ctx.fillStyle = band ? '#0e2438' : '#0a1c2e';
      ctx.beginPath();
      ctx.moveTo(0, yTop);
      ctx.lineTo(Math.max(0, waterRightFar), yTop);
      ctx.lineTo(Math.max(0, waterRightNear), yTop + yH);
      ctx.lineTo(0, yTop + yH);
      ctx.closePath();
      ctx.fill();
      // Yellow/black dockside quay bumper edge
      if (waterRightNear > 0) {
        drawQuad(ctx, near.sx - near.rw * 1.34, near.sy, near.rw * 0.06, far.sx - far.rw * 1.34, far.sy, far.rw * 0.06, band ? '#e8a82e' : '#1b232e');
      }
      if (band && far.segIdx % 4 === 0 && waterRightNear > 50) {
        ctx.fillStyle = 'rgba(255, 186, 66, 0.24)';
        ctx.fillRect(waterRightNear * 0.45, yTop, Math.max(10, near.rw * 0.14), Math.max(2, yH * 0.4));
      }
    } else {
      // Desert stratified terracotta canyon floor with ochre sun bands
      ctx.fillStyle = band ? pal.grassLight : pal.grassDark;
      ctx.fillRect(0, yTop, W, yH);
      if (far.segIdx % 6 === 0) {
        ctx.fillStyle = 'rgba(138, 62, 34, 0.22)';
        ctx.fillRect(0, yTop, W, Math.max(2, yH * 0.5));
      }
    }

    // Shoulder / runoff gravel verges (left & right outer strips only — zero bleed across asphalt!)
    const vergeColor = band ? pal.vergeLight : pal.vergeDark;
    drawStrip(ctx, near.sx - near.rw * 1.48, near.sx - near.rw * 1.11, near.sy, far.sx - far.rw * 1.48, far.sx - far.rw * 1.11, far.sy, vergeColor);
    drawStrip(ctx, near.sx + near.rw * 1.11, near.sx + near.rw * 1.48, near.sy, far.sx + far.rw * 1.11, far.sx + far.rw * 1.48, far.sy, vergeColor);

    // Painted outer guardrails on tight corners / bridges
    if (far.seg.cornerZone || (track.id === 'caldera' && far.segIdx >= 54 && far.segIdx <= 92)) {
      const railColor = band ? pal.barrier : '#9c9282';
      drawQuad(ctx, near.sx - near.rw * 1.24, near.sy, near.rw * 0.05, far.sx - far.rw * 1.24, far.sy, far.rw * 0.05, railColor);
      drawQuad(ctx, near.sx + near.rw * 1.24, near.sy, near.rw * 0.05, far.sx + far.rw * 1.24, far.sy, far.rw * 0.05, railColor);
    }

    // Rumble kerbs drawn strictly on left & right shoulders (guarantees 0px red/yellow seam inside tarmac!)
    const kerbColor = band ? pal.kerbA : pal.kerbB;
    drawStrip(ctx, near.sx - near.rw * 1.13, near.sx - near.rw * 0.985, near.sy, far.sx - far.rw * 1.13, far.sx - far.rw * 0.985, far.sy, kerbColor);
    drawStrip(ctx, near.sx + near.rw * 0.985, near.sx + near.rw * 1.13, near.sy, far.sx + far.rw * 0.985, far.sx + far.rw * 1.13, far.sy, kerbColor);

    // Seamless asphalt surface
    const roadColor = band ? pal.roadLight : pal.roadDark;
    drawQuad(ctx, near.sx, near.sy, near.rw, far.sx, far.sy, far.rw, roadColor);

    // Wet specular sheen on Glasswater Docks
    if (track.spec.weather === 'rain') {
      drawQuad(
        ctx,
        near.sx,
        near.sy,
        near.rw * 0.42,
        far.sx,
        far.sy,
        far.rw * 0.42,
        band ? 'rgba(92, 152, 198, 0.14)' : 'rgba(72, 128, 174, 0.10)'
      );
    }

    // Crisp white edge lines
    drawQuad(ctx, near.sx - near.rw * 0.94, near.sy, near.rw * 0.025, far.sx - far.rw * 0.94, far.sy, far.rw * 0.025, 'rgba(246, 238, 220, 0.72)');
    drawQuad(ctx, near.sx + near.rw * 0.94, near.sy, near.rw * 0.025, far.sx + far.rw * 0.94, far.sy, far.rw * 0.025, 'rgba(246, 238, 220, 0.72)');

    // Center dashed lane dividers (omitted on checkered finish strip)
    if (!isStartLine && far.segIdx % 4 < 2) {
      drawQuad(ctx, near.sx, near.sy, near.rw * 0.022, far.sx, far.sy, far.rw * 0.022, pal.lane);
    }

    // Painted Checkered START / FINISH Line across asphalt!
    if (isStartLine) {
      const checks = 10;
      for (let c = 0; c < checks; c++) {
        const f0 = -1 + (c / checks) * 2;
        const f1 = -1 + ((c + 1) / checks) * 2;
        const midF = (f0 + f1) * 0.5;
        const halfF = (f1 - f0) * 0.5;
        const isWhite = (c + far.segIdx) % 2 === 0;
        drawQuad(
          ctx,
          near.sx + near.rw * midF,
          near.sy,
          near.rw * halfF,
          far.sx + far.rw * midF,
          far.sy,
          far.rw * halfF,
          isWhite ? '#f6eedc' : '#121720'
        );
      }
    }

    // Painted staggered 2x4 Starting Grid U-brackets right behind Start/Finish!
    const gridSlotMap = [
      { seg: track.segCount - 3, side: -0.36 },
      { seg: track.segCount - 4, side: 0.36 },
      { seg: track.segCount - 6, side: -0.36 },
      { seg: track.segCount - 7, side: 0.36 },
      { seg: track.segCount - 9, side: -0.36 },
      { seg: track.segCount - 10, side: 0.36 },
      { seg: track.segCount - 12, side: -0.36 },
      { seg: track.segCount - 13, side: 0.36 },
    ];
    for (const gs of gridSlotMap) {
      if (far.segIdx === gs.seg) {
        const boxW = 0.24;
        // Front stop bar + crisp left/right bracket rails
        drawQuad(ctx, far.sx + far.rw * gs.side, far.sy + 1.8, far.rw * boxW, far.sx + far.rw * gs.side, far.sy, far.rw * boxW, 'rgba(246, 238, 220, 0.88)');
        drawQuad(ctx, near.sx + near.rw * (gs.side - boxW), near.sy, near.rw * 0.025, far.sx + far.rw * (gs.side - boxW), far.sy, far.rw * 0.025, 'rgba(246, 238, 220, 0.72)');
        drawQuad(ctx, near.sx + near.rw * (gs.side + boxW), near.sy, near.rw * 0.025, far.sx + far.rw * (gs.side + boxW), far.sy, far.rw * 0.025, 'rgba(246, 238, 220, 0.72)');
      }
    }

    // Dynamic Early-Brake Zone & Apex Racing Ribbon painted directly on road surface!
    if (far.seg.brakeZone || far.seg.cornerZone) {
      const bz = far.seg.brakeZone;
      const cz = far.seg.cornerZone;
      let ribOffset = 0;
      let ribColor = 'rgba(242, 180, 56, 0.36)';
      if (bz) {
        ribOffset = -bz.dir * 0.45;
        const speedKmhNow = player.speed * MS_TO_KMH;
        const tooHot = speedKmhNow > bz.targetSpeedKmh + 22 && player.brake < 0.2;
        ribColor = player.earlyBrakePrepared
          ? 'rgba(46, 212, 134, 0.68)'
          : tooHot
          ? 'rgba(245, 72, 52, 0.70)'
          : 'rgba(242, 180, 56, 0.60)';
        // High-visibility brake zone threshold bars every 4 segments so brake zone reads at thumbnail scale
        if (far.segIdx % 4 === 0) {
          drawQuad(
            ctx,
            near.sx,
            near.sy,
            near.rw * 0.88,
            far.sx,
            far.sy,
            far.rw * 0.88,
            player.earlyBrakePrepared ? 'rgba(46, 194, 126, 0.20)' : 'rgba(245, 68, 48, 0.22)'
          );
        }
      } else if (cz) {
        ribOffset = cz.dir * 0.56;
        ribColor = player.apexBoostTimer > 0 || player.earlyBrakePrepared
          ? 'rgba(46, 224, 138, 0.62)'
          : 'rgba(242, 180, 56, 0.44)';
      }
      if (far.segIdx % 2 === 0) {
        drawQuad(
          ctx,
          near.sx + near.rw * ribOffset,
          near.sy,
          near.rw * 0.115,
          far.sx + far.rw * ribOffset,
          far.sy,
          far.rw * 0.115,
          ribColor
        );
      }
    }

    // Persistent rubber drift skidmarks painted onto tarmac
    const skids = skidBySeg.get(far.segIdx);
    if (skids) {
      for (const sk of skids) {
        const col = sk.wet ? 'rgba(10, 16, 24, 0.58)' : 'rgba(12, 13, 17, 0.78)';
        for (const wheelShift of [-0.082, 0.082]) {
          drawQuad(
            ctx,
            near.sx + near.rw * (sk.offset + wheelShift),
            near.sy,
            near.rw * 0.036,
            far.sx + far.rw * (sk.offset + wheelShift),
            far.sy,
            far.rw * 0.036,
            col
          );
        }
      }
    }

    // Atmospheric distance depth tint
    if (i > 58) {
      const fogAlpha = Math.min(0.45, ((i - 58) / (DRAW_DISTANCE - 58)) * 0.45);
      ctx.fillStyle = pal.fogColor.replace(/[\d.]+\)$/, `${fogAlpha.toFixed(2)})`);
      ctx.fillRect(0, far.sy, W, near.sy - far.sy + 1);
    }

    // Clip props, arches, gantries & cars to hill horizon clipY
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, far.clipY);
    ctx.clip();

    // Roadside biome landmarks, brake markers (150/100/50), turn chevrons
    if (far.seg.props.length > 0) {
      for (const prop of far.seg.props) {
        renderRoadsideProp(ctx, prop, far, state.animTime);
      }
    }

    // Canyon natural stone arch (Redrock Switchback)
    if (far.seg.hasStoneArch) {
      renderStoneArch(ctx, far);
    }

    // Towering Start/Finish Checkered Gantry + 5 Start Lights
    if (far.seg.hasFinishGantry) {
      renderStartGantry(ctx, far, state, track);
    }

    // Rival cars sorted far-to-near inside this segment bucket
    const bucket = carsByStep.get(far.step);
    if (bucket) {
      bucket.sort((a, b) => b.z - a.z);
      for (const item of bucket) {
        const d = item.driver;
        const cScale = focal / Math.max(4, item.z) / 45;
        const cx = far.sx + d.offset * far.rw;
        const cy = far.sy;
        drawCarRearView(ctx, {
          x: cx,
          y: cy,
          scale: cScale,
          spec: d.carSpec,
          steer: d.steer,
          slipAngle: d.slipAngle,
          braking: d.brake,
          boost: d.apexBoostTimer > 0 ? 0.85 : 0,
          roll: d.roll,
          bounce: d.bounce,
          wetReflection: track.spec.weather === 'rain',
          tag: `P${d.position} ${d.name.split(' ').pop()}`,
        });
      }
    }

    ctx.restore();
  }

  // 4. Particles (tire smoke, rain spray, metallic scrape sparks)
  renderParticles(ctx, state.particles, track, camDist, camX, camY, horizonY, focal, W, segProjMap);

  // 5. Render Hero Player Car in crisp foreground chase position
  const heroScale = focal / camFollowDist / 45;
  const heroX = W * 0.5 + (player.offset * camVisualHalfW - camX) * (focal / camFollowDist);
  const heroY = horizonY - (playerSample.y - camY) * (focal / camFollowDist);

  // Draw active scrape flash & directional fiery metallic sparks directly on player car's contact flank!
  if (player.scrapeTimer > 0.04) {
    const sxSpark = heroX + player.scrapeSide * heroScale * 64;
    const sySpark = heroY - heroScale * 24;
    const intensity = Math.min(1, player.scrapeTimer / 0.45);
    const g = ctx.createRadialGradient(sxSpark, sySpark, 2, sxSpark, sySpark, heroScale * 48);
    g.addColorStop(0, `rgba(255, 254, 230, ${(0.95 * intensity).toFixed(2)})`);
    g.addColorStop(0.38, `rgba(255, 178, 52, ${(0.85 * intensity).toFixed(2)})`);
    g.addColorStop(1, 'rgba(255, 86, 18, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sxSpark, sySpark, heroScale * 48, 0, Math.PI * 2);
    ctx.fill();

    // Crisp flying tangential scrape sparks radiating backward from contact flank (reads instantly without sound!)
    ctx.save();
    for (let sp = 0; sp < 14; sp++) {
      const ph = ((state.animTime * 9 + sp * 0.31) % 1);
      const ang = (player.scrapeSide > 0 ? 0.55 : Math.PI - 0.55) + (sp - 7) * 0.14;
      const dist0 = heroScale * (8 + ph * 42);
      const dist1 = dist0 + heroScale * (14 + (sp % 3) * 9);
      const x0 = sxSpark + Math.cos(ang) * dist0;
      const y0 = sySpark - Math.sin(ang) * dist0 * 0.55 + ph * 18;
      const x1 = sxSpark + Math.cos(ang) * dist1;
      const y1 = sySpark - Math.sin(ang) * dist1 * 0.55 + ph * 26;
      ctx.strokeStyle = sp % 2 === 0 ? `rgba(255, 246, 198, ${(1 - ph * 0.7).toFixed(2)})` : `rgba(255, 152, 34, ${(1 - ph * 0.65).toFixed(2)})`;
      ctx.lineWidth = Math.max(1.5, (2.6 - ph * 1.4) * Math.min(1.4, heroScale));
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Hero tire-smoke / wet spray plumes directly behind rear tires when drifting!
  if ((Math.abs(player.slipAngle) > 0.14 || (track.spec.weather === 'rain' && speedKmh > 95)) && player.speed > 18) {
    const isWet = track.spec.weather === 'rain';
    const smokeAmt = Math.max(Math.abs(player.slipAngle) * 2.2, isWet ? 0.52 : 0);
    ctx.save();
    for (const wheelSide of [-1, 1]) {
      const wx = heroX + wheelSide * heroScale * 54;
      const wy = heroY - heroScale * 6;
      for (let p = 0; p < 6; p++) {
        const ph = (state.animTime * 4.5 + p * 0.17 + (wheelSide > 0 ? 0.09 : 0)) % 1;
        const px = wx - player.slipAngle * 82 * ph + wheelSide * (10 + ph * 26);
        const py = wy + ph * 14 - Math.sin(ph * Math.PI) * 22;
        const rad = heroScale * (15 + ph * 30) * Math.min(1.25, smokeAmt);
        ctx.fillStyle = isWet
          ? `rgba(186, 224, 248, ${(0.44 * (1 - ph)).toFixed(2)})`
          : `rgba(248, 244, 234, ${(0.68 * (1 - ph)).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawCarRearView(ctx, {
    x: heroX,
    y: heroY,
    scale: heroScale,
    spec: player.carSpec,
    steer: player.steer,
    slipAngle: player.slipAngle,
    braking: player.brake,
    boost: Math.max(
      player.apexBoostTimer > 0 ? 1.0 : 0,
      player.launchBoostTimer > 0 ? 0.95 : 0,
      player.draftCharge > 0.5 ? 0.45 : 0
    ),
    roll: player.roll,
    bounce: player.bounce,
    wetReflection: track.spec.weather === 'rain',
    tag: '',
  });

  // 6. Weather, high-speed wind streaks, slipstream wake & photo-finish confetti
  renderWeatherAndEffects(renderer, state, track);

  ctx.restore();
}

export function renderRaceFrame(renderer, state, track) {
  renderRoadRibbon(renderer, state, track);
}
