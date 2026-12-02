// Original vehicle roster with distinct chassis silhouettes, handling physics profiles, and rear/3-4 angle procedural painters.

const CAR_ROSTER = [
  {
    id: 'kestrel',
    name: 'Kestrel GT-4',
    classTag: 'GRAND TOURER',
    silhouette: 'fastback',
    description: 'Balanced sculpted fastback coupe with predictable breakaway drift and strong mid-range pull.',
    livery: {
      body: '#d93829',
      bodyShade: '#8f1e15',
      bodyHighlight: '#f36b58',
      stripe: '#f6eedc',
      trim: '#202632',
      glass: '#26384d',
      accent: '#f2b438',
      number: '04',
    },
    stats: {
      topSpeedKmh: 248,
      accel: 8.4,
      grip: 8.6,
      brake: 8.6,
      driftControl: 8.8,
      apexBonus: 1.15,
    },
  },
  {
    id: 'vespaio',
    name: 'Vespaio R-90',
    classTag: 'SHARKFIN LMP',
    silhouette: 'prototype',
    description: 'Low-slung wedge prototype with tall center dorsal fin and huge early-brake apex bite.',
    livery: {
      body: '#1e64b4',
      bodyShade: '#103b72',
      bodyHighlight: '#5097e2',
      stripe: '#f2ad2e',
      trim: '#18202c',
      glass: '#172536',
      accent: '#ffcf56',
      number: '90',
    },
    stats: {
      topSpeedKmh: 240,
      accel: 8.9,
      grip: 9.6,
      brake: 9.6,
      driftControl: 8.2,
      apexBonus: 1.22,
    },
  },
  {
    id: 'bullion',
    name: 'Bullion V8',
    classTag: 'TOURING MUSCLE',
    silhouette: 'muscle',
    description: 'Boxy wide-shouldered V8 bruiser with huge straight-line torque, slipstream tow, and smoky slides.',
    livery: {
      body: '#1f6a4b',
      bodyShade: '#113f2c',
      bodyHighlight: '#3d9971',
      stripe: '#e3b247',
      trim: '#1c2128',
      glass: '#23323f',
      accent: '#f2d079',
      number: '88',
    },
    stats: {
      topSpeedKmh: 260,
      accel: 7.9,
      grip: 7.6,
      brake: 7.7,
      driftControl: 9.4,
      apexBonus: 1.14,
    },
  },
  {
    id: 'spire',
    name: 'Spire Mk-II',
    classTag: 'OPEN WHEEL',
    silhouette: 'formula',
    description: 'Exposed-wheel single-seater with razor turn-in and blistering acceleration off tight hairpins.',
    livery: {
      body: '#f0e8d4',
      bodyShade: '#b8ac94',
      bodyHighlight: '#ffffff',
      stripe: '#e55923',
      trim: '#1d232d',
      glass: '#1f2c3a',
      accent: '#e55923',
      number: '11',
    },
    stats: {
      topSpeedKmh: 244,
      accel: 9.6,
      grip: 9.3,
      brake: 9.1,
      driftControl: 7.8,
      apexBonus: 1.20,
    },
  },
];

export function getCarRoster() {
  return CAR_ROSTER;
}

export function createCarSpecs(carId, liveryOverride = null) {
  const base = CAR_ROSTER.find((c) => c.id === carId) || CAR_ROSTER[0];
  return {
    ...base,
    livery: liveryOverride ? { ...base.livery, ...liveryOverride } : { ...base.livery },
    stats: { ...base.stats },
  };
}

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

function drawExhaustGlow(ctx, x, y, r, boostIntensity) {
  if (boostIntensity <= 0.05) return;
  const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * (1.8 + boostIntensity * 2.1));
  g.addColorStop(0, 'rgba(255, 250, 210, 0.98)');
  g.addColorStop(0.42, 'rgba(255, 178, 56, 0.85)');
  g.addColorStop(1, 'rgba(240, 80, 20, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r * (1.8 + boostIntensity * 2.1), 0, Math.PI * 2);
  ctx.fill();
}

function drawBrakeLamp(ctx, x, y, w, h, braking, isRound) {
  ctx.save();
  if (braking > 0.15) {
    ctx.shadowColor = '#ff2a1f';
    ctx.shadowBlur = 12 + braking * 14;
    ctx.fillStyle = '#ff4b36';
  } else {
    ctx.fillStyle = '#9c1b18';
  }
  if (isRound) {
    ctx.beginPath();
    ctx.arc(x, y, w * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = braking > 0.15 ? '#ffd6b0' : '#d1342a';
    ctx.beginPath();
    ctx.arc(x, y, w * 0.23, 0, Math.PI * 2);
    ctx.fill();
  } else {
    drawRoundedRect(ctx, x - w * 0.5, y - h * 0.5, w, h, 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFastbackBody(ctx, u, liv, yawShift, braking, boost) {
  // Rear tires
  ctx.fillStyle = '#151920';
  drawRoundedRect(ctx, -46 * u, -24 * u, 16 * u, 24 * u, 4 * u);
  ctx.fill();
  drawRoundedRect(ctx, 30 * u, -24 * u, 16 * u, 24 * u, 4 * u);
  ctx.fill();

  // Front steered wheel peeking out during drift/yaw
  if (Math.abs(yawShift) > 0.08) {
    const fSide = yawShift > 0 ? 1 : -1;
    ctx.fillStyle = '#191e27';
    drawRoundedRect(ctx, fSide * (36 + Math.abs(yawShift) * 14) * u - 6 * u, -34 * u, 12 * u, 16 * u, 3 * u);
    ctx.fill();
  }

  // Sculpted wide fenders + lower body
  ctx.fillStyle = liv.body;
  ctx.strokeStyle = '#12161f';
  ctx.lineWidth = Math.max(1.2, 2.2 * u);
  ctx.beginPath();
  ctx.moveTo(-45 * u, -10 * u);
  ctx.lineTo(-47 * u, -24 * u);
  ctx.quadraticCurveTo(-44 * u, -38 * u, -29 * u, -42 * u);
  ctx.lineTo(29 * u, -42 * u);
  ctx.quadraticCurveTo(44 * u, -38 * u, 47 * u, -24 * u);
  ctx.lineTo(45 * u, -10 * u);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Side flank visible when yawing
  if (Math.abs(yawShift) > 0.06) {
    ctx.fillStyle = liv.bodyShade;
    ctx.beginPath();
    if (yawShift > 0) {
      ctx.moveTo(45 * u, -12 * u);
      ctx.lineTo((45 + yawShift * 18) * u, -24 * u);
      ctx.lineTo((33 + yawShift * 16) * u, -39 * u);
      ctx.lineTo(30 * u, -41 * u);
    } else {
      ctx.moveTo(-45 * u, -12 * u);
      ctx.lineTo((-45 + yawShift * 18) * u, -24 * u);
      ctx.lineTo((-33 + yawShift * 16) * u, -39 * u);
      ctx.lineTo(-30 * u, -41 * u);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Fastback tapered greenhouse
  const roofShift = yawShift * 10 * u;
  ctx.fillStyle = liv.bodyHighlight;
  ctx.beginPath();
  ctx.moveTo(-30 * u, -39 * u);
  ctx.lineTo(-22 * u + roofShift, -57 * u);
  ctx.lineTo(22 * u + roofShift, -57 * u);
  ctx.lineTo(30 * u, -39 * u);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rear louver window
  ctx.fillStyle = liv.glass;
  ctx.beginPath();
  ctx.moveTo(-24 * u + roofShift * 0.4, -40 * u);
  ctx.lineTo(-18 * u + roofShift, -54 * u);
  ctx.lineTo(18 * u + roofShift, -54 * u);
  ctx.lineTo(24 * u + roofShift * 0.4, -40 * u);
  ctx.closePath();
  ctx.fill();

  // Center racing stripe + metallic top highlight + rear deck racing number roundel
  ctx.fillStyle = liv.stripe;
  ctx.fillRect(-6 * u + roofShift * 0.5, -56 * u, 12 * u, 16 * u);
  ctx.fillRect(-6.5 * u, -38 * u, 13 * u, 21 * u);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.20)';
  ctx.fillRect(-38 * u, -37 * u, 76 * u, 3.2 * u);
  if (u > 0.65 && liv.number) {
    ctx.fillStyle = '#f6eedc';
    ctx.strokeStyle = '#141820';
    ctx.lineWidth = Math.max(1, 1.4 * u);
    ctx.beginPath();
    ctx.arc(0, -27 * u, 8.2 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#141820';
    ctx.font = `900 ${Math.round(9.5 * u)}px "Consolas", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(liv.number, 0, -26.5 * u);
  }

  // Rear diffuser & twin exhausts
  ctx.fillStyle = liv.trim;
  drawRoundedRect(ctx, -37 * u, -17 * u, 74 * u, 10 * u, 3 * u);
  ctx.fill();
  ctx.fillStyle = '#aeb6c2';
  ctx.beginPath();
  ctx.arc(-11 * u, -12 * u, 3.2 * u, 0, Math.PI * 2);
  ctx.arc(11 * u, -12 * u, 3.2 * u, 0, Math.PI * 2);
  ctx.fill();
  drawExhaustGlow(ctx, -11 * u, -12 * u, 3.6 * u, boost);
  drawExhaustGlow(ctx, 11 * u, -12 * u, 3.6 * u, boost);

  // Low GT lip spoiler
  ctx.fillStyle = liv.trim;
  drawRoundedRect(ctx, -40 * u, -42 * u, 80 * u, 4.5 * u, 2 * u);
  ctx.fill();

  // Quad circular taillights
  drawBrakeLamp(ctx, -33 * u, -26 * u, 8.2 * u, 8.2 * u, braking, true);
  drawBrakeLamp(ctx, -23 * u, -26 * u, 6.8 * u, 6.8 * u, braking, true);
  drawBrakeLamp(ctx, 23 * u, -26 * u, 6.8 * u, 6.8 * u, braking, true);
  drawBrakeLamp(ctx, 33 * u, -26 * u, 8.2 * u, 8.2 * u, braking, true);
}

function drawPrototypeBody(ctx, u, liv, yawShift, braking, boost) {
  // Wide LMP rear slicks
  ctx.fillStyle = '#141820';
  drawRoundedRect(ctx, -50 * u, -24 * u, 18 * u, 24 * u, 4 * u);
  ctx.fill();
  drawRoundedRect(ctx, 32 * u, -24 * u, 18 * u, 24 * u, 4 * u);
  ctx.fill();

  // Ultra-low aerodynamic deck
  ctx.fillStyle = liv.body;
  ctx.strokeStyle = '#10151e';
  ctx.lineWidth = Math.max(1.2, 2.2 * u);
  ctx.beginPath();
  ctx.moveTo(-48 * u, -9 * u);
  ctx.lineTo(-50 * u, -26 * u);
  ctx.lineTo(-34 * u, -34 * u);
  ctx.lineTo(34 * u, -34 * u);
  ctx.lineTo(50 * u, -26 * u);
  ctx.lineTo(48 * u, -9 * u);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Marigold aero side-pods, metallic deck highlight & rear number plate
  ctx.fillStyle = liv.stripe;
  ctx.fillRect(-44 * u, -27 * u, 14 * u, 7 * u);
  ctx.fillRect(30 * u, -27 * u, 14 * u, 7 * u);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(-34 * u, -32 * u, 68 * u, 3 * u);
  if (u > 0.65 && liv.number) {
    ctx.fillStyle = '#f6eedc';
    ctx.fillRect(-9 * u, -29 * u, 18 * u, 9.5 * u);
    ctx.fillStyle = '#121822';
    ctx.font = `900 ${Math.round(8.5 * u)}px "Consolas", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(liv.number, 0, -24 * u);
  }

  // Teardrop bubble canopy
  const roofShift = yawShift * 9 * u;
  ctx.fillStyle = liv.glass;
  ctx.beginPath();
  ctx.ellipse(roofShift, -39 * u, 18 * u, 13 * u, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Signature tall center dorsal sharkfin!
  ctx.fillStyle = liv.stripe;
  ctx.beginPath();
  ctx.moveTo(-2.5 * u + roofShift * 0.4, -33 * u);
  ctx.lineTo(-2 * u + roofShift, -57 * u);
  ctx.lineTo(2 * u + roofShift, -57 * u);
  ctx.lineTo(2.5 * u + roofShift * 0.4, -33 * u);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Swan-neck wing pillars + huge elevated rear wing with bold endplates
  ctx.fillStyle = liv.trim;
  ctx.fillRect(-17 * u, -52 * u, 4 * u, 20 * u);
  ctx.fillRect(13 * u, -52 * u, 4 * u, 20 * u);
  ctx.fillStyle = liv.bodyHighlight;
  drawRoundedRect(ctx, -49 * u, -55 * u, 98 * u, 7.5 * u, 2 * u);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = liv.stripe;
  ctx.fillRect(-51 * u, -59 * u, 5 * u, 16 * u);
  ctx.fillRect(46 * u, -59 * u, 5 * u, 16 * u);

  // Full-width diffuser + single titanium center exhaust
  ctx.fillStyle = liv.trim;
  drawRoundedRect(ctx, -40 * u, -17 * u, 80 * u, 10 * u, 2 * u);
  ctx.fill();
  ctx.fillStyle = '#c8d2de';
  ctx.beginPath();
  ctx.arc(0, -13 * u, 4.4 * u, 0, Math.PI * 2);
  ctx.fill();
  drawExhaustGlow(ctx, 0, -13 * u, 4.8 * u, boost);

  // Full-width signature LED brake blade
  drawBrakeLamp(ctx, -28 * u, -24 * u, 24 * u, 4.2 * u, braking, false);
  drawBrakeLamp(ctx, 28 * u, -24 * u, 24 * u, 4.2 * u, braking, false);
}

function drawMuscleBody(ctx, u, liv, yawShift, braking, boost) {
  // Chunky wide rear tires
  ctx.fillStyle = '#15181e';
  drawRoundedRect(ctx, -47 * u, -26 * u, 17 * u, 26 * u, 3 * u);
  ctx.fill();
  drawRoundedRect(ctx, 30 * u, -26 * u, 17 * u, 26 * u, 3 * u);
  ctx.fill();

  // Boxy wide-shouldered touring body
  ctx.fillStyle = liv.body;
  ctx.strokeStyle = '#11161d';
  ctx.lineWidth = Math.max(1.2, 2.3 * u);
  drawRoundedRect(ctx, -46 * u, -42 * u, 92 * u, 31 * u, 4 * u);
  ctx.fill();
  ctx.stroke();

  // Tall upright cabin roof (very distinct boxy silhouette!)
  const roofShift = yawShift * 11 * u;
  ctx.fillStyle = liv.bodyHighlight;
  ctx.beginPath();
  ctx.moveTo(-36 * u, -42 * u);
  ctx.lineTo(-32 * u + roofShift, -64 * u);
  ctx.lineTo(32 * u + roofShift, -64 * u);
  ctx.lineTo(36 * u, -42 * u);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Large rectangular rear glass
  ctx.fillStyle = liv.glass;
  ctx.beginPath();
  ctx.moveTo(-29 * u + roofShift * 0.35, -44 * u);
  ctx.lineTo(-26 * u + roofShift, -60 * u);
  ctx.lineTo(26 * u + roofShift, -60 * u);
  ctx.lineTo(29 * u + roofShift * 0.35, -44 * u);
  ctx.closePath();
  ctx.fill();

  // Twin brass racing stripes
  ctx.fillStyle = liv.stripe;
  ctx.fillRect(-11 * u + roofShift * 0.5, -63 * u, 7 * u, 19 * u);
  ctx.fillRect(4 * u + roofShift * 0.5, -63 * u, 7 * u, 19 * u);
  ctx.fillRect(-11 * u, -41 * u, 7 * u, 25 * u);
  ctx.fillRect(4 * u, -41 * u, 7 * u, 25 * u);

  // Ducktail lip + heavy chrome bumper bar
  ctx.fillStyle = liv.bodyShade;
  ctx.fillRect(-45 * u, -44 * u, 90 * u, 4.5 * u);
  ctx.fillStyle = '#ced5df';
  drawRoundedRect(ctx, -44 * u, -17 * u, 88 * u, 6.5 * u, 2.5 * u);
  ctx.fill();
  ctx.stroke();

  // Outboard dual rumbling pipes
  ctx.fillStyle = '#aeb6c2';
  ctx.beginPath();
  ctx.arc(-28 * u, -10 * u, 3.6 * u, 0, Math.PI * 2);
  ctx.arc(28 * u, -10 * u, 3.6 * u, 0, Math.PI * 2);
  ctx.fill();
  drawExhaustGlow(ctx, -28 * u, -10 * u, 4.2 * u, boost);
  drawExhaustGlow(ctx, 28 * u, -10 * u, 4.2 * u, boost);

  // Bold rectangular muscle taillights
  drawBrakeLamp(ctx, -31 * u, -29 * u, 19 * u, 7.5 * u, braking, false);
  drawBrakeLamp(ctx, 31 * u, -29 * u, 19 * u, 7.5 * u, braking, false);
}

function drawFormulaBody(ctx, u, liv, yawShift, braking, boost) {
  const roofShift = yawShift * 10 * u;

  // Exposed double-wishbone suspension arms
  ctx.strokeStyle = '#252c38';
  ctx.lineWidth = Math.max(1.5, 3 * u);
  ctx.beginPath();
  ctx.moveTo(-14 * u, -20 * u);
  ctx.lineTo(-34 * u, -20 * u);
  ctx.moveTo(-12 * u, -12 * u);
  ctx.lineTo(-34 * u, -14 * u);
  ctx.moveTo(14 * u, -20 * u);
  ctx.lineTo(34 * u, -20 * u);
  ctx.moveTo(12 * u, -12 * u);
  ctx.lineTo(34 * u, -14 * u);
  ctx.stroke();

  // Front open wheels peeking out ahead
  ctx.fillStyle = '#1b2029';
  drawRoundedRect(ctx, -40 * u + roofShift * 0.8, -37 * u, 13 * u, 15 * u, 3 * u);
  ctx.fill();
  drawRoundedRect(ctx, 27 * u + roofShift * 0.8, -37 * u, 13 * u, 15 * u, 3 * u);
  ctx.fill();

  // Huge wide exposed rear formula slicks (unmistakable open-wheel silhouette!)
  ctx.fillStyle = '#141820';
  ctx.strokeStyle = '#0a0d12';
  ctx.lineWidth = Math.max(1.1, 2 * u);
  drawRoundedRect(ctx, -52 * u, -29 * u, 21 * u, 29 * u, 5 * u);
  ctx.fill();
  ctx.stroke();
  drawRoundedRect(ctx, 31 * u, -29 * u, 21 * u, 29 * u, 5 * u);
  ctx.fill();
  ctx.stroke();
  // Orange sidewall stripe
  ctx.strokeStyle = liv.stripe;
  ctx.lineWidth = Math.max(1, 1.8 * u);
  ctx.strokeRect(-49 * u, -24 * u, 15 * u, 19 * u);
  ctx.strokeRect(34 * u, -24 * u, 15 * u, 19 * u);

  // Narrow tapered central torpedo chassis + sidepods
  ctx.fillStyle = liv.body;
  ctx.strokeStyle = '#141820';
  ctx.lineWidth = Math.max(1.2, 2.1 * u);
  ctx.beginPath();
  ctx.moveTo(-17 * u, -10 * u);
  ctx.lineTo(-22 * u, -28 * u);
  ctx.lineTo(-14 * u + roofShift * 0.5, -42 * u);
  ctx.lineTo(14 * u + roofShift * 0.5, -42 * u);
  ctx.lineTo(22 * u, -28 * u);
  ctx.lineTo(17 * u, -10 * u);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Airbox intake & visible driver helmet in open cockpit!
  ctx.fillStyle = liv.stripe;
  ctx.beginPath();
  ctx.moveTo(-8 * u + roofShift * 0.6, -38 * u);
  ctx.lineTo(-5 * u + roofShift, -54 * u);
  ctx.lineTo(5 * u + roofShift, -54 * u);
  ctx.lineTo(8 * u + roofShift * 0.6, -38 * u);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Driver helmet + visor
  ctx.fillStyle = '#f2b438';
  ctx.beginPath();
  ctx.arc(roofShift * 0.85, -44 * u, 6.2 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // High narrow dual-plane rear wing
  ctx.fillStyle = liv.trim;
  ctx.fillRect(-3.5 * u, -57 * u, 7 * u, 24 * u);
  ctx.fillStyle = liv.stripe;
  drawRoundedRect(ctx, -35 * u, -62 * u, 70 * u, 9.5 * u, 2 * u);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = liv.body;
  ctx.fillRect(-38 * u, -65 * u, 5 * u, 18 * u);
  ctx.fillRect(33 * u, -65 * u, 5 * u, 18 * u);

  // Center gearbox exhaust & flashing central rain/brake light
  ctx.fillStyle = liv.trim;
  drawRoundedRect(ctx, -12 * u, -16 * u, 24 * u, 8 * u, 2 * u);
  ctx.fill();
  drawExhaustGlow(ctx, 0, -14 * u, 4.5 * u, boost);
  drawBrakeLamp(ctx, 0, -21 * u, 9 * u, 6 * u, Math.max(braking, 0.35), false);
}

export function drawCarRearView(ctx, opts) {
  const {
    x,
    y,
    scale,
    spec,
    steer = 0,
    slipAngle = 0,
    braking = 0,
    boost = 0,
    roll = 0,
    bounce = 0,
    wetReflection = false,
    tag = '',
  } = opts;

  if (scale < 0.04) return;
  const u = scale * 1.48;
  const yawShift = Math.max(-1, Math.min(1, slipAngle * 2.1 + steer * 0.28));

  // Rain-slick inverted mirror reflection on wet circuits
  if (wetReflection && scale > 0.14) {
    ctx.save();
    ctx.translate(x, y + 3 * u);
    ctx.scale(1, -0.45);
    ctx.globalAlpha = 0.24;
    ctx.fillStyle = spec.livery.body;
    drawRoundedRect(ctx, -42 * u, -42 * u, 84 * u, 40 * u, 8 * u);
    ctx.fill();
    if (braking > 0.1) {
      ctx.fillStyle = '#ff3828';
      ctx.fillRect(-34 * u, -28 * u, 18 * u, 10 * u);
      ctx.fillRect(16 * u, -28 * u, 18 * u, 10 * u);
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(x, y + bounce * u);

  // Grounded soft contact shadow directly under tires & chassis
  ctx.fillStyle = 'rgba(8, 12, 18, 0.56)';
  ctx.beginPath();
  ctx.ellipse(yawShift * 4 * u, -2 * u, 52 * u, 10.5 * u, 0, 0, Math.PI * 2);
  ctx.fill();

  // Chassis body roll + slight drift rotation
  const tilt = roll * 0.12 - slipAngle * 0.14;
  ctx.rotate(tilt);

  // Slight pitch squash under heavy braking
  if (braking > 0.2) {
    ctx.scale(1 + braking * 0.02, 1 - braking * 0.035);
  }

  const sil = spec.silhouette;
  if (sil === 'prototype') {
    drawPrototypeBody(ctx, u, spec.livery, yawShift, braking, boost);
  } else if (sil === 'muscle') {
    drawMuscleBody(ctx, u, spec.livery, yawShift, braking, boost);
  } else if (sil === 'formula') {
    drawFormulaBody(ctx, u, spec.livery, yawShift, braking, boost);
  } else {
    drawFastbackBody(ctx, u, spec.livery, yawShift, braking, boost);
  }

  // Subtle top position tag for close rival cars (tiny crisp motorsport badge, off the player's car)
  if (tag && scale > 0.24 && scale < 1.15) {
    ctx.rotate(-tilt);
    ctx.font = `700 ${Math.max(10, Math.round(11 * Math.min(1.2, scale)))}px "Trebuchet MS", sans-serif`;
    const tw = ctx.measureText(tag).width + 10;
    const th = 16;
    const ty = -72 * u - 10;
    ctx.fillStyle = 'rgba(13, 18, 28, 0.78)';
    drawRoundedRect(ctx, -tw * 0.5, ty, tw, th, 4);
    ctx.fill();
    ctx.strokeStyle = spec.livery.stripe;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#f6eedc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag, 0, ty + th * 0.52);
  }

  ctx.restore();
}

export function drawCarSilhouette(ctx, spec, w, h) {
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w * 0.5, h * 0.84);
  drawCarRearView(ctx, {
    x: 0,
    y: 0,
    scale: Math.min(w / 170, h / 115),
    spec,
    steer: 0.22,
    slipAngle: 0.1,
    braking: 0.2,
    boost: 0,
  });
  ctx.restore();
}
