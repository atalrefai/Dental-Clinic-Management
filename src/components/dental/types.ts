export const TOOTH_SURFACES = [
  "occlusal",
  "buccal",
  "lingual",
  "mesial",
  "distal",
] as const;

export type ToothSurface = (typeof TOOTH_SURFACES)[number];

/** Every selectable anatomical region of a tooth. */
export const TOOTH_REGIONS = [
  ...TOOTH_SURFACES,
  "crown",
  "root",
  "whole",
] as const;

export type ToothRegion = (typeof TOOTH_REGIONS)[number];

/** Includes whole-tooth treatments stored without a surface region. */
export type ToothSurfaceOrWhole = ToothRegion;

export type TreatmentStatus = "planned" | "in_progress" | "completed" | "cancelled";

export type RegionPick = {
  toothNo: string;
  region: ToothRegion;
  /** Sub-region anatomical parts (specific roots / cusps), e.g. "root_palatal". */
  parts?: string[];
};

/** @deprecated kept for compatibility — use RegionPick. */
export type SurfacePick = RegionPick;

/** Permanent dentition — FDI notation, arch order (patient's right → left). */
export const UPPER_TEETH = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28] as const;
export const LOWER_TEETH = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38] as const;

/** Primary (deciduous) dentition — FDI 51–85. */
export const PRIMARY_UPPER_TEETH = [55, 54, 53, 52, 51, 61, 62, 63, 64, 65] as const;
export const PRIMARY_LOWER_TEETH = [85, 84, 83, 82, 81, 71, 72, 73, 74, 75] as const;

export type DentitionMode = "permanent" | "primary";

export type ToothKind = "incisor" | "canine" | "premolar" | "molar";

export function isPrimaryFdi(n: number) {
  const q = Math.floor(n / 10);
  return q >= 5 && q <= 8;
}

export function toothKind(n: number): ToothKind {
  const pos = n % 10;
  if (isPrimaryFdi(n)) {
    if (pos === 1 || pos === 2) return "incisor";
    if (pos === 3) return "canine";
    return "molar";
  }
  if (pos === 1 || pos === 2) return "incisor";
  if (pos === 3) return "canine";
  if (pos === 4 || pos === 5) return "premolar";
  return "molar";
}

export function isUpper(n: number) {
  const q = Math.floor(n / 10);
  return q === 1 || q === 2 || q === 5 || q === 6;
}

/** Buccal faces outward from the arch midline (labial for anterior). */
export function archSide(n: number): "right" | "left" {
  const q = Math.floor(n / 10);
  return q === 1 || q === 4 || q === 5 || q === 8 ? "right" : "left";
}

export const STATUS_HEX: Record<string, string> = {
  planned: "#3b82f6",
  in_progress: "#f59e0b",
  // Vivid clinical red — high saturation for treated-area visibility.
  completed: "#d90429",
  cancelled: "#94a3b8",
};

/** Vertex-color blend strength per status (strong = exact region, weak = inherited). */
export const STATUS_BLEND: Record<string, { strong: number; weak: number }> = {
  planned: { strong: 0.58, weak: 0.3 },
  in_progress: { strong: 0.65, weak: 0.34 },
  completed: { strong: 0.9, weak: 0.62 },
  cancelled: { strong: 0.48, weak: 0.24 },
};

export const ENAMEL = "#f5efe4";
export const ENAMEL_SELECTED = "#5ba8ff";
export const ROOT = "#e8cdb2";

export function surfaceKey(toothNo: string | number, surface: string) {
  return `${toothNo}:${surface}`;
}

/** Camera view presets for the 3D scene. */
export const DENTAL_VIEWS = [
  "front",
  "right",
  "left",
  "lingual",
  "occlusal_upper",
  "occlusal_lower",
] as const;
export type DentalView = (typeof DENTAL_VIEWS)[number];

export type JawMode = "both" | "upper" | "lower";

/** i18n keys: tooth_type_{1..8} + quad_{1..8} (composed in UI). */
export function toothNameKeys(fdi: number): { quadKey: string; typeKey: string } {
  const pos = fdi % 10;
  const typeKey = isPrimaryFdi(fdi)
    ? pos <= 3
      ? `tooth_type_${pos}`
      : pos === 4
        ? "tooth_type_primary_1st_molar"
        : "tooth_type_primary_2nd_molar"
    : `tooth_type_${pos}`;
  return {
    quadKey: `quad_${Math.floor(fdi / 10)}`,
    typeKey,
  };
}

// ---------------------------------------------------------------------------
// Sub-region anatomy: named roots and cusps per tooth type.
// Part ids are stored in treatments.tooth_parts and used as i18n keys
// (`part_${id}`) and as status-map keys (`fdi:part_id`).
// ---------------------------------------------------------------------------

/**
 * Named roots for multi-rooted teeth (empty = single root, no sub-selection).
 * Order MUST match the sub-root build order in createRootGeometry.
 */
export function rootPartsFor(n: number): string[] {
  const kind = toothKind(n);
  const upper = isUpper(n);
  if (kind === "molar") {
    if (upper) {
      return ["root_mesiobuccal", "root_distobuccal", "root_palatal"];
    }
    // Lower first molars often carry a third (distolingual) root.
    if (n % 10 === 6) {
      return ["root_mesial", "root_distal", "root_distolingual"];
    }
    return ["root_mesial", "root_distal"];
  }
  if (kind === "premolar" && upper && n % 10 === 4) {
    return ["root_buccal", "root_palatal"];
  }
  return [];
}

/**
 * Named cusps reachable from the occlusal surface (empty for anteriors).
 * Order MUST match the cusp order in the geometry's cuspLayout.
 */
export function cuspPartsFor(n: number): string[] {
  const kind = toothKind(n);
  const upper = isUpper(n);
  if (kind === "molar") {
    const base = [
      "cusp_mesiobuccal",
      "cusp_distobuccal",
      "cusp_mesiolingual",
      "cusp_distolingual",
    ];
    return !upper && n % 10 === 6 ? [...base, "cusp_distal"] : base;
  }
  if (kind === "premolar") return ["cusp_buccal", "cusp_lingual"];
  return [];
}
