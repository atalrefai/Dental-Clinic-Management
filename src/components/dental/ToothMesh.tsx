import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { ThreeEvent } from "@react-three/fiber";
import {
  ENAMEL,
  ENAMEL_SELECTED,
  STATUS_BLEND,
  STATUS_HEX,
  archSide,
  isUpper,
  rootPartsFor,
  toothKind,
  type RegionPick,
  type ToothRegion,
  type ToothSurface,
} from "./types";
import {
  INDEX_SURFACE,
  createRootGeometry,
  createToothGeometry,
  cuspPlanformFor,
  seeded,
  toothMetrics,
} from "./toothGeometry";

type Props = {
  toothNo: number;
  position: [number, number, number];
  rotationY: number;
  /** Natural axial inclinations (buccolingual / mesiodistal). */
  tiltX?: number;
  tiltZ?: number;
  selected?: RegionPick | null;
  /**
   * Status keyed by region or part name: surfaces, crown, root,
   * plus sub-parts like `cusp_mesiobuccal` / `root_palatal`.
   */
  regionStatuses: Record<string, string>;
  /** Whole-tooth treatment status. */
  toothStatus?: string;
  onPick: (toothNo: string, region: ToothRegion, part?: string) => void;
  showLabel?: boolean;
};

function blendHex(a: THREE.Color | string, b: string, t: number) {
  return new THREE.Color(a as any).lerp(new THREE.Color(b), t);
}

function smooth01(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

/** Status tint with extra saturation pass for completed treatments. */
function applyStatusTint(base: THREE.Color, status: string, strong: boolean): THREE.Color {
  const blend = STATUS_BLEND[status];
  if (!blend || !STATUS_HEX[status]) return base;
  const t = strong ? blend.strong : blend.weak;
  const out = blendHex(base, STATUS_HEX[status], t);
  if (status === "completed") out.lerp(new THREE.Color(STATUS_HEX.completed), 0.1);
  return out;
}

/**
 * One interactive anatomical tooth: crown (5 pickable surfaces via vertex
 * regions, with named cusps resolved on occlusal hits) + root complex
 * (each anatomical root individually pickable via the rootId attribute).
 * Local space: CEJ at y=0; crowns point down for uppers, up for lowers.
 */
export function ToothMesh({
  toothNo,
  position,
  rotationY,
  tiltX = 0,
  tiltZ = 0,
  selected,
  regionStatuses,
  toothStatus,
  onPick,
  showLabel = true,
}: Props) {
  const meshRef = useRef<THREE.Mesh>(null);
  const [hover, setHover] = useState<ToothSurface | null>(null);
  const [hoverCusp, setHoverCusp] = useState<string | null>(null);
  const [rootHoverPart, setRootHoverPart] = useState<string | null>(null);
  const kind = toothKind(toothNo);
  const upper = isUpper(toothNo);
  const side = archSide(toothNo);
  const mesialSign = side === "right" ? 1 : -1;
  const metrics = toothMetrics(kind, toothNo);
  const yOccSign = upper ? -1 : 1;

  const crownGeo = useMemo(
    () => createToothGeometry(kind, toothNo, upper, mesialSign),
    [kind, toothNo, upper, mesialSign],
  );
  const rootGeo = useMemo(
    () => createRootGeometry(kind, toothNo, upper, mesialSign),
    [kind, toothNo, upper, mesialSign],
  );
  const rootParts = useMemo(() => rootPartsFor(toothNo), [toothNo]);
  const cusps = useMemo(() => cuspPlanformFor(toothNo), [toothNo]);

  const isSelectedTooth = selected?.toothNo === String(toothNo);
  const selectedParts = (isSelectedTooth && selected?.parts) || [];
  const crownStatus = regionStatuses["crown"];

  // Vita-like shade variation: anteriors cooler/brighter, posteriors warmer.
  const baseEnamel = useMemo(() => {
    const c = new THREE.Color(ENAMEL);
    const warmth =
      (kind === "molar" || kind === "premolar" ? 0.14 : 0.05) +
      seeded(toothNo, 11) * 0.1;
    c.lerp(new THREE.Color("#e6d0a8"), warmth);
    c.lerp(new THREE.Color("#fbf8f2"), 0.08 + seeded(toothNo, 12) * 0.06);
    if (kind === "incisor") c.lerp(new THREE.Color("#f2f0ea"), 0.06);
    return c;
  }, [toothNo, kind]);

  const enamelRoughness = useMemo(
    () => 0.045 + seeded(toothNo, 7) * 0.035,
    [toothNo],
  );

  /**
   * Nearest named cusp in planform space.
   * Always returns the closest cusp on occlusal hits so smooth mounds stay selectable.
   */
  const nearestCusp = (x: number, z: number): string | undefined => {
    if (!cusps.length) return undefined;
    const W = metrics.crownW * 0.5;
    const D = metrics.crownD * 0.5;
    let bestId: string | undefined;
    let bestD2 = Infinity;
    for (const c of cusps) {
      const dx = x / W - c.x * mesialSign;
      const dz = z / D - c.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestId = c.id;
      }
    }
    if (!bestId) return undefined;
    return bestId;
  };

  // Per-vertex tint: anatomy shading + status / hover / selection regions,
  // resolved down to individual cusps on the occlusal table.
  useEffect(() => {
    const geo = crownGeo;
    const surfAttr = geo.getAttribute("surfaceId") as THREE.BufferAttribute | undefined;
    const posAttr = geo.getAttribute("position") as THREE.BufferAttribute;
    if (!surfAttr || !posAttr) return;

    let colorAttr = geo.getAttribute("color") as THREE.BufferAttribute | undefined;
    if (!colorAttr || colorAttr.count !== posAttr.count) {
      colorAttr = new THREE.BufferAttribute(new Float32Array(posAttr.count * 3), 3);
      geo.setAttribute("color", colorAttr);
    }

    const wholeCrownSelected =
      isSelectedTooth && (selected?.region === "whole" || selected?.region === "crown");
    const occlusalSelectedWhole =
      isSelectedTooth && selected?.region === "occlusal" && selectedParts.length === 0;

    const W = metrics.crownW * 0.5;
    const D = metrics.crownD * 0.5;
    const dentin = new THREE.Color("#e2c49a");
    const cervicalAmber = new THREE.Color("#d9b888");
    const incisalHalo = new THREE.Color("#b8d0e0");
    const fissureStain = new THREE.Color("#b8a078");
    const pitStain = new THREE.Color("#a89068");
    const anterior = kind === "incisor" || kind === "canine";

    for (let i = 0; i < posAttr.count; i++) {
      const sid = Math.round(surfAttr.getX(i));
      const surfaceName = INDEX_SURFACE[sid] ?? "occlusal";
      let c = baseEnamel.clone();

      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      const yOcc = posAttr.getY(i) * yOccSign;

      // Cervical dentin warmth — enamel thins toward CEJ.
      const cerv = 1 - Math.min(1, Math.max(0, yOcc / (metrics.crownH * 0.48)));
      if (cerv > 0) {
        c.lerp(dentin, 0.48 * cerv * cerv);
        if (cerv > 0.55) c.lerp(cervicalAmber, 0.22 * (cerv - 0.55) * 2);
      }

      // Body chroma band (mid-crown slightly richer — Vita A/B body).
      const body =
        smooth01(yOcc / (metrics.crownH * 0.35)) *
        (1 - smooth01((yOcc - metrics.crownH * 0.55) / (metrics.crownH * 0.35)));
      c.lerp(new THREE.Color("#efe0c4"), 0.12 * body);

      // Incisal / occlusal translucency halo (blue-grey edge).
      if (yOcc > metrics.crownH * 0.7) {
        const t = (yOcc - metrics.crownH * 0.7) / (metrics.crownH * 0.32);
        const haloStr = anterior ? 0.5 : 0.32;
        c.lerp(incisalHalo, haloStr * Math.min(1, t));
        if (anterior && t > 0.45) {
          c.lerp(new THREE.Color("#e8f0f6"), 0.22 * (t - 0.45) * 2);
        }
      }

      // Occlusal fissure / pit staining on posteriors.
      if (
        !anterior &&
        yOcc > metrics.crownH * 0.68 &&
        Math.abs(z) < D * 0.42 &&
        Math.abs(x) < W * 0.88
      ) {
        const groove = Math.exp(-((z / (D * 0.12)) ** 2));
        const cross = Math.exp(-((x / (W * 0.5)) ** 2));
        const central = Math.exp(-((x / (W * 0.48)) ** 2 + (z / (D * 0.18)) ** 2));
        c.lerp(fissureStain, 0.4 * groove + 0.18 * cross);
        c.lerp(pitStain, 0.28 * central);
      }

      // Labial developmental lobes: slightly cooler grooves between mamelons.
      if (anterior && z > 0 && yOcc > metrics.crownH * 0.45) {
        const lobe =
          Math.pow(Math.sin((x / W) * Math.PI * 3), 2) *
          Math.min(1, (yOcc - metrics.crownH * 0.45) / (metrics.crownH * 0.4));
        c.lerp(new THREE.Color("#dce6ee"), 0.1 * lobe);
      }

      // Interproximal ambient occlusion at contact areas.
      const prox = Math.max(0, Math.abs(x) / W - 0.66) / 0.34;
      if (prox > 0 && yOcc < metrics.crownH * 0.9) {
        c.multiplyScalar(1 - 0.16 * Math.min(1, prox));
      }

      // Enamel mottling / hypocalcification flecks.
      const mottle =
        Math.sin(x * 41 + toothNo) * Math.sin(yOcc * 37 - toothNo) * Math.sin(z * 43);
      c.multiplyScalar(1 + mottle * 0.012);
      const fleck = Math.sin(x * 90 + z * 70 + toothNo * 3);
      if (fleck > 0.92 && yOcc > metrics.crownH * 0.25) {
        c.lerp(new THREE.Color("#faf6f0"), 0.08);
      }

      // Resolve the named cusp for occlusal vertices (posteriors only).
      const cuspId =
        surfaceName === "occlusal" && cusps.length ? nearestCusp(x, z) : undefined;

      // Status tint: part-level beats surface-level beats crown/tooth.
      const st =
        (cuspId ? regionStatuses[cuspId] : undefined) ??
        regionStatuses[surfaceName] ??
        crownStatus ??
        toothStatus;
      if (st && STATUS_HEX[st]) {
        const strong = !!(cuspId && regionStatuses[cuspId]) || !!regionStatuses[surfaceName];
        c = applyStatusTint(c, st, strong);
      }

      if (hover === surfaceName) {
        c.lerp(new THREE.Color(ENAMEL_SELECTED), 0.35);
      }
      if (hoverCusp && cuspId === hoverCusp) {
        c.lerp(new THREE.Color(ENAMEL_SELECTED), 0.55);
      }

      const partSelected =
        isSelectedTooth &&
        selected?.region === "occlusal" &&
        !!cuspId &&
        selectedParts.includes(cuspId);
      const surfaceSelected =
        isSelectedTooth && selected?.region === surfaceName && selectedParts.length === 0;
      if (
        partSelected ||
        surfaceSelected ||
        wholeCrownSelected ||
        (occlusalSelectedWhole && surfaceName === "occlusal")
      ) {
        c = new THREE.Color(ENAMEL_SELECTED);
      }

      colorAttr.setXYZ(i, c.r, c.g, c.b);
    }
    colorAttr.needsUpdate = true;
  }, [
    crownGeo,
    hover,
    hoverCusp,
    selected,
    isSelectedTooth,
    selectedParts,
    regionStatuses,
    crownStatus,
    toothStatus,
    toothNo,
    yOccSign,
    kind,
    baseEnamel,
    cusps,
    mesialSign,
    metrics.crownH,
    metrics.crownW,
    metrics.crownD,
  ]);

  // Root tint: per-root status/selection over the baked cementum gradient.
  useEffect(() => {
    const geo = rootGeo;
    const posAttr = geo.getAttribute("position") as THREE.BufferAttribute | undefined;
    const colorAttr = geo.getAttribute("color") as THREE.BufferAttribute | undefined;
    const idAttr = geo.getAttribute("rootId") as THREE.BufferAttribute | undefined;
    if (!posAttr || !colorAttr) return;

    let base = geo.userData.baseColors as Float32Array | undefined;
    if (!base || base.length !== colorAttr.array.length) {
      base = Float32Array.from(colorAttr.array as Float32Array);
      geo.userData.baseColors = base;
    }

    const rootRegionStatus = regionStatuses["root"];
    const rootRegionSelected =
      isSelectedTooth &&
      (selected?.region === "whole" ||
        (selected?.region === "root" && selectedParts.length === 0));

    const tmp = new THREE.Color();
    for (let i = 0; i < posAttr.count; i++) {
      const partId = rootParts[idAttr ? Math.round(idAttr.getX(i)) : 0] ?? "root";
      tmp.setRGB(base[i * 3], base[i * 3 + 1], base[i * 3 + 2]);

      const st = regionStatuses[partId] ?? rootRegionStatus ?? toothStatus;
      if (st && STATUS_HEX[st]) {
        tmp.copy(applyStatusTint(tmp, st, !!regionStatuses[partId]));
      }
      if (rootHoverPart && (rootHoverPart === partId || rootParts.length === 0)) {
        tmp.lerp(new THREE.Color(ENAMEL_SELECTED), 0.3);
      }
      const partSelected =
        isSelectedTooth && selected?.region === "root" && selectedParts.includes(partId);
      if (partSelected || rootRegionSelected) {
        tmp.set(ENAMEL_SELECTED);
      }
      colorAttr.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    colorAttr.needsUpdate = true;
  }, [
    rootGeo,
    rootParts,
    regionStatuses,
    toothStatus,
    rootHoverPart,
    isSelectedTooth,
    selected,
    selectedParts,
  ]);

  useEffect(() => () => {
    crownGeo.dispose();
    rootGeo.dispose();
  }, [crownGeo, rootGeo]);

  const resolveSurface = (e: ThreeEvent<PointerEvent> | ThreeEvent<MouseEvent>): ToothSurface => {
    const mesh = meshRef.current;
    if (!mesh || !e.face) return "occlusal";
    const n = e.face.normal.clone().normalize();
    const local = mesh.worldToLocal(e.point.clone());
    const yUp = n.y * yOccSign;
    const absX = Math.abs(n.x);
    const absZ = Math.abs(n.z);
    if (yUp > 0.45 && Math.abs(yUp) >= Math.max(absX, absZ) * 0.8) return "occlusal";
    if (absZ >= absX) return n.z > 0 ? "buccal" : "lingual";
    return (local.x || n.x) * mesialSign > 0 ? "mesial" : "distal";
  };

  /** Which named root the pointer event hit (undefined for single roots). */
  const resolveRootPart = (
    e: ThreeEvent<PointerEvent> | ThreeEvent<MouseEvent>,
  ): string | undefined => {
    if (!rootParts.length || !e.face) return undefined;
    const idAttr = rootGeo.getAttribute("rootId") as THREE.BufferAttribute | undefined;
    if (!idAttr) return undefined;
    return rootParts[Math.round(idAttr.getX(e.face.a))];
  };

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <group rotation={[tiltX, 0, tiltZ]}>
        <mesh
          geometry={rootGeo}
          castShadow
          receiveShadow
          onClick={(e) => {
            e.stopPropagation();
            onPick(String(toothNo), "root", resolveRootPart(e));
          }}
          onPointerMove={(e) => {
            e.stopPropagation();
            const p = resolveRootPart(e) ?? "root";
            if (p !== rootHoverPart) setRootHoverPart(p);
            document.body.style.cursor = "pointer";
          }}
          onPointerOut={() => {
            setRootHoverPart(null);
            document.body.style.cursor = "auto";
          }}
        >
          <meshPhysicalMaterial
            vertexColors
            color="#ffffff"
            roughness={0.6}
            metalness={0.0}
            sheen={0.12}
            sheenColor="#f0dcc8"
            sheenRoughness={0.68}
            clearcoat={0.14}
            clearcoatRoughness={0.35}
            envMapIntensity={0.88}
          />
        </mesh>

        <mesh
          ref={meshRef}
          geometry={crownGeo}
          castShadow
          receiveShadow
          onClick={(e) => {
            e.stopPropagation();
            const surface = resolveSurface(e);
            let part: string | undefined;
            if (surface === "occlusal" && cusps.length && meshRef.current) {
              const local = meshRef.current.worldToLocal(e.point.clone());
              part = nearestCusp(local.x, local.z);
            }
            onPick(String(toothNo), surface, part);
          }}
          onPointerMove={(e) => {
            e.stopPropagation();
            const s = resolveSurface(e);
            if (s !== hover) setHover(s);
            if (s === "occlusal" && cusps.length && meshRef.current) {
              const local = meshRef.current.worldToLocal(e.point.clone());
              const cusp = nearestCusp(local.x, local.z) ?? null;
              if (cusp !== hoverCusp) setHoverCusp(cusp);
            } else if (hoverCusp) {
              setHoverCusp(null);
            }
            document.body.style.cursor = "pointer";
          }}
          onPointerOut={() => {
            setHover(null);
            setHoverCusp(null);
            document.body.style.cursor = "auto";
          }}
        >
          <meshPhysicalMaterial
            vertexColors
            color="#ffffff"
            roughness={enamelRoughness}
            metalness={0.0}
            transmission={0.16}
            thickness={0.72}
            attenuationColor="#f2e6d4"
            attenuationDistance={1.85}
            ior={1.62}
            clearcoat={1}
            clearcoatRoughness={0.035}
            sheen={0.12}
            sheenColor="#fff8f0"
            sheenRoughness={0.22}
            envMapIntensity={1.85}
            specularIntensity={1.25}
            specularColor="#fffef9"
          />
        </mesh>
      </group>

      {isSelectedTooth && (
        <SelectionRing
          y={(metrics.crownH + 0.16) * yOccSign}
          radius={Math.max(metrics.crownW, metrics.crownD) * 0.62}
        />
      )}

      {showLabel && (
        <ToothLabel
          toothNo={toothNo}
          y={(metrics.crownH + 0.28) * yOccSign}
          active={isSelectedTooth || !!hover || !!hoverCusp || !!rootHoverPart}
        />
      )}
    </group>
  );
}

function SelectionRing({ y, radius }: { y: number; radius: number }) {
  return (
    <mesh position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={5}>
      <ringGeometry args={[radius, radius + 0.05, 40]} />
      <meshBasicMaterial
        color="#5ba8ff"
        transparent
        opacity={0.9}
        side={THREE.DoubleSide}
        depthTest={false}
      />
    </mesh>
  );
}

function ToothLabel({
  toothNo,
  y,
  active,
}: {
  toothNo: number;
  y: number;
  active: boolean;
}) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 64;
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, 128, 64);
    ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
    ctx.beginPath();
    const r = 10;
    ctx.moveTo(10 + r, 14);
    ctx.arcTo(118, 14, 118, 50, r);
    ctx.arcTo(118, 50, 10, 50, r);
    ctx.arcTo(10, 50, 10, 14, r);
    ctx.arcTo(10, 14, 118, 14, r);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "700 28px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(toothNo), 64, 33);
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }, [toothNo]);

  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <sprite position={[0, y, 0]} scale={active ? [0.55, 0.28, 1] : [0.34, 0.18, 1]} renderOrder={10}>
      <spriteMaterial
        map={texture}
        transparent
        depthTest={false}
        opacity={active ? 1 : 0.32}
      />
    </sprite>
  );
}
