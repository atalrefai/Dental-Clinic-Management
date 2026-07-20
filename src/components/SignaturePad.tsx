import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { CheckCircle2, Eraser, Maximize2, PenLine, Undo2 } from "lucide-react";
import { Button, SidePanel } from "@/components/ui-kit";
import { cn } from "@/lib/utils";

export type SignaturePadHandle = {
  isEmpty: () => boolean;
  clear: () => void;
  toDataURL: (type?: string) => string | null;
};

/** Normalized coordinates (0–1) so strokes work across inline and expanded surfaces. */
type Point = { x: number; y: number };

function getNormPoint(canvas: HTMLCanvasElement, e: React.PointerEvent): Point {
  const r = canvas.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return { x: 0, y: 0 };
  return {
    x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
    y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
  };
}

function toPixel(p: Point, w: number, h: number): Point {
  return { x: p.x * w, y: p.y * h };
}

function drawSmoothStroke(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  w: number,
  h: number,
) {
  if (!points.length || w <= 0 || h <= 0) return;
  const px = points.map((p) => toPixel(p, w, h));
  if (px.length === 1) {
    ctx.beginPath();
    ctx.arc(px[0].x, px[0].y, 1.5, 0, Math.PI * 2);
    ctx.fillStyle = ctx.strokeStyle as string;
    ctx.fill();
    return;
  }
  ctx.beginPath();
  ctx.moveTo(px[0].x, px[0].y);
  if (px.length === 2) {
    ctx.lineTo(px[1].x, px[1].y);
  } else {
    for (let i = 1; i < px.length - 1; i++) {
      const c = px[i];
      const n = px[i + 1];
      ctx.quadraticCurveTo(c.x, c.y, (c.x + n.x) / 2, (c.y + n.y) / 2);
    }
    const last = px[px.length - 1];
    ctx.lineTo(last.x, last.y);
  }
  ctx.stroke();
}

function redrawCanvas(
  canvas: HTMLCanvasElement,
  strokes: Point[][],
  dpr: number,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (w <= 0 || h <= 0) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = "#111827";
  ctx.lineWidth = 2.75;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const stroke of strokes) drawSmoothStroke(ctx, stroke, w, h);
}

function SignatureSurface({
  height,
  t,
  strokes,
  onCommit,
  onDrawingChange,
  active,
  className,
}: {
  height: number;
  t: (k: string) => string;
  strokes: Point[][];
  onCommit: (strokes: Point[][]) => void;
  onDrawingChange?: (drawing: boolean) => void;
  active: boolean;
  className?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const current = useRef<Point[]>([]);
  const dpr = useRef(1);
  const lastPixel = useRef<Point | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [ready, setReady] = useState(false);

  const syncSize = useCallback(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return false;
    const w = wrap.clientWidth;
    if (w <= 0) return false;
    dpr.current = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(w * dpr.current);
    canvas.height = Math.round(height * dpr.current);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${height}px`;
    redrawCanvas(canvas, strokes, dpr.current);
    setReady(true);
    return true;
  }, [height, strokes]);

  useEffect(() => {
    let raf = 0;
    const trySync = () => {
      if (!syncSize()) raf = requestAnimationFrame(trySync);
    };
    trySync();
    const ro = new ResizeObserver(() => syncSize());
    if (wrapRef.current) ro.observe(wrapRef.current);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [syncSize]);

  const commitStroke = useCallback(() => {
    if (!current.current.length) return;
    const next = [...strokes, [...current.current]];
    current.current = [];
    lastPixel.current = null;
    onCommit(next);
  }, [onCommit, strokes]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas || canvas.clientWidth <= 0) return;
    canvas.setPointerCapture(e.pointerId);
    drawing.current = true;
    setIsDrawing(true);
    onDrawingChange?.(true);
    const pt = getNormPoint(canvas, e);
    current.current = [pt];
    lastPixel.current = toPixel(pt, canvas.clientWidth, canvas.clientHeight);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || canvas.clientWidth <= 0) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const pt = getNormPoint(canvas, e);
    current.current.push(pt);
    const pixel = toPixel(pt, w, h);
    ctx.setTransform(dpr.current, 0, 0, dpr.current, 0, 0);
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 2.75;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (lastPixel.current) {
      ctx.beginPath();
      ctx.moveTo(lastPixel.current.x, lastPixel.current.y);
      ctx.lineTo(pixel.x, pixel.y);
      ctx.stroke();
    }
    lastPixel.current = pixel;
  };

  const endStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    drawing.current = false;
    setIsDrawing(false);
    onDrawingChange?.(false);
    try {
      canvasRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      /* already released */
    }
    commitStroke();
  };

  const hasInk = strokes.length > 0 || isDrawing;

  return (
    <div
      ref={wrapRef}
      className={cn(
        "relative rounded-lg border-2 bg-white transition-colors overflow-hidden",
        active ? "border-primary ring-2 ring-primary/20" : "border-border",
        !ready && "opacity-0",
        className,
      )}
      style={{ height, minHeight: height }}
    >
      {!hasInk && ready && (
        <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center gap-1.5 text-muted-foreground/70 select-none">
          <PenLine size={22} strokeWidth={1.5} />
          <span className="text-xs">{t("signature_placeholder")}</span>
        </div>
      )}
      <div
        className="pointer-events-none absolute inset-x-6 bottom-[22%] z-0 border-b border-dashed border-muted-foreground/25"
        aria-hidden
      />
      <canvas
        ref={canvasRef}
        className="absolute inset-0 z-10 block w-full h-full touch-none cursor-crosshair"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endStroke}
        onPointerCancel={endStroke}
      />
    </div>
  );
}

export const SignaturePad = forwardRef<
  SignaturePadHandle,
  {
    t: (k: string) => string;
    onChange?: (hasSignature: boolean) => void;
    height?: number;
    className?: string;
  }
>(function SignaturePad({ t, onChange, height = 140, className }, ref) {
  const [strokes, setStrokes] = useState<Point[][]>([]);
  const [drawing, setDrawing] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const exportCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const hasSignature = strokes.length > 0;

  const handleCommit = useCallback(
    (next: Point[][]) => {
      setStrokes(next);
      const hasInk = next.length > 0;
      onChange?.(hasInk);
    },
    [onChange],
  );

  const clear = useCallback(() => {
    setStrokes([]);
    onChange?.(false);
  }, [onChange]);

  const undo = useCallback(() => {
    setStrokes((prev) => {
      const next = prev.slice(0, -1);
      onChange?.(next.length > 0);
      return next;
    });
  }, [onChange]);

  const syncExportCanvas = useCallback(() => {
    let exportCanvas = exportCanvasRef.current;
    if (!exportCanvas) {
      exportCanvas = document.createElement("canvas");
      exportCanvasRef.current = exportCanvas;
    }
    const w = 640;
    const h = 180;
    exportCanvas.width = w;
    exportCanvas.height = h;
    const ctx = exportCanvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 2.75;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const stroke of strokes) drawSmoothStroke(ctx, stroke, w, h);
  }, [strokes]);

  useImperativeHandle(ref, () => ({
    isEmpty: () => strokes.length === 0,
    clear,
    toDataURL: (type = "image/png") => {
      if (strokes.length === 0) return null;
      syncExportCanvas();
      return exportCanvasRef.current?.toDataURL(type) ?? null;
    },
  }), [clear, strokes.length, syncExportCanvas]);

  const toolbar = (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant="ghost"
        className="text-xs px-2.5 py-1.5 h-8"
        disabled={!hasSignature}
        onClick={undo}
      >
        <Undo2 size={14} />
        {t("signature_undo")}
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="text-xs px-2.5 py-1.5 h-8"
        disabled={!hasSignature}
        onClick={clear}
      >
        <Eraser size={14} />
        {t("clear_signature")}
      </Button>
      <div className="ms-auto flex items-center gap-2">
        {hasSignature && (
          <span className="inline-flex items-center gap-1 text-xs text-success">
            <CheckCircle2 size={14} />
            {t("signature_captured")}
          </span>
        )}
        <Button
          type="button"
          variant="secondary"
          className="text-xs px-2.5 py-1.5 h-8"
          onClick={() => setExpanded(true)}
        >
          <Maximize2 size={14} />
          {t("signature_expand")}
        </Button>
      </div>
    </div>
  );

  return (
    <div className={cn("space-y-2", className)}>
      <SignatureSurface
        height={height}
        t={t}
        strokes={strokes}
        onCommit={handleCommit}
        onDrawingChange={setDrawing}
        active={drawing && !expanded}
      />
      {toolbar}

      <SidePanel
        open={expanded}
        onClose={() => setExpanded(false)}
        title={t("signature")}
        subtitle={t("signature_expand_hint")}
        widthClass="max-w-3xl"
        zClass="z-[60]"
      >
        {expanded && (
          <SignatureSurface
            height={280}
            t={t}
            strokes={strokes}
            onCommit={handleCommit}
            onDrawingChange={setDrawing}
            active={drawing}
          />
        )}
        <div className="flex flex-wrap gap-2 pt-3 mt-auto">
          <Button type="button" variant="ghost" className="text-xs" disabled={!hasSignature} onClick={undo}>
            <Undo2 size={14} /> {t("signature_undo")}
          </Button>
          <Button type="button" variant="ghost" className="text-xs" disabled={!hasSignature} onClick={clear}>
            <Eraser size={14} /> {t("clear_signature")}
          </Button>
          <Button type="button" className="ms-auto" onClick={() => setExpanded(false)}>
            {t("signature_done")}
          </Button>
        </div>
      </SidePanel>
    </div>
  );
});
