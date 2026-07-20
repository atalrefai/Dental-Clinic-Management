import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, OrbitControls } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  AlignHorizontalJustifyCenter,
  ArrowUpDown,
  Eye,
  EyeOff,
  Home,
  Minus,
  Plus,
  Sun,
  Tag,
} from "lucide-react";
import { ToothMesh } from "./ToothMesh";
import {
  LOWER_TEETH,
  PRIMARY_LOWER_TEETH,
  PRIMARY_UPPER_TEETH,
  UPPER_TEETH,
  cuspPartsFor,
  rootPartsFor,
  surfaceKey,
  TOOTH_SURFACES,
  type DentalView,
  type DentitionMode,
  type JawMode,
  type RegionPick,
  type ToothRegion,
} from "./types";
import {
  computeArchLayout,
  createGingivaGeometry,
  createPalateGeometry,
  toothMetrics,
} from "./toothGeometry";
import { toothKind } from "./types";

export type DentalArch3DProps = {
  /** Whole-tooth statuses keyed by FDI number. */
  toothStatuses: Map<string, string>;
  /** Region statuses keyed by `fdi:region` (surfaces, crown, root). */
  regionStatuses: Map<string, string>;
  selected: RegionPick | null;
  onPick: (toothNo: string, region: ToothRegion, part?: string) => void;
  className?: string;
  hint?: string;
  /** Permanent vs primary (deciduous) arch. */
  dentition?: DentitionMode;
  /** UI strings (i18n-ready). */
  labels: {
    front: string;
    right: string;
    left: string;
    lingual: string;
    occlusalUpper: string;
    occlusalLower: string;
    both: string;
    upper: string;
    lower: string;
    openBite: string;
    labels: string;
    views: string;
    jaw: string;
    gums: string;
    resetView: string;
    lighting: string;
    straightArch: string;
  };
};

const ARCH_RX = 3.55;
const ARCH_RZ = 2.88;
/** CEJ-to-CEJ half-gap at closed bite — tuned for natural anterior contact. */
const JAW_GAP_CLOSED = 0.78;
const TARGET: [number, number, number] = [0, 0.05, 1.15];

const VIEW_POSITIONS: Record<DentalView, [number, number, number]> = {
  front: [0, 1.1, 9.6],
  right: [-8.6, 0.9, 2.0],
  left: [8.6, 0.9, 2.0],
  lingual: [0, 1.3, -7.6],
  occlusal_upper: [0, -7.8, 1.6],
  occlusal_lower: [0, 7.8, 1.6],
};

type CameraGoal = { pos: THREE.Vector3; target: THREE.Vector3; id: number };

function CameraRig({ goal }: { goal: CameraGoal | null }) {
  const { camera, controls } = useThree();
  const active = useRef<CameraGoal | null>(null);

  useEffect(() => {
    if (goal) active.current = goal;
  }, [goal]);

  useFrame((_, dt) => {
    const a = active.current;
    if (!a) return;
    const k = 1 - Math.exp(-dt * 5.5);
    camera.position.lerp(a.pos, k);
    const oc = controls as unknown as { target: THREE.Vector3; update: () => void } | null;
    if (oc?.target) {
      oc.target.lerp(a.target, k);
      oc.update();
    }
    if (camera.position.distanceTo(a.pos) < 0.03) active.current = null;
  });
  return null;
}

function ZoomRig({ delta, onDone }: { delta: number; onDone: () => void }) {
  const { camera, controls } = useThree();
  useEffect(() => {
    if (!delta) return;
    const oc = controls as unknown as { target: THREE.Vector3; update: () => void } | null;
    const target = oc?.target ?? new THREE.Vector3(...TARGET);
    const dir = camera.position.clone().sub(target);
    const len = THREE.MathUtils.clamp(dir.length() * (delta > 0 ? 0.8 : 1.25), 4.2, 16);
    camera.position.copy(target.clone().add(dir.normalize().multiplyScalar(len)));
    oc?.update();
    onDone();
  }, [delta, camera, controls, onDone]);
  return null;
}

/** Procedural stipple + subtle normal variation for moist gingiva. */
function useGingivaMaps() {
  const maps = useMemo(() => {
    if (typeof document === "undefined") return { bump: null as THREE.Texture | null };
    const size = 512;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, size, size);
    let s = 1234567;
    const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    // Fine orange-peel stippling like clinical gingiva references.
    for (let i = 0; i < 9200; i++) {
      const x = rnd() * size;
      const y = rnd() * size;
      const r = 0.35 + rnd() * 0.85;
      const v = 100 + Math.floor(rnd() * 90);
      ctx.fillStyle = `rgba(${v},${v},${v},0.42)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Very subtle vascular mottling at a larger scale.
    for (let i = 0; i < 180; i++) {
      const x = rnd() * size;
      const y = rnd() * size;
      const r = 8 + rnd() * 18;
      ctx.fillStyle = `rgba(${90 + rnd() * 30},${70 + rnd() * 20},${75 + rnd() * 20},0.06)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const bump = new THREE.CanvasTexture(canvas);
    bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
    return { bump };
  }, []);
  useEffect(() => () => maps.bump?.dispose(), [maps]);
  return maps;
}

function Arch({
  teeth,
  upper,
  yOffset,
  toothStatuses,
  regionStatuses,
  selected,
  onPick,
  showLabels,
  showGums,
  straightArch,
}: {
  teeth: readonly number[];
  upper: boolean;
  yOffset: number;
  toothStatuses: Map<string, string>;
  regionStatuses: Map<string, string>;
  selected: RegionPick | null;
  onPick: (toothNo: string, region: ToothRegion, part?: string) => void;
  showLabels: boolean;
  showGums: boolean;
  straightArch: boolean;
}) {
  const layout = useMemo(
    () => computeArchLayout(teeth, ARCH_RX, ARCH_RZ, upper, { straight: straightArch }),
    [teeth, upper, straightArch],
  );
  const { bump } = useGingivaMaps();

  const gingivaGeo = useMemo(
    () =>
      createGingivaGeometry({
        radiusX: ARCH_RX,
        radiusZ: ARCH_RZ,
        upper,
        toothThetas: layout.map((s) => s.theta),
        toothWidths: layout.map((s) => toothMetrics(toothKind(s.fdi), s.fdi).crownW),
      }),
    [upper, layout],
  );
  const palateGeo = useMemo(
    () => (upper ? createPalateGeometry(ARCH_RX, ARCH_RZ) : null),
    [upper],
  );
  useEffect(
    () => () => {
      gingivaGeo.dispose();
      palateGeo?.dispose();
    },
    [gingivaGeo, palateGeo],
  );

  const regions: ToothRegion[] = [...TOOTH_SURFACES, "crown", "root"];

  return (
    <group position={[0, yOffset, upper ? 0.06 : -0.02]}>
      {showGums && (
        <mesh geometry={gingivaGeo} receiveShadow castShadow>
          <meshPhysicalMaterial
            vertexColors
            color="#ffffff"
            roughness={0.32}
            metalness={0}
            bumpMap={bump ?? undefined}
            bumpScale={0.28}
            sheen={0.88}
            sheenColor="#f8c8cc"
            sheenRoughness={0.35}
            clearcoat={0.62}
            clearcoatRoughness={0.1}
            transmission={0.06}
            thickness={0.65}
            attenuationColor="#e89098"
            attenuationDistance={0.55}
            specularIntensity={0.95}
            envMapIntensity={0.9}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
      {showGums && palateGeo && (
        <mesh geometry={palateGeo} receiveShadow>
          <meshPhysicalMaterial
            vertexColors
            color="#ffffff"
            roughness={0.36}
            bumpMap={bump ?? undefined}
            bumpScale={0.2}
            sheen={0.75}
            sheenColor="#f0b8bc"
            clearcoat={0.45}
            clearcoatRoughness={0.14}
            transmission={0.04}
            thickness={0.5}
            attenuationColor="#d88890"
            specularIntensity={0.8}
            envMapIntensity={0.85}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {layout.map((slot) => {
        const regionStatus: Record<string, string> = {};
        const keys: string[] = [
          ...regions,
          ...rootPartsFor(slot.fdi),
          ...cuspPartsFor(slot.fdi),
        ];
        for (const r of keys) {
          const st = regionStatuses.get(surfaceKey(slot.fdi, r));
          if (st) regionStatus[r] = st;
        }
        return (
          <ToothMesh
            key={slot.fdi}
            toothNo={slot.fdi}
            position={slot.position}
            rotationY={slot.rotationY}
            tiltX={slot.tiltX}
            tiltZ={slot.tiltZ}
            selected={selected}
            regionStatuses={regionStatus}
            toothStatus={toothStatuses.get(String(slot.fdi))}
            onPick={onPick}
            showLabel={showLabels}
          />
        );
      })}
    </group>
  );
}

function Backdrop() {
  return (
    <mesh>
      <sphereGeometry args={[18, 40, 28]} />
      <meshStandardMaterial
        color="#3a4854"
        side={THREE.BackSide}
        roughness={1}
        metalness={0}
      />
    </mesh>
  );
}

function ExposureRig({ exposure }: { exposure: number }) {
  const { gl } = useThree();
  useEffect(() => {
    gl.toneMappingExposure = exposure;
  }, [gl, exposure]);
  return null;
}

function Scene({
  jawMode,
  jawGap,
  showLabels,
  showGums,
  straightArch,
  lightLevel,
  cameraGoal,
  zoomDelta,
  onZoomDone,
  dentition = "permanent",
  ...pick
}: {
  jawMode: JawMode;
  jawGap: number;
  showLabels: boolean;
  showGums: boolean;
  straightArch: boolean;
  lightLevel: number;
  cameraGoal: CameraGoal | null;
  zoomDelta: number;
  onZoomDone: () => void;
  dentition?: DentitionMode;
  toothStatuses: Map<string, string>;
  regionStatuses: Map<string, string>;
  selected: RegionPick | null;
  onPick: (toothNo: string, region: ToothRegion, part?: string) => void;
}) {
  const L = lightLevel;
  const upperTeeth = dentition === "primary" ? PRIMARY_UPPER_TEETH : UPPER_TEETH;
  const lowerTeeth = dentition === "primary" ? PRIMARY_LOWER_TEETH : LOWER_TEETH;
  return (
    <>
      <color attach="background" args={["#2a3540"]} />
      <fog attach="fog" args={["#2a3540", 18, 42]} />
      <Backdrop />
      <ExposureRig exposure={1.14 * L} />

      <ambientLight intensity={0.32 * L} color="#f2f4f8" />
      <hemisphereLight args={["#f4f7ff", "#2e221c", 0.52 * L]} />
      <directionalLight
        position={[4.2, 7, 8.5]}
        intensity={1.48 * L}
        color="#fffaf5"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.00012}
        shadow-normalBias={0.018}
      />
      <directionalLight position={[-6.5, 5, 5.5]} intensity={0.62 * L} color="#fff4ea" />
      <directionalLight position={[0, 2.5, -7]} intensity={0.34 * L} color="#c8daf0" />
      <directionalLight position={[0, -4.2, 5.5]} intensity={0.28 * L} color="#ffe4d4" />
      {/* Soft fill from the opposite cheek — lifts lingual enamel. */}
      <directionalLight position={[5, 1.5, -3]} intensity={0.22 * L} color="#eef2ff" />
      <spotLight
        position={[1.8, 7.2, 9.2]}
        angle={0.48}
        penumbra={0.94}
        intensity={0.88 * L}
        color="#fff9f2"
        castShadow
      />

      <Suspense fallback={null}>
        <Environment preset="studio" environmentIntensity={0.82 * L} />
      </Suspense>

      {(jawMode === "both" || jawMode === "upper") && (
        <Arch
          teeth={upperTeeth}
          upper
          yOffset={JAW_GAP_CLOSED + jawGap}
          showLabels={showLabels}
          showGums={showGums}
          straightArch={straightArch}
          {...pick}
        />
      )}
      {(jawMode === "both" || jawMode === "lower") && (
        <Arch
          teeth={lowerTeeth}
          upper={false}
          yOffset={-(JAW_GAP_CLOSED + jawGap)}
          showLabels={showLabels}
          showGums={showGums}
          straightArch={straightArch}
          {...pick}
        />
      )}

      <ContactShadows
        position={[0, -2.8, 0.8]}
        opacity={0.55 * Math.min(1.2, L)}
        scale={18}
        blur={2.8}
        far={9}
        color="#141820"
      />

      <CameraRig goal={cameraGoal} />
      <ZoomRig delta={zoomDelta} onDone={onZoomDone} />

      <OrbitControls
        makeDefault
        enablePan
        minDistance={4.2}
        maxDistance={16}
        target={TARGET}
        enableDamping
        dampingFactor={0.08}
      />
    </>
  );
}

export function DentalArch3D({
  className = "",
  hint,
  labels,
  ...scene
}: DentalArch3DProps) {
  const [jawMode, setJawMode] = useState<JawMode>("both");
  const [openBite, setOpenBite] = useState(0.08);
  const [lightLevel, setLightLevel] = useState(1);
  const [straightArch, setStraightArch] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const [showGums, setShowGums] = useState(true);
  const [cameraGoal, setCameraGoal] = useState<CameraGoal | null>(null);
  const [zoomDelta, setZoomDelta] = useState(0);
  const goalId = useRef(0);

  const goToView = (view: DentalView) => {
    goalId.current += 1;
    setCameraGoal({
      pos: new THREE.Vector3(...VIEW_POSITIONS[view]),
      target: new THREE.Vector3(...TARGET),
      id: goalId.current,
    });
    if (view === "occlusal_upper") setJawMode("upper");
    else if (view === "occlusal_lower") setJawMode("lower");
  };

  /** Home: camera back to the front view and all display options to defaults. */
  const resetView = () => {
    setJawMode("both");
    setOpenBite(0.08);
    setLightLevel(1);
    goalId.current += 1;
    setCameraGoal({
      pos: new THREE.Vector3(...VIEW_POSITIONS.front),
      target: new THREE.Vector3(...TARGET),
      id: goalId.current,
    });
  };

  const viewButtons: Array<{ view: DentalView; label: string }> = [
    { view: "front", label: labels.front },
    { view: "right", label: labels.right },
    { view: "left", label: labels.left },
    { view: "lingual", label: labels.lingual },
    { view: "occlusal_upper", label: labels.occlusalUpper },
    { view: "occlusal_lower", label: labels.occlusalLower },
  ];
  const jawButtons: Array<{ mode: JawMode; label: string }> = [
    { mode: "both", label: labels.both },
    { mode: "upper", label: labels.upper },
    { mode: "lower", label: labels.lower },
  ];

  return (
    <div
      className={`relative w-full h-[560px] rounded-xl overflow-hidden border border-slate-700/40 shadow-inner ${className}`}
      style={{
        background: "radial-gradient(ellipse at 50% 38%, #3d4f5c 0%, #2a3540 55%, #1e262e 100%)",
      }}
      dir="ltr"
    >
      <Canvas
        shadows
        camera={{ position: [0, 1.0, 9.2], fov: 34, near: 0.1, far: 80 }}
        dpr={[1, 2]}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.14,
        }}
        onCreated={({ gl }) => {
          gl.outputColorSpace = THREE.SRGBColorSpace;
        }}
      >
        <Scene
          jawMode={jawMode}
          jawGap={openBite}
          showLabels={showLabels}
          showGums={showGums}
          straightArch={straightArch}
          lightLevel={lightLevel}
          cameraGoal={cameraGoal}
          zoomDelta={zoomDelta}
          onZoomDone={() => setZoomDelta(0)}
          {...scene}
        />
      </Canvas>

      {/* View presets */}
      <div className="absolute top-3 left-3 flex flex-col gap-1.5 max-w-[46%]">
        <span className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-white/50 font-medium">
          <Eye size={11} /> {labels.views}
        </span>
        <div className="flex flex-wrap gap-1">
          {viewButtons.map((b) => (
            <button
              key={b.view}
              type="button"
              onClick={() => goToView(b.view)}
              className="rounded-md bg-white/10 hover:bg-white/25 backdrop-blur-sm px-2 py-1 text-[11px] text-white/90 transition-colors"
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>

      {/* Jaw isolation + open bite + labels */}
      <div className="absolute top-3 right-3 flex flex-col items-end gap-2">
        <div className="flex flex-col gap-1.5">
          <span className="text-[10px] uppercase tracking-wider text-white/50 font-medium text-end">
            {labels.jaw}
          </span>
          <div className="flex rounded-md overflow-hidden border border-white/15">
            {jawButtons.map((b) => (
              <button
                key={b.mode}
                type="button"
                onClick={() => setJawMode(b.mode)}
                className={`px-2.5 py-1 text-[11px] transition-colors ${
                  jawMode === b.mode
                    ? "bg-sky-500/80 text-white"
                    : "bg-white/10 text-white/80 hover:bg-white/20"
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>
        <label className="flex items-center gap-2 rounded-md bg-white/10 backdrop-blur-sm px-2.5 py-1.5">
          <ArrowUpDown size={12} className="text-white/70" />
          <span className="text-[11px] text-white/80">{labels.openBite}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={openBite}
            onChange={(e) => setOpenBite(Number(e.target.value))}
            className="w-20 accent-sky-400"
          />
        </label>
        <label className="flex items-center gap-2 rounded-md bg-white/10 backdrop-blur-sm px-2.5 py-1.5">
          <Sun size={12} className="text-white/70" />
          <span className="text-[11px] text-white/80">{labels.lighting}</span>
          <button
            type="button"
            aria-label="Decrease lighting"
            onClick={() => setLightLevel((v) => Math.max(0.25, +(v - 0.12).toFixed(2)))}
            className="grid place-items-center size-5 rounded bg-white/10 hover:bg-white/25 text-white/90"
          >
            <Minus size={11} />
          </button>
          <input
            type="range"
            min={0.25}
            max={2}
            step={0.05}
            value={lightLevel}
            onChange={(e) => setLightLevel(Number(e.target.value))}
            className="w-16 accent-amber-400"
          />
          <button
            type="button"
            aria-label="Increase lighting"
            onClick={() => setLightLevel((v) => Math.min(2, +(v + 0.12).toFixed(2)))}
            className="grid place-items-center size-5 rounded bg-white/10 hover:bg-white/25 text-white/90"
          >
            <Plus size={11} />
          </button>
        </label>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setStraightArch((v) => !v)}
            title={labels.straightArch}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] transition-colors ${
              straightArch
                ? "bg-sky-500/70 text-white"
                : "bg-white/10 text-white/70 hover:bg-white/20"
            }`}
          >
            <AlignHorizontalJustifyCenter size={12} /> {labels.straightArch}
          </button>
          <button
            type="button"
            onClick={() => setShowLabels((v) => !v)}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] transition-colors ${
              showLabels
                ? "bg-sky-500/70 text-white"
                : "bg-white/10 text-white/70 hover:bg-white/20"
            }`}
          >
            <Tag size={12} /> {labels.labels}
          </button>
          <button
            type="button"
            onClick={() => setShowGums((v) => !v)}
            title={labels.gums}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] transition-colors ${
              showGums
                ? "bg-sky-500/70 text-white"
                : "bg-white/10 text-white/70 hover:bg-white/20"
            }`}
          >
            {showGums ? <Eye size={12} /> : <EyeOff size={12} />} {labels.gums}
          </button>
        </div>
      </div>

      {/* Zoom + home */}
      <div className="absolute bottom-3 right-3 flex flex-col gap-1">
        <button
          type="button"
          aria-label={labels.resetView}
          title={labels.resetView}
          onClick={resetView}
          className="grid place-items-center size-8 rounded-md bg-white/10 hover:bg-white/25 text-white backdrop-blur-sm"
        >
          <Home size={14} />
        </button>
        <button
          type="button"
          aria-label="Zoom in"
          onClick={() => setZoomDelta(1)}
          className="grid place-items-center size-8 rounded-md bg-white/10 hover:bg-white/25 text-white backdrop-blur-sm"
        >
          <Plus size={15} />
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          onClick={() => setZoomDelta(-1)}
          className="grid place-items-center size-8 rounded-md bg-white/10 hover:bg-white/25 text-white backdrop-blur-sm"
        >
          <Minus size={15} />
        </button>
      </div>

      {hint ? (
        <div className="pointer-events-none absolute bottom-3 inset-x-0 flex justify-center px-14">
          <span className="rounded-full bg-black/55 backdrop-blur-sm px-3 py-1.5 text-[11px] text-white/90 tracking-wide text-center">
            {hint}
          </span>
        </div>
      ) : null}
    </div>
  );
}
