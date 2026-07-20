import * as THREE from "three";
import { cuspPartsFor, toothKind, type ToothKind } from "./types";

/**
 * Procedural anatomical tooth factory — clinical crown reconstruction style.
 *
 * Canonical build space (before arch placement):
 *   +Y = occlusal, -Y = apical (root)
 *   +Z = buccal/labial, -Z = lingual/palatal
 *   +X * mesialSign = mesial
 * Upper teeth are rotated 180° about Z after sculpting so their crowns hang
 * downward and roots point up — matching real occlusion. Rotation (not a
 * mirror) preserves triangle winding/normals; mesial is pre-compensated.
 *
 * Realism layers on top of the base anatomy:
 *  - defined cusp tips + triangular / oblique ridges on posteriors
 *  - mamelons, cingulum, marginal ridges on anteriors
 *  - deterministic per-tooth variation seeded by FDI
 *  - multi-octave micro-relief, perikymata, cervical imbrication lines
 *  - curved occlusal plane (curve of Spee) in the arch
 */

// ---------------------------------------------------------------------------
// Deterministic pseudo-random helpers (stable across renders / SSR-safe)
// ---------------------------------------------------------------------------

/** Uniform 0..1 hash from an FDI number + salt. */
export function seeded(fdi: number, salt: number): number {
  const x = Math.sin(fdi * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Smooth signed band-limited noise (-1..1), cheap trig lattice. */
function snoise(x: number, y: number, z: number): number {
  return (
    Math.sin(x * 5.13 + y * 3.71) *
    Math.sin(y * 4.73 + z * 5.91) *
    Math.sin(z * 4.31 + x * 6.13)
  );
}

/** Multi-octave micro relief (-1..1). */
function microRelief(x: number, y: number, z: number): number {
  return (
    0.5 * snoise(x * 3.1, y * 2.9, z * 3.3) +
    0.28 * snoise(x * 7.3, y * 7.1, z * 7.7) +
    0.14 * snoise(x * 15.2, y * 14.1, z * 16.3) +
    0.08 * snoise(x * 28.4, y * 26.1, z * 30.2)
  );
}

/** Distance from point to segment AB in 2D (planform). */
function distToSegment2(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz || 1e-8;
  let t = ((px - ax) * dx + (pz - az) * dz) / len2;
  t = Math.min(1, Math.max(0, t));
  const qx = ax + t * dx - px;
  const qz = az + t * dz - pz;
  return qx * qx + qz * qz;
}

// ---------------------------------------------------------------------------
// Metrics
// ---------------------------------------------------------------------------

export type ToothMetrics = {
  crownW: number; // mesiodistal
  crownD: number; // buccolingual
  crownH: number;
  rootH: number;
  rootW: number;
};

export function toothMetrics(kind: ToothKind, fdi: number): ToothMetrics {
  const pos = fdi % 10;
  const upper = fdi < 30;
  switch (kind) {
    case "incisor":
      if (upper) {
        // Central wider & taller; lateral narrower with similar depth.
        return pos === 1
          ? { crownW: 0.62, crownD: 0.4, crownH: 0.88, rootH: 0.94, rootW: 0.23 }
          : { crownW: 0.48, crownD: 0.37, crownH: 0.78, rootH: 0.88, rootW: 0.2 };
      }
      return pos === 1
        ? { crownW: 0.4, crownD: 0.34, crownH: 0.74, rootH: 0.86, rootW: 0.16 }
        : { crownW: 0.44, crownD: 0.36, crownH: 0.76, rootH: 0.88, rootW: 0.17 };
    case "canine":
      return upper
        ? { crownW: 0.54, crownD: 0.48, crownH: 0.86, rootH: 1.12, rootW: 0.25 }
        : { crownW: 0.49, crownD: 0.44, crownH: 0.8, rootH: 1.05, rootW: 0.23 };
    case "premolar":
      return upper
        ? { crownW: 0.5, crownD: 0.62, crownH: 0.7, rootH: 0.94, rootW: 0.25 }
        : { crownW: 0.5, crownD: 0.56, crownH: 0.68, rootH: 0.94, rootW: 0.25 };
    default: {
      // First molar largest; wisdom teeth smaller / shorter roots.
      const w = pos === 6 ? 0.82 : pos === 7 ? 0.74 : 0.62;
      return {
        crownW: w,
        crownD: upper ? w * 0.98 : w * 0.92,
        crownH: pos === 8 ? 0.58 : 0.66,
        rootH: pos === 8 ? 0.7 : 0.94,
        rootW: pos === 6 ? 0.34 : 0.3,
      };
    }
  }
}

function smoothstep(a: number, b: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function gauss(d2: number, r: number) {
  return Math.exp(-d2 / (2 * r * r));
}

type Cusp = { x: number; z: number; h: number; r: number };

/**
 * Anatomical cusp profile: broad shoulders + defined tip
 * (clinical crown look, not a soft blob).
 */
function anatomicalCuspBump(d2: number, h: number, r: number): number {
  const soft = gauss(d2, r * 1.05);
  const tip = Math.pow(Math.max(0, 1 - d2 / (r * r * 1.85)), 2.4);
  return h * (0.42 * soft + 0.58 * tip);
}

/** Raised triangular / transverse ridge along a planform segment. */
function ridgeBump(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  h: number,
  width: number,
): number {
  const d2 = distToSegment2(px, pz, ax, az, bx, bz);
  return h * gauss(d2, width);
}

function cuspLayout(kind: ToothKind, fdi: number, upper: boolean): { cusps: Cusp[]; fossae: Cusp[] } {
  const pos = fdi % 10;
  if (kind === "molar") {
    const s = pos === 8 ? 0.72 : pos === 7 ? 0.9 : 1;
    if (upper) {
      // ML (Carabelli-adjacent) tallest; MB next; classic rhomboid crown.
      return {
        cusps: [
          { x: 0.46, z: 0.42, h: 0.135 * s, r: 0.38 },
          { x: -0.44, z: 0.4, h: 0.118 * s, r: 0.36 },
          { x: 0.42, z: -0.44, h: 0.148 * s, r: 0.4 },
          { x: -0.4, z: -0.38, h: 0.105 * s, r: 0.34 },
        ],
        fossae: [
          { x: 0.02, z: 0.02, h: 0.095, r: 0.22 },
          { x: 0.28, z: 0.22, h: 0.035, r: 0.12 },
          { x: -0.26, z: -0.18, h: 0.03, r: 0.11 },
        ],
      };
    }
    // Lower molar: rectangular, 4–5 cusps; MB/ML dominant on first molar.
    const cusps: Cusp[] = [
      { x: 0.46, z: 0.4, h: 0.128 * s, r: 0.36 },
      { x: -0.42, z: 0.4, h: 0.112 * s, r: 0.34 },
      { x: 0.46, z: -0.4, h: 0.132 * s, r: 0.36 },
      { x: -0.42, z: -0.4, h: 0.118 * s, r: 0.34 },
    ];
    if (pos === 6) cusps.push({ x: -0.66, z: 0.04, h: 0.085 * s, r: 0.3 });
    return {
      cusps,
      fossae: [
        { x: 0, z: 0, h: 0.088, r: 0.2 },
        { x: 0.22, z: 0.18, h: 0.028, r: 0.1 },
        { x: -0.2, z: -0.16, h: 0.026, r: 0.1 },
      ],
    };
  }
  if (kind === "premolar") {
    const lowerFirst = !upper && pos === 4;
    return {
      cusps: [
        { x: 0, z: 0.46, h: 0.105, r: 0.42 },
        { x: 0, z: -0.44, h: lowerFirst ? 0.048 : 0.078, r: 0.4 },
      ],
      fossae: [
        { x: 0, z: 0.02, h: 0.062, r: 0.18 },
        { x: 0.32, z: 0, h: 0.022, r: 0.1 },
        { x: -0.32, z: 0, h: 0.022, r: 0.1 },
      ],
    };
  }
  if (kind === "canine") {
    return { cusps: [{ x: 0.02, z: 0.08, h: 0.072, r: 0.55 }], fossae: [] };
  }
  return { cusps: [], fossae: [] };
}

export type CuspPlanform = { id: string; x: number; z: number; r: number; pickR: number };

/**
 * Named cusp centers in normalized crown planform coordinates (canonical
 * space, before the ×mesialSign flip). Aligned with cuspPartsFor order.
 */
export function cuspPlanformFor(fdi: number): CuspPlanform[] {
  const kind = toothKind(fdi);
  const upper = fdi < 30;
  const ids = cuspPartsFor(fdi);
  if (!ids.length) return [];
  const { cusps } = cuspLayout(kind, fdi, upper);
  return ids.map((id, i) => ({
    id,
    x: cusps[i]?.x ?? 0,
    z: cusps[i]?.z ?? 0,
    r: cusps[i]?.r ?? 0.3,
    /** Generous planform pick radius — wider than the visual cusp for easier selection. */
    pickR: (cusps[i]?.r ?? 0.3) * 0.72 + 0.22,
  }));
}

/**
 * Anatomically-sculpted crown with a `surfaceId` vertex attribute
 * (0=occlusal/incisal, 1=buccal, 2=lingual, 3=mesial, 4=distal).
 */
export function createToothGeometry(
  kind: ToothKind,
  fdi: number,
  upper: boolean,
  mesialSign: number,
): THREE.BufferGeometry {
  const m = toothMetrics(kind, fdi);
  // In canonical space uppers are later rotated 180° about Z (x → -x),
  // so sculpt with the mesial direction pre-flipped.
  const ms = upper ? -mesialSign : mesialSign;
  const toothPos = fdi % 10;

  // Higher tessellation for crisp cusps / mamelons without LOD assets.
  const segs = kind === "molar" ? 80 : kind === "premolar" ? 64 : 56;
  const geo = new THREE.SphereGeometry(1, segs, segs);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const surface = new Float32Array(pos.count);
  const { cusps, fossae } = cuspLayout(kind, fdi, upper);

  const widthJitter = 0.985 + 0.04 * seeded(fdi, 2);
  const heightJitter = 0.992 + 0.03 * seeded(fdi, 3);
  const periPhase = seeded(fdi, 1) * Math.PI * 2;
  const reliefSeed = seeded(fdi, 6) * 10;

  const W = m.crownW * 0.5 * widthJitter;
  const D = m.crownD * 0.5 * widthJitter;
  const H = m.crownH * 0.5 * heightJitter;
  // Squarer posteriors; anteriors stay more ovoid / labiolingually thin.
  const seExp = kind === "molar" ? 2.85 : kind === "premolar" ? 2.35 : 1.88;

  for (let i = 0; i < pos.count; i++) {
    const x0 = pos.getX(i);
    const y0 = pos.getY(i);
    const z0 = pos.getZ(i);
    const height01 = (y0 + 1) * 0.5;

    const radial = Math.hypot(x0, z0);
    const cx = radial > 1e-6 ? x0 / radial : 0;
    const cz = radial > 1e-6 ? z0 / radial : 0;

    // Superellipse planform (rhomboid molars, oval anteriors).
    const se =
      radial > 1e-6
        ? Math.pow(Math.pow(Math.abs(cx), seExp) + Math.pow(Math.abs(cz), seExp), -1 / seExp)
        : 1;

    // Emergence: cervical constriction → height of contour → occlusal taper.
    const neck = 0.55 + 0.45 * smoothstep(0, 0.5, height01);
    const bulge =
      1 +
      (kind === "molar" ? 0.14 : kind === "premolar" ? 0.11 : 0.09) *
        Math.sin(Math.PI * Math.min(1, height01 * 1.05));
    let taper = 1;
    if (kind === "molar" || kind === "premolar") taper = 1 - 0.3 * smoothstep(0.62, 1, height01);
    else if (kind === "canine") taper = 1 - 0.24 * smoothstep(0.45, 1, height01);

    const prof = neck * bulge * taper * se;
    let sx = W * prof;
    let sz = D * prof;

    // Cervical collar — slight CEJ flare for root fusion.
    if (height01 < 0.26) {
      const collar = 1 - height01 / 0.26;
      sx *= 1 + 0.06 * collar;
      sz *= 1 + 0.05 * collar;
    }

    // Gingival zenith — facial emergence bulge.
    const zenith = smoothstep(0.06, 0.2, height01) * (1 - smoothstep(0.2, 0.36, height01));
    sx *= 1 + 0.08 * zenith;
    sz *= 1 + (kind === "incisor" || kind === "canine" ? 0.09 : 0.065) * zenith;

    if (kind === "incisor") {
      // Blade-like: thin labiolingually, wider mesiodistally toward the edge.
      sz *= 1 - 0.52 * smoothstep(0.18, 0.94, height01);
      sx *= 1 + 0.16 * smoothstep(0.26, 0.9, height01);
      // Upper central: more rectangular; lateral: slightly more tapered.
      if (upper && toothPos === 2) sx *= 1 - 0.06 * smoothstep(0.55, 0.95, height01);
    } else if (kind === "canine") {
      sz *= 1 - 0.26 * smoothstep(0.32, 0.96, height01);
      sx *= 1 + 0.08 * smoothstep(0.28, 0.88, height01);
    } else if (kind === "molar") {
      // Slight mesiodistal waist at mid-crown (anatomical constriction).
      const waist = 1 - 0.04 * Math.sin(Math.PI * height01);
      sx *= waist;
    }

    let X = x0 * sx;
    let Z = z0 * sz;
    let Y = y0 * H;

    if (kind === "incisor") {
      // Flatten sphere pole into a sharp, nearly straight incisal edge.
      const k = smoothstep(0.52, 0.97, height01);
      if (k > 0 && radial > 1e-5) {
        X = X * (1 - k) + cx * sx * 0.98 * k;
        Z = Z * (1 - k) + cz * sz * (0.55 + 0.2 * (1 - Math.abs(cx))) * k;
      }
      Y *= 1 - 0.16 * smoothstep(0.78, 1, height01);
    } else if (kind === "canine") {
      // Pointed cusp tip with longer distal slope.
      const k = smoothstep(0.55, 0.99, height01);
      if (k > 0 && radial > 1e-5) {
        const tipPull = 0.62 + 0.2 * Math.max(0, cz);
        X = X * (1 - k) + cx * sx * tipPull * k;
        Z = Z * (1 - k) + cz * sz * tipPull * k;
      }
      Y *= 1 - 0.04 * smoothstep(0.72, 1, height01);
    }

    // Planform coordinates for occlusal features.
    const px = X / W;
    const pz = Z / D;
    const occT = smoothstep(0.42, 0.92, height01);

    // Distal corner / slope bias (natural anatomy after planform is known).
    if (kind === "incisor") {
      const distalBias = smoothstep(0.7, 1, -px * ms) * smoothstep(0.85, 1, height01);
      Y -= 0.012 * distalBias * m.crownH;
    } else if (kind === "canine") {
      const distalSlope = smoothstep(0.55, 1, -px * ms) * smoothstep(0.7, 1, height01);
      Y -= 0.018 * distalSlope * m.crownH;
    }

    if (occT > 0 && (cusps.length || fossae.length)) {
      let dy = 0;
      for (const c of cusps) {
        const dx = px - c.x * ms;
        const dz = pz - c.z;
        dy += anatomicalCuspBump(dx * dx + dz * dz, c.h, c.r);
      }
      for (const f of fossae) {
        const dx = px - f.x * ms;
        const dz = pz - f.z;
        dy -= f.h * gauss(dx * dx + dz * dz, f.r);
      }

      if (kind === "molar" && cusps.length >= 4) {
        const mb = cusps[0];
        const db = cusps[1];
        const ml = cusps[2];
        const dl = cusps[3];
        // Triangular ridges cusp → central fossa.
        dy += ridgeBump(px, pz, mb.x * ms, mb.z, 0.05 * ms, 0.04, 0.028, 0.07);
        dy += ridgeBump(px, pz, db.x * ms, db.z, -0.04 * ms, 0.04, 0.024, 0.068);
        dy += ridgeBump(px, pz, ml.x * ms, ml.z, 0.04 * ms, -0.04, 0.03, 0.072);
        dy += ridgeBump(px, pz, dl.x * ms, dl.z, -0.03 * ms, -0.02, 0.022, 0.065);
        if (upper) {
          // Oblique ridge (ML → DB) — hallmark of maxillary molars.
          dy += ridgeBump(px, pz, ml.x * ms, ml.z, db.x * ms, db.z, 0.038, 0.085);
        } else {
          // Transverse ridge tendency on mandibular molars.
          dy += ridgeBump(px, pz, mb.x * ms, mb.z, ml.x * ms, ml.z, 0.02, 0.075);
        }

        const wob =
          0.07 * Math.sin(px * 12 + reliefSeed) + 0.035 * Math.sin(px * 26 - reliefSeed * 0.7);
        // Central developmental groove (mesiodistal) + buccal groove.
        dy -= 0.085 * gauss((pz + wob) * (pz + wob), 0.072);
        dy -= 0.048 * gauss(px * px, 0.085) * (pz > 0.12 ? 1 : 0.12);
        // Supplemental / cross grooves.
        dy -= 0.028 * gauss((px * ms - pz * 0.58) * (px * ms - pz * 0.58), 0.048);
        dy -= 0.028 * gauss((px * ms + pz * 0.58) * (px * ms + pz * 0.58), 0.048);
        dy -= 0.016 * gauss((px * ms * 0.7 + pz) * (px * ms * 0.7 + pz), 0.04);
        // Marginal ridges (mesial / distal).
        const mesEdge = px * ms - 0.78;
        const disEdge = -px * ms - 0.78;
        dy += 0.055 * gauss(mesEdge * mesEdge, 0.1) * (Math.abs(pz) < 0.58 ? 1 : 0.3);
        dy += 0.052 * gauss(disEdge * disEdge, 0.1) * (Math.abs(pz) < 0.58 ? 1 : 0.3);
        // Buccal / lingual groove notches at the outline.
        dy -= 0.026 * gauss((Math.abs(pz) - 0.58) * (Math.abs(pz) - 0.58), 0.038);
        // Light occlusal wear flattening on tips of first molars.
        if (toothPos === 6 || toothPos === 7) {
          for (const c of cusps.slice(0, 4)) {
            const dx = px - c.x * ms;
            const dz = pz - c.z;
            const tip = gauss(dx * dx + dz * dz, 0.12);
            dy -= 0.012 * tip;
          }
        }
      } else if (kind === "premolar" && cusps.length >= 2) {
        const buc = cusps[0];
        const lin = cusps[1];
        dy += ridgeBump(px, pz, buc.x * ms, buc.z, lin.x * ms, lin.z, 0.032, 0.09);
        dy += ridgeBump(px, pz, buc.x * ms, buc.z, 0.35 * ms, 0.02, 0.018, 0.06);
        dy += ridgeBump(px, pz, buc.x * ms, buc.z, -0.35 * ms, 0.02, 0.018, 0.06);
        const wob = 0.055 * Math.sin(px * 11 + reliefSeed);
        dy -= 0.058 * gauss((pz + wob) * (pz + wob), 0.09);
        const edge = Math.abs(px) - 0.68;
        dy += 0.05 * gauss(edge * edge, 0.12);
        dy -= 0.022 * gauss((Math.abs(pz) - 0.5) * (Math.abs(pz) - 0.5), 0.035);
      }
      Y += dy * occT * m.crownH;
    }

    // Interproximal contact facets at the height of contour.
    {
      const proxDist = Math.abs(px) - (kind === "incisor" ? 0.82 : 0.86);
      const contactBand =
        smoothstep(0.28, 0.5, height01) * (1 - smoothstep(0.7, 0.9, height01));
      if (proxDist > 0 && contactBand > 0) {
        const flatten = (kind === "incisor" ? 0.18 : 0.15) * smoothstep(0, 0.2, proxDist) * contactBand;
        X *= 1 - flatten;
      }
    }

    if (kind === "incisor") {
      // Three mamelons + developmental grooves on the facial.
      const mam = smoothstep(0.78, 1, height01);
      Y += 0.032 * Math.cos(px * Math.PI * 3) * mam;
      Y -= 0.01 * Math.pow(Math.cos(px * Math.PI * 1.5), 2) * mam * 0.5;
      if (pz > 0) {
        // Labial developmental depressions between mamelons.
        const faceWin = smoothstep(0.35, 0.75, height01) * (1 - smoothstep(0.88, 1, height01));
        Z -= 0.012 * faceWin * Math.pow(Math.sin(px * Math.PI * 3), 2) * D;
      }
      if (pz < 0) {
        // Lingual fossa + cingulum + marginal ridges.
        const fossaWin = smoothstep(0.28, 0.55, height01) * (1 - smoothstep(0.8, 1, height01));
        Z += 0.11 * fossaWin * gauss(px * px, 0.42) * Math.min(1, -pz * 1.8) * D * 0.35;
        const cingWin = gauss((height01 - 0.14) * (height01 - 0.14), 0.085);
        Z -= 0.078 * cingWin * gauss(px * px, 0.38);
        // Lingual marginal ridges.
        const mr = smoothstep(0.25, 0.7, height01) * (1 - smoothstep(0.85, 1, height01));
        Z -= 0.035 * mr * gauss((Math.abs(px) - 0.55) * (Math.abs(px) - 0.55), 0.12) * D;
      }
    }

    if (kind === "canine") {
      if (pz > 0) {
        // Strong labial ridge (cervico-incisal).
        Z += 0.062 * gauss(px * px, 0.22) * smoothstep(0.12, 0.92, height01);
        // Subtle developmental depressions flanking the ridge.
        Z -= 0.018 * gauss((Math.abs(px) - 0.32) * (Math.abs(px) - 0.32), 0.1) *
          smoothstep(0.25, 0.8, height01);
      } else {
        // Lingual ridge + cingulum.
        Z -= 0.04 * gauss(px * px, 0.2) * smoothstep(0.2, 0.85, height01);
        const cingWin = gauss((height01 - 0.15) * (height01 - 0.15), 0.09);
        Z -= 0.055 * cingWin * gauss(px * px, 0.35);
      }
    }

    // Facial more convex; lingual flatter (posteriors) / fossa already handled.
    if (Z > 0) Z *= kind === "incisor" ? 1.04 : 1.07;
    else if (Z < 0) Z *= kind === "molar" || kind === "premolar" ? 0.96 : 0.98;

    // --- Enamel micro-detail -------------------------------------------------
    const rl = Math.hypot(X, Z) || 1e-6;
    const rx = X / rl;
    const rz = Z / rl;

    const mr = microRelief(px * 1.5 + reliefSeed, height01 * 2.4, pz * 1.5 - reliefSeed);
    const reliefAmp = 0.0028 * (0.2 + 0.8 * smoothstep(0.06, 0.55, height01));
    X += rx * mr * reliefAmp;
    Z += rz * mr * reliefAmp;
    Y += mr * 0.0035;

    // Perikymata: fine horizontal growth lines on facial enamel.
    if (z0 > 0.08) {
      const band = smoothstep(0.08, 0.26, height01) * (1 - smoothstep(0.65, 0.92, height01));
      const per =
        (Math.sin(height01 * 110 + periPhase) * 0.55 + Math.sin(height01 * 48 + periPhase * 1.3) * 0.45) *
        0.0024 *
        band *
        Math.max(0, z0);
      X += rx * per;
      Z += rz * per;
    }

    // Imbrication lines near the cervix (facial).
    if (z0 > 0.15 && height01 < 0.32) {
      const imb = Math.sin(height01 * 160 + periPhase) * 0.0012 * (1 - height01 / 0.32) * z0;
      X += rx * imb;
      Z += rz * imb;
    }

    pos.setXYZ(i, X, Y, Z);

    // Region classification from the pre-sculpt sphere direction.
    const occlusalCut = kind === "molar" || kind === "premolar" ? 0.46 : 0.58;
    let sid: number;
    if (y0 > occlusalCut) sid = 0;
    else if (Math.abs(z0) >= Math.abs(x0)) sid = z0 > 0 ? 1 : 2;
    else sid = x0 * ms > 0 ? 3 : 4;
    surface[i] = sid;
  }

  geo.setAttribute("surfaceId", new THREE.BufferAttribute(surface, 1));
  geo.translate(0, m.crownH * 0.5 + 0.01, 0);
  if (upper) geo.rotateZ(Math.PI);
  geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------------------
// Roots
// ---------------------------------------------------------------------------

type RootOpts = {
  ox?: number;
  oz?: number;
  len: number;
  r0: number;
  flatX?: number;
  flatZ?: number;
  curveX?: number;
  curveZ?: number;
  seed?: number;
};

/**
 * Single root with furcation-aware spread: converges at the CEJ (t=1) and
 * diverges smoothly toward the apex for a natural multi-root transition.
 */
function buildSingleRoot({
  ox = 0,
  oz = 0,
  len,
  r0,
  flatX = 1,
  flatZ = 1,
  curveX = 0,
  curveZ = 0,
  seed = 0,
}: RootOpts) {
  const g = new THREE.CylinderGeometry(1, 1, 1, 32, 24, false);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5; // 0 = apex, 1 = cervix / CEJ
    const diverge = Math.pow(1 - t, 1.65);
    const cervFlare = smoothstep(0.82, 1, t);
    const prof = r0 * (0.38 + 0.62 * Math.pow(t, 0.52)) * (1 + 0.32 * cervFlare);
    const bend = (1 - t) * (1 - t);
    let X = p.getX(i) * prof * flatX;
    let Z = p.getZ(i) * prof * flatZ;
    const ang = Math.atan2(Z, X);
    const rough = 1 + 0.018 * snoise(Math.cos(ang) * 2 + seed, t * 5.5, Math.sin(ang) * 2 - seed);
    X *= rough;
    Z *= rough;
    p.setXYZ(
      i,
      X + ox * diverge + curveX * bend,
      -(1 - t) * len + 0.05 * cervFlare,
      Z + oz * diverge + curveZ * bend,
    );
  }
  g.computeVertexNormals();
  return g;
}

/**
 * Anatomical root complexes (canonical space: roots point −Y).
 * Sub-root build order MUST match rootPartsFor(fdi) in types.ts — the merged
 * geometry carries a `rootId` vertex attribute indexing into that list.
 */
export function createRootGeometry(
  kind: ToothKind,
  fdi: number,
  upper: boolean,
  mesialSign: number,
): THREE.BufferGeometry {
  const m = toothMetrics(kind, fdi);
  const ms = upper ? -mesialSign : mesialSign;
  const pos = fdi % 10;
  const L = m.rootH * (0.95 + 0.1 * seeded(fdi, 8));
  const sd = seeded(fdi, 9) * 6;
  const parts: THREE.BufferGeometry[] = [];

  if (kind === "molar") {
    if (upper) {
      const buccal = 0.17;
      parts.push(buildSingleRoot({ ox: buccal * ms, oz: 0.12, len: L * 0.96, r0: m.rootW * 0.44, curveX: -0.05 * ms, seed: sd }));
      parts.push(buildSingleRoot({ ox: -buccal * ms, oz: 0.12, len: L * 0.88, r0: m.rootW * 0.4, curveX: -0.08 * ms, seed: sd + 1 }));
      parts.push(buildSingleRoot({ oz: -0.2, len: L * 1.02, r0: m.rootW * 0.48, curveZ: 0.05, seed: sd + 2 }));
    } else if (pos === 6) {
      parts.push(buildSingleRoot({ ox: 0.15 * ms, oz: 0.06, len: L, r0: m.rootW * 0.5, flatX: 0.64, curveX: -0.09 * ms, seed: sd }));
      parts.push(buildSingleRoot({ ox: -0.15 * ms, oz: 0.08, len: L * 0.92, r0: m.rootW * 0.46, flatX: 0.64, curveX: -0.11 * ms, seed: sd + 1 }));
      parts.push(buildSingleRoot({ ox: -0.1 * ms, oz: -0.18, len: L * 0.82, r0: m.rootW * 0.36, curveX: -0.07 * ms, seed: sd + 2 }));
    } else {
      parts.push(buildSingleRoot({ ox: 0.17 * ms, len: L, r0: m.rootW * 0.5, flatX: 0.64, curveX: -0.1 * ms, seed: sd }));
      parts.push(buildSingleRoot({ ox: -0.17 * ms, len: L * 0.9, r0: m.rootW * 0.46, flatX: 0.64, curveX: -0.12 * ms, seed: sd + 1 }));
    }
  } else if (kind === "premolar" && upper && pos === 4) {
    parts.push(buildSingleRoot({ oz: 0.11, len: L * 0.94, r0: m.rootW * 0.42, curveX: -0.05 * ms, seed: sd }));
    parts.push(buildSingleRoot({ oz: -0.11, len: L * 0.94, r0: m.rootW * 0.42, curveX: -0.05 * ms, seed: sd + 1 }));
  } else {
    const flatX = kind === "incisor" ? 0.84 : 0.92;
    parts.push(buildSingleRoot({ len: L, r0: m.rootW * 0.5, flatX, curveX: -0.07 * ms, seed: sd }));
  }

  const merged = mergeGeometries(parts) ?? new THREE.BufferGeometry();

  // Cementum vertex colors: light at the cervix → warmer/darker toward apices.
  const p = merged.getAttribute("position") as THREE.BufferAttribute | null;
  if (p) {
    const colors = new Float32Array(p.count * 3);
    const cervical = new THREE.Color("#f2e4cc");
    const apex = new THREE.Color("#dcc4a0");
    const c = new THREE.Color();
    const maxLen = L * 1.05;
    for (let i = 0; i < p.count; i++) {
      const depth = Math.min(1, Math.max(0, -p.getY(i) / maxLen));
      c.copy(cervical).lerp(apex, Math.pow(depth, 1.2));
      const v = 1 + 0.04 * snoise(p.getX(i) * 8, p.getY(i) * 8, p.getZ(i) * 8);
      colors[i * 3] = c.r * v;
      colors[i * 3 + 1] = c.g * v;
      colors[i * 3 + 2] = c.b * v;
    }
    merged.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  }

  if (upper) merged.rotateZ(Math.PI);
  merged.computeVertexNormals();
  return merged;
}

/** Merge sub-geometries, tagging every vertex with its source index (`rootId`). */
function mergeGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (!geos.length) return null;
  const positions: number[] = [];
  const rootIds: number[] = [];
  const indices: number[] = [];
  let indexOffset = 0;

  geos.forEach((g, gi) => {
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      rootIds.push(gi);
    }
    const idx = g.index;
    if (idx) {
      for (let i = 0; i < idx.count; i++) indices.push(idx.getX(i) + indexOffset);
    } else {
      for (let i = 0; i < pos.count; i++) indices.push(i + indexOffset);
    }
    indexOffset += pos.count;
    g.dispose();
  });

  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  out.setAttribute("rootId", new THREE.Float32BufferAttribute(rootIds, 1));
  out.setIndex(indices);
  out.computeVertexNormals();
  return out;
}

// ---------------------------------------------------------------------------
// Arch layout — teeth distributed along the ellipse by arc length so spacing
// matches real mesiodistal widths with natural contact points. Includes the
// vertical occlusal-plane curvature (curve of Spee / compensating curve) and
// per-tooth axial inclinations + small natural misalignments.
// ---------------------------------------------------------------------------

export type ArchSlot = {
  fdi: number;
  position: [number, number, number];
  rotationY: number;
  /** Buccolingual inclination (about local X) and mesiodistal tip (about Z). */
  tiltX: number;
  tiltZ: number;
  theta: number;
};

/** Vertical occlusal-plane curve at a given normalized arch position (0 front → 1 distal ends). */
export function occlusalCurve(tn: number): number {
  return 0.085 * tn * tn;
}

export type ArchLayoutOpts = { straight?: boolean };

export function computeArchLayout(
  teeth: readonly number[],
  radiusX: number,
  radiusZ: number,
  upper: boolean,
  opts?: ArchLayoutOpts,
): ArchSlot[] {
  const straight = opts?.straight ?? false;
  // Arc-length table for the half ellipse θ ∈ [π, 0] (viewer-left → viewer-right).
  const SAMPLES = 512;
  const thetas: number[] = [];
  const lengths: number[] = [0];
  for (let i = 0; i <= SAMPLES; i++) {
    thetas.push(Math.PI - (i / SAMPLES) * Math.PI);
  }
  for (let i = 1; i <= SAMPLES; i++) {
    const t0 = thetas[i - 1];
    const t1 = thetas[i];
    const dx = radiusX * (Math.cos(t1) - Math.cos(t0));
    const dz = radiusZ * (Math.sin(t1) - Math.sin(t0));
    lengths.push(lengths[i - 1] + Math.hypot(dx, dz));
  }
  const total = lengths[SAMPLES];

  // Near-zero-gap interproximal contacts.
  const widths = teeth.map((n) => toothMetrics(toothKind(n), n).crownW + 0.006);
  const sumW = widths.reduce((a, b) => a + b, 0);

  const lengthToTheta = (s: number) => {
    let lo = 0;
    let hi = SAMPLES;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (lengths[mid] < s) lo = mid + 1;
      else hi = mid;
    }
    const i = Math.max(1, lo);
    const f = (s - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    return thetas[i - 1] + (thetas[i] - thetas[i - 1]) * f;
  };

  const half = (teeth.length - 1) / 2;
  let acc = 0;
  return teeth.map((fdi, i) => {
    const center = ((acc + widths[i] / 2) / sumW) * total;
    acc += widths[i];
    const th = lengthToTheta(center);
    const x = Math.cos(th) * radiusX;
    const z = Math.sin(th) * radiusZ;
    // Outward ellipse normal → local +Z (buccal) faces out of the arch.
    const nx = Math.cos(th) / radiusX;
    const nz = Math.sin(th) / radiusZ;

    const tn = Math.abs(i - half) / half;
    const kind = toothKind(fdi);
    const crownDir = upper ? -1 : 1;

    let y: number;
    let xOff = 0;
    let zOff = 0;
    let rotExtra = 0;
    let rotationY: number;
    let tiltX: number;
    let tiltZ: number;

    if (straight) {
      y = 0;
      rotationY = Math.atan2(nx, nz);
      tiltX = crownDir * (kind === "incisor" || kind === "canine" ? 0.035 : 0.008);
      tiltZ = 0;
    } else {
      y = occlusalCurve(tn) + (seeded(fdi, 4) - 0.5) * 0.018;
      if (!upper && kind === "incisor") {
        const midDist = Math.abs(i - half) / half;
        xOff = (seeded(fdi, 14) - 0.5) * 0.04;
        zOff = -0.025 * (1 - midDist);
        rotExtra = (seeded(fdi, 15) - 0.5) * 0.12;
      } else if (!upper && kind === "canine" && fdi % 10 === 3) {
        rotExtra = (seeded(fdi, 15) - 0.5) * 0.06;
      }
      const rotJitterAmp = kind === "incisor" && !upper ? 0.07 : 0.04;
      rotationY = Math.atan2(nx, nz) + (seeded(fdi, 5) - 0.5) * rotJitterAmp + rotExtra;
      const proclination = kind === "incisor" || kind === "canine" ? 0.08 * (1 - tn * 0.55) : 0.015;
      tiltX = crownDir * proclination + (seeded(fdi, 10) - 0.5) * 0.035;
      tiltZ = (seeded(fdi, 13) - 0.5) * 0.04;
    }

    return {
      fdi,
      position: [x + xOff, y, z + zOff] as [number, number, number],
      rotationY,
      tiltX,
      tiltZ,
      theta: th,
    };
  });
}

// ---------------------------------------------------------------------------
// Gingiva — swept band with scalloped free margins, interdental papillae,
// buccal root eminences, marginal color zoning and stipple-ready UVs.
// ---------------------------------------------------------------------------

export function createGingivaGeometry(opts: {
  radiusX: number;
  radiusZ: number;
  upper: boolean;
  toothThetas: number[];
  /** Crown mesiodistal widths for per-tooth margin shaping. */
  toothWidths?: number[];
}): THREE.BufferGeometry {
  const { radiusX, radiusZ, upper, toothThetas, toothWidths = [] } = opts;
  const gumDir = upper ? 1 : -1;
  const RINGS = 192;
  const PROFILE = 28;
  const rN = 0.52;
  const rY = 0.72;
  const centerY = gumDir * 0.48;

  const sorted = [...toothThetas].sort((a, b) => b - a);
  const paired = toothThetas.map((th, i) => ({ th, w: toothWidths[i] ?? 0.5 }));

  /** Crown width at the nearest tooth centre for collar shaping. */
  const toothWidthAt = (th: number) => {
    if (!paired.length) return 0.5;
    let best = paired[0].w;
    let bestD = Infinity;
    for (const p of paired) {
      const d = Math.abs(p.th - th);
      if (d < bestD) {
        bestD = d;
        best = p.w;
      }
    }
    return best;
  };

  /** 0 at tooth centers, 1 midway between adjacent teeth (papilla peaks). */
  const scallop = (th: number) => {
    if (th >= sorted[0] || th <= sorted[sorted.length - 1]) return 0;
    for (let j = 0; j < sorted.length - 1; j++) {
      if (th <= sorted[j] && th >= sorted[j + 1]) {
        const f = (sorted[j] - th) / (sorted[j] - sorted[j + 1] || 1);
        return 0.5 - 0.5 * Math.cos(2 * Math.PI * f);
      }
    }
    return 0;
  };

  const thStart = Math.PI + 0.09;
  const thEnd = -0.09;
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const attachedCol = new THREE.Color("#ddb0b6");
  const marginCol = new THREE.Color("#c89098");
  const papillaCol = new THREE.Color("#bc7882");
  const vestibuleCol = new THREE.Color("#a86872");
  const tmp = new THREE.Color();

  for (let i = 0; i <= RINGS; i++) {
    const s = i / RINGS;
    const th = thStart + (thEnd - thStart) * s;
    const cx = Math.cos(th) * radiusX;
    const cz = Math.sin(th) * radiusZ;
    let nx = Math.cos(th) / radiusX;
    let nz = Math.sin(th) / radiusZ;
    const nl = Math.hypot(nx, nz) || 1;
    nx /= nl;
    nz /= nl;

    const pap = scallop(th);
    const emin = 1 - pap;
    const endTaper = smoothstep(0, 0.035, s) * smoothstep(1, 0.965, s);
    const tnRaw = Math.abs(th - Math.PI / 2) / (Math.PI / 2);
    const yCurve = occlusalCurve(Math.min(1, tnRaw));
    const crownW = toothWidthAt(th);

    for (let j = 0; j <= PROFILE; j++) {
      const u = (j / PROFILE) * Math.PI * 2;
      const horiz = Math.cos(u);
      const vert = Math.sin(u) * gumDir;

      let radH = rN * (horiz < 0 ? 0.72 : 1) * endTaper;
      const radV = rY * endTaper;

      // Buccal root eminences over each inter-papilla segment.
      const outward = Math.max(0, horiz);
      radH += 0.12 * emin * outward * Math.max(0, vert) * endTaper;

      // Organic stipple-ready undulation.
      const wob = 1 + 0.04 * snoise(cx * 1.8, u * 1.4, cz * 1.8);
      radH *= wob;

      let py = centerY + Math.sin(u) * radV + yCurve;

      const facingOcc = Math.max(0, -Math.sin(u) * gumDir);

      // Interdental papillae — rounded, full (reference-style).
      const papH = (0.05 + 0.22 * Math.pow(pap, 0.85)) * Math.pow(facingOcc, 1.1) * endTaper;
      py -= gumDir * papH;

      const sulcus = 0.012 * pap * facingOcc * endTaper;
      py += gumDir * sulcus * (1 - facingOcc * 0.35);

      const collar = (1 - pap) * facingOcc * endTaper;
      const inset = collar * crownW * 0.18;
      const px = cx + nx * horiz * radH;
      const pz = cz + nz * horiz * radH;
      const blendX = cx + nx * horiz * (radH - inset * outward);
      const blendZ = cz + nz * horiz * (radH - inset * outward);

      positions.push(
        px * (1 - collar * 0.42) + blendX * (collar * 0.42),
        py,
        pz * (1 - collar * 0.42) + blendZ * (collar * 0.42),
      );
      uvs.push(s * 16, j / PROFILE);

      const towardRoots = Math.max(0, Math.sin(u) * gumDir);
      tmp.copy(attachedCol)
        .lerp(marginCol, Math.pow(facingOcc, 1.4) * (0.35 + 0.4 * emin))
        .lerp(papillaCol, Math.pow(facingOcc, 1.8) * pap * 0.85)
        .lerp(vestibuleCol, Math.pow(towardRoots, 2.4) * 0.55);
      const shade = 1 + 0.06 * snoise(cx * 3.4, u * 2.5, cz * 3.4);
      colors.push(tmp.r * shade, tmp.g * shade, tmp.b * shade);
    }
  }

  for (let i = 0; i < RINGS; i++) {
    for (let j = 0; j < PROFILE; j++) {
      const a = i * (PROFILE + 1) + j;
      const b = a + PROFILE + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Palatal vault for the upper arch with subtle rugae (visible in occlusal view). */
export function createPalateGeometry(radiusX: number, radiusZ: number): THREE.BufferGeometry {
  const RINGS = 40;
  const SEGS = 56;
  const innerX = radiusX - 0.34;
  const innerZ = radiusZ - 0.34;
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const base = new THREE.Color("#c89098");
  const raphe = new THREE.Color("#d8a8ae");
  const vault = new THREE.Color("#b07880");
  const tmp = new THREE.Color();

  for (let i = 0; i <= RINGS; i++) {
    const s = i / RINGS; // 0 at gum edge → 1 at palate center
    const dome = 0.55 * Math.pow(Math.sin((s * Math.PI) / 2), 1.4);
    for (let j = 0; j <= SEGS; j++) {
      const th = Math.PI - (j / SEGS) * Math.PI;
      const x = Math.cos(th) * innerX * (1 - s);
      const z = Math.sin(th) * innerZ * (1 - s) + s * innerZ * 0.12;
      // Palatine rugae: transverse ridges on the anterior third.
      const anterior = smoothstep(0.45, 0.95, z / innerZ);
      const rugae = 0.018 * Math.sin(z * 14 + x * 2.5) * anterior * (1 - s * 0.6);
      positions.push(x, 0.18 + dome + rugae, z);
      uvs.push(th / Math.PI * 6, s * 3);
      const ridge = Math.max(0, Math.sin(z * 14 + x * 2.5)) * anterior;
      tmp.copy(base).lerp(raphe, ridge * 0.55 + 0.12 * (1 - Math.abs(x) / (innerX || 1)));
      tmp.lerp(vault, s * 0.35);
      colors.push(tmp.r, tmp.g, tmp.b);
    }
  }
  for (let i = 0; i < RINGS; i++) {
    for (let j = 0; j < SEGS; j++) {
      const a = i * (SEGS + 1) + j;
      const b = a + SEGS + 1;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export const SURFACE_INDEX: Record<string, number> = {
  occlusal: 0,
  buccal: 1,
  lingual: 2,
  mesial: 3,
  distal: 4,
};

export const INDEX_SURFACE = ["occlusal", "buccal", "lingual", "mesial", "distal"] as const;
