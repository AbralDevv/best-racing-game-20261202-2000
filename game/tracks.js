// Closed-loop 3D spline track catalog, corner brake-zone classification, and roadside landmark layout.

const TRACK_SPECS = [
  {
    id: 'caldera',
    name: 'Caldera Headland',
    subtitle: 'Coastal Dusk · Viaduct & Lighthouse Hairpin',
    weather: 'dusk',
    weatherLabel: 'GOLDEN DUSK',
    surfaceGrip: 1.0,
    laps: 3,
    roadHalfWidth: 7.4,
    segmentCount: 320,
    difficulty: 'Balanced Technical',
    description: 'Sweeping sea cliffs, stone viaduct crest, and a plunging coastal hairpin that heavily rewards early braking.',
    palette: {
      skyTop: '#192a4a',
      skyMid: '#5c4b6e',
      skyHorizon: '#f4a25e',
      sunCore: '#fff6cc',
      sunGlow: 'rgba(255, 204, 114, 0.56)',
      seaDeep: '#15506d',
      seaNear: '#1f7490',
      mountainFar: '#393f5d',
      mountainNear: '#7d4d42',
      grassLight: '#4f7344',
      grassDark: '#44653b',
      vergeLight: '#a9825c',
      vergeDark: '#926f4d',
      roadLight: '#343b46',
      roadDark: '#2d333d',
      kerbA: '#d93829',
      kerbB: '#f6eedc',
      lane: 'rgba(246, 238, 220, 0.58)',
      barrier: '#dfd5c5',
      fogColor: 'rgba(242, 165, 104, 0.20)',
      accent: '#f2b438',
    },
    // Memorable asymmetric Sea-Claw closed loop (~1.32 km): harbour finish straight, coastal sweep, viaduct climb, lighthouse hairpin, pine S-bends.
    controlPoints: [
      [0, 0, 4, 1.12, 'Harbour Finish Straight'],
      [0, -138, 5, 1.06, 'Marina Bend Entry'],
      [48, -242, 13, 1.0, 'Cliffside Sweeper'],
      [148, -274, 21, 0.98, 'Stone Viaduct Crest'],
      [256, -240, 18, 1.0, 'Beacon Ridge'],
      [308, -152, 8, 1.02, 'Lighthouse Approach'],
      [262, -98, 2, 1.08, 'Lighthouse Hairpin'],
      [186, -142, 6, 1.0, 'Terrace Exit'],
      [170, -64, 12, 0.98, 'Cypress Chicane Left'],
      [228, 22, 15, 0.98, 'Cypress Chicane Right'],
      [182, 118, 9, 1.02, 'Breakwater Bend'],
      [82, 154, 5, 1.06, 'Harbour Final Sweep'],
      [12, 108, 4, 1.10, 'Finish Gantry Approach'],
    ],
  },
  {
    id: 'redrock',
    name: 'Redrock Switchback',
    subtitle: 'Canyon Mesa · Sandstone Arches & Needle Hairpins',
    weather: 'canyon',
    weatherLabel: 'CANYON SUN',
    surfaceGrip: 0.93,
    laps: 3,
    roadHalfWidth: 7.0,
    segmentCount: 320,
    difficulty: 'High-Elevation Hairpins',
    description: 'Dusty terracotta asphalt threading natural canyon arches and tight double-apex switchbacks.',
    palette: {
      skyTop: '#246696',
      skyMid: '#5ea1c4',
      skyHorizon: '#f2d09c',
      sunCore: '#fff9de',
      sunGlow: 'rgba(255, 228, 155, 0.48)',
      seaDeep: '#9c4c2f',
      seaNear: '#b9643d',
      mountainFar: '#944a38',
      mountainNear: '#b55436',
      grassLight: '#c47b49',
      grassDark: '#b06a3c',
      vergeLight: '#d79b65',
      vergeDark: '#c58954',
      roadLight: '#3c3735',
      roadDark: '#332f2e',
      kerbA: '#e07a24',
      kerbB: '#f7ead2',
      lane: 'rgba(248, 225, 178, 0.62)',
      barrier: '#e3cdb0',
      fogColor: 'rgba(235, 178, 118, 0.18)',
      accent: '#e07a24',
    },
    // Memorable Scorpion-Tail closed loop (~1.26 km): canyon sprint, natural arch, banked mesa bowl, twin switchbacks.
    controlPoints: [
      [0, 0, 8, 1.10, 'Canyon Finish Straight'],
      [0, -132, 10, 1.04, 'Red Arch Run'],
      [-68, -228, 21, 0.96, 'Sandstone Arch'],
      [-178, -256, 28, 1.0, 'High Mesa Bowl'],
      [-264, -190, 26, 0.98, 'Scorpion Rim'],
      [-232, -104, 15, 1.02, 'Upper Needle Hairpin'],
      [-136, -120, 13, 0.96, 'Gorge Traverse'],
      [-110, -48, 7, 1.04, 'Lower Needle Hairpin'],
      [-202, 20, 4, 1.0, 'Dry Wash Bend'],
      [-164, 118, 8, 1.0, 'Dusty S-Curve'],
      [-60, 148, 10, 1.04, 'Mesa Slingshot'],
      [-10, 98, 9, 1.08, 'Canyon Finish Approach'],
    ],
  },
  {
    id: 'glasswater',
    name: 'Glasswater Docks',
    subtitle: 'Twilight Rain · Wet Reflections & Harbour Cranes',
    weather: 'rain',
    weatherLabel: 'TWILIGHT RAIN',
    surfaceGrip: 0.81,
    laps: 3,
    roadHalfWidth: 7.3,
    segmentCount: 320,
    difficulty: 'Slick Wet Braking',
    description: 'Rain-soaked harbour expressway under glowing amber cranes; lower tire grip doubles the early-braking payoff.',
    palette: {
      skyTop: '#0d1729',
      skyMid: '#1b314d',
      skyHorizon: '#3c5d78',
      sunCore: '#d8ebf8',
      sunGlow: 'rgba(130, 196, 232, 0.25)',
      seaDeep: '#0c1d2e',
      seaNear: '#153147',
      mountainFar: '#162538',
      mountainNear: '#20354b',
      grassLight: '#243546',
      grassDark: '#1d2c3b',
      vergeLight: '#36495c',
      vergeDark: '#2c3d4d',
      roadLight: '#212a36',
      roadDark: '#1b232e',
      kerbA: '#f2ad2e',
      kerbB: '#d8e6f2',
      lane: 'rgba(182, 224, 250, 0.56)',
      barrier: '#7e9ab3',
      fogColor: 'rgba(42, 74, 104, 0.24)',
      accent: '#4bc5e8',
    },
    // Memorable Harbour-Anchor closed loop (~1.30 km): port straight, slipway chicane, suspension deck, tidal hairpin.
    controlPoints: [
      [0, 0, 3, 1.12, 'Pier 9 Finish Straight'],
      [0, -142, 4, 1.05, 'Crane Row'],
      [74, -234, 11, 0.96, 'Slipway Chicane Entry'],
      [164, -196, 16, 0.96, 'Suspension Bridge Climb'],
      [242, -252, 18, 1.0, 'North Breakwater'],
      [310, -162, 10, 1.02, 'East Crane Sweep'],
      [264, -52, 4, 1.05, 'Tidal Hairpin'],
      [172, -78, 5, 0.98, 'Drydock S-Bend'],
      [136, 22, 6, 1.0, 'Floodlight Bend'],
      [178, 116, 5, 1.02, 'South Quay Hairpin'],
      [72, 152, 3, 1.06, 'Beacon Straight'],
      [10, 102, 3, 1.10, 'Pier 9 Approach'],
    ],
  },
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (
    (2 * p1) +
    (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

function wrapAngle(a) {
  let v = a;
  while (v > Math.PI) v -= Math.PI * 2;
  while (v < -Math.PI) v += Math.PI * 2;
  return v;
}

export function getTrackCatalog() {
  return TRACK_SPECS;
}

export function getTrackSpecById(trackId) {
  return TRACK_SPECS.find((t) => t.id === trackId) || TRACK_SPECS[0];
}

export function buildCornerZones(segments, surfaceGrip) {
  const n = segments.length;
  const rawZones = [];
  let inCorner = false;
  let startIdx = 0;

  for (let i = 0; i < n; i++) {
    const absK = Math.abs(segments[i].curvature);
    if (!inCorner && absK > 0.0046) {
      inCorner = true;
      startIdx = i;
    } else if (inCorner && absK <= 0.0034) {
      if (i - startIdx >= 5) {
        rawZones.push({ start: startIdx, end: i - 1 });
      }
      inCorner = false;
    }
  }
  if (inCorner && n - startIdx >= 5) {
    rawZones.push({ start: startIdx, end: n - 1 });
  }

  const corners = [];
  for (let idx = 0; idx < rawZones.length; idx++) {
    const z = rawZones[idx];
    let peakIdx = z.start;
    let peakAbs = 0;
    let signedSum = 0;
    for (let i = z.start; i <= z.end; i++) {
      const k = segments[i].curvature;
      signedSum += k;
      if (Math.abs(k) > peakAbs) {
        peakAbs = Math.abs(k);
        peakIdx = i;
      }
    }
    const dir = signedSum >= 0 ? 1 : -1;
    const severity = peakAbs > 0.0115 ? 'HAIRPIN' : peakAbs > 0.0076 ? 'TIGHT' : 'SWEEPER';
    const gripScale = 0.85 + 0.15 * surfaceGrip;
    const targetSpeedKmh = Math.round(
      Math.max(105, Math.min(208, (242 - peakAbs * 8200) * gripScale))
    );
    const brakeStart = (z.start - 20 + n) % n;
    const corner = {
      index: idx,
      name: segments[peakIdx].zoneName,
      dir,
      severity,
      start: z.start,
      apex: peakIdx,
      end: z.end,
      brakeStart,
      peakCurvature: peakAbs,
      targetSpeedKmh,
    };
    corners.push(corner);

    // Stamp brake approach, apex zone, and warning boards onto segments.
    const approachLen = severity === 'HAIRPIN' ? 22 : severity === 'TIGHT' ? 16 : 11;
    for (let b = 1; b <= approachLen; b++) {
      const si = (z.start - b + n) % n;
      if (si > 6 && si < n - 8) {
        segments[si].brakeZone = corner;
        segments[si].distToApexSegs = ((peakIdx - si) + n) % n;
      }
    }
    for (let i = z.start; i <= z.end; i++) {
      segments[i].cornerZone = corner;
      segments[i].apexDist = Math.abs(i - peakIdx);
      segments[i].isApexCore = Math.abs(i - peakIdx) <= 3;
      segments[i].kerbSide = dir; // inside kerb glows sharper
    }
  }

  return corners;
}

function populateTracksideProps(track) {
  const { segments, corners, spec } = track;
  const n = segments.length;

  // Place braking distance boards (150m, 100m, 50m) & outside turn chevrons
  for (const corner of corners) {
    if (corner.severity === 'SWEEPER') continue;
    const outerSide = -corner.dir;
    const boards = [
      { offset: 16, label: '150' },
      { offset: 11, label: '100' },
      { offset: 6, label: '50' },
    ];
    for (const bd of boards) {
      const si = (corner.start - bd.offset + n) % n;
      if (si <= 6 || si >= n - 10) continue;
      segments[si].props.push({
        kind: 'brakeBoard',
        side: outerSide,
        offset: 1.62,
        label: bd.label,
        scale: 0.92,
      });
    }
    for (let i = corner.start; i <= corner.end; i += 3) {
      segments[i].props.push({
        kind: 'chevron',
        side: outerSide,
        offset: 1.44,
        dir: corner.dir,
        scale: 0.95,
      });
    }
  }

  // Biome-specific atmospheric landmarks & roadside rhythm objects
  for (let i = 0; i < n; i++) {
    const seg = segments[i];
    if (i === 0) {
      seg.hasFinishGantry = true;
      continue;
    }
    if (i === n - 4) {
      seg.props.push({ kind: 'marshalStand', side: -1, offset: 1.54, scale: 1.1 });
    }
    if (i === 7 || i === n - 12) {
      seg.props.push({ kind: 'grandstand', side: 1, offset: 3.1, scale: 1.35 });
    }
    if (spec.id === 'caldera') {
      if (i === 130 || i === 290) {
        seg.props.push({ kind: 'lighthouse', side: -1, offset: 2.75, scale: 1.75 });
      }
      if (i % 16 === 4 && i > 10 && i < n - 12) {
        seg.props.push({ kind: 'sailboat', side: -1, offset: 4.1 + (i % 3) * 0.9, scale: 1.25 });
      }
      if (i >= 54 && i <= 92 && i % 4 === 0) {
        seg.props.push({ kind: 'viaductPillar', side: -1, offset: 1.32, scale: 1.0 });
        seg.props.push({ kind: 'viaductPillar', side: 1, offset: 1.32, scale: 1.0 });
      } else if (i % 5 === 0 && i > 10 && i < n - 12) {
        seg.props.push({ kind: 'cypress', side: 1, offset: 1.78 + (i % 3) * 0.48, scale: 1.12 });
        if (i % 10 === 0) {
          seg.props.push({ kind: 'villa', side: 1, offset: 3.15, scale: 1.4 });
        }
        seg.props.push({ kind: 'bollards', side: -1, offset: 1.36, scale: 0.9 });
      }
    } else if (spec.id === 'redrock') {
      if (i === 52 || i === 216 || i === 298) {
        seg.hasStoneArch = true;
      }
      if (i % 5 === 0 && i > 8 && i < n - 12) {
        const side = i % 10 === 0 ? -1 : 1;
        seg.props.push({ kind: 'mesaSpire', side, offset: 2.4 + (i % 3) * 0.5, scale: 1.55 });
        seg.props.push({ kind: 'cactus', side: -side, offset: 1.82, scale: 1.0 });
      }
    } else if (spec.id === 'glasswater') {
      if (i % 14 === 5 && i > 10 && i < n - 12) {
        seg.props.push({ kind: 'harbourCrane', side: -1, offset: 2.7, scale: 1.75 });
      }
      if (i % 4 === 0 && i > 6 && i < n - 10) {
        seg.props.push({ kind: 'lampPost', side: 1, offset: 1.46, scale: 1.1 });
        if (i % 8 === 0) {
          seg.props.push({ kind: 'lampPost', side: -1, offset: 1.46, scale: 1.1 });
        }
      }
      if (i >= 70 && i <= 108 && i % 5 === 0) {
        seg.props.push({ kind: 'bridgeTower', side: -1, offset: 1.42, scale: 1.25 });
        seg.props.push({ kind: 'bridgeTower', side: 1, offset: 1.42, scale: 1.25 });
      }
    }
  }
}

export function buildTrackGeometry(trackId) {
  const spec = getTrackSpecById(trackId);
  const pts = spec.controlPoints;
  const m = pts.length;

  // Oversample closed Catmull-Rom spline first, then resample at uniform arc length.
  const dense = [];
  const subSteps = 32;
  for (let i = 0; i < m; i++) {
    const p0 = pts[(i - 1 + m) % m];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % m];
    const p3 = pts[(i + 2) % m];
    for (let s = 0; s < subSteps; s++) {
      const t = s / subSteps;
      dense.push({
        x: catmullRom(p0[0], p1[0], p2[0], p3[0], t),
        z: catmullRom(p0[1], p1[1], p2[1], p3[1], t),
        y: catmullRom(p0[2], p1[2], p2[2], p3[2], t),
        wScale: catmullRom(p0[3], p1[3], p2[3], p3[3], t),
        zoneName: t < 0.5 ? p1[4] : p2[4],
      });
    }
  }

  const cumDist = [0];
  let totalLen = 0;
  for (let i = 1; i <= dense.length; i++) {
    const a = dense[i - 1];
    const b = dense[i % dense.length];
    totalLen += Math.hypot(b.x - a.x, b.z - a.z);
    cumDist.push(totalLen);
  }

  const segCount = spec.segmentCount;
  const segLen = totalLen / segCount;
  const segments = [];
  let cursor = 0;

  for (let i = 0; i < segCount; i++) {
    const targetD = i * segLen;
    while (cursor < dense.length - 1 && cumDist[cursor + 1] < targetD) {
      cursor++;
    }
    const d0 = cumDist[cursor];
    const d1 = cumDist[cursor + 1];
    const f = d1 > d0 ? (targetD - d0) / (d1 - d0) : 0;
    const a = dense[cursor];
    const b = dense[(cursor + 1) % dense.length];
    segments.push({
      index: i,
      s: targetD,
      x: a.x + (b.x - a.x) * f,
      z: a.z + (b.z - a.z) * f,
      y: a.y + (b.y - a.y) * f,
      halfWidth: spec.roadHalfWidth * Math.max(0.9, Math.min(1.18, a.wScale + (b.wScale - a.wScale) * f)),
      zoneName: a.zoneName,
      heading: 0,
      curvature: 0,
      slope: 0,
      bank: 0,
      brakeZone: null,
      cornerZone: null,
      distToApexSegs: 999,
      apexDist: 999,
      isApexCore: false,
      kerbSide: 0,
      hasFinishGantry: false,
      hasStoneArch: false,
      props: [],
    });
  }

  // Compute headings, smoothed curvature, slopes, and minimap bounding box.
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < segCount; i++) {
    const prev = segments[(i - 1 + segCount) % segCount];
    const next = segments[(i + 1) % segCount];
    const seg = segments[i];
    seg.heading = Math.atan2(next.x - prev.x, -(next.z - prev.z));
    seg.slope = (next.y - prev.y) / (2 * segLen);
    if (seg.x < minX) minX = seg.x;
    if (seg.x > maxX) maxX = seg.x;
    if (seg.z < minZ) minZ = seg.z;
    if (seg.z > maxZ) maxZ = seg.z;
  }

  const rawCurv = new Float64Array(segCount);
  for (let i = 0; i < segCount; i++) {
    const prev = segments[(i - 1 + segCount) % segCount];
    const next = segments[(i + 1) % segCount];
    rawCurv[i] = wrapAngle(next.heading - prev.heading) / (2 * segLen);
  }
  for (let i = 0; i < segCount; i++) {
    const c =
      (rawCurv[(i - 2 + segCount) % segCount] +
        2 * rawCurv[(i - 1 + segCount) % segCount] +
        3 * rawCurv[i] +
        2 * rawCurv[(i + 1) % segCount] +
        rawCurv[(i + 2) % segCount]) / 9;
    segments[i].curvature = c;
    segments[i].bank = Math.max(-0.16, Math.min(0.16, -c * 14));
  }

  const corners = buildCornerZones(segments, spec.surfaceGrip);

  const track = {
    id: spec.id,
    spec,
    segments,
    corners,
    segCount,
    segLen,
    totalLength: totalLen,
    bounds: {
      minX,
      maxX,
      minZ,
      maxZ,
      width: Math.max(1, maxX - minX),
      height: Math.max(1, maxZ - minZ),
    },
  };

  populateTracksideProps(track);
  return track;
}

export function sampleTrackAt(track, distanceMeters) {
  const total = track.totalLength;
  const wrapped = ((distanceMeters % total) + total) % total;
  const segFloat = wrapped / track.segLen;
  const idx0 = Math.floor(segFloat) % track.segCount;
  const idx1 = (idx0 + 1) % track.segCount;
  const t = segFloat - Math.floor(segFloat);
  const a = track.segments[idx0];
  const b = track.segments[idx1];
  return {
    index: idx0,
    segFloat,
    wrappedDistance: wrapped,
    x: a.x + (b.x - a.x) * t,
    z: a.z + (b.z - a.z) * t,
    y: a.y + (b.y - a.y) * t,
    curvature: a.curvature + (b.curvature - a.curvature) * t,
    slope: a.slope + (b.slope - a.slope) * t,
    bank: a.bank + (b.bank - a.bank) * t,
    halfWidth: a.halfWidth + (b.halfWidth - a.halfWidth) * t,
    heading: a.heading + wrapAngle(b.heading - a.heading) * t,
    segment: a,
  };
}
