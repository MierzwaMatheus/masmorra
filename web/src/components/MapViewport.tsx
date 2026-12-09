import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from "react";
import type { Borda, Mapa } from "masmorra/v2";
import { ESTILO_CADERNO, ESTILO_NOTURNO, desenharMapa, tamanhoEmPixelsV2 } from "masmorra/v2/desenho";
import { doorAtEdge, leafAreaAt, nearestEdgeAt, objectNearPoint } from "../canvasInteraction";
import type { StyleId } from "../urlState";
import { drawGhostObject } from "./PreviewSwatches";

export const TILE_PX = 36;

export type EditTool = "pan" | "rename" | "object" | "terrain" | "door";

export type MapClickPayload = {
  fx: number;
  fy: number;
  tileX: number;
  tileY: number;
  borda: Borda | null;
};

type ViewTransform = {
  x: number;
  y: number;
  scale: number;
};

type Props = {
  mapa: Mapa;
  estilo: StyleId;
  grade: boolean;
  mostrarSecretas: boolean;
  tool: EditTool;
  objectType: string;
  objectRotation: number;
  fitTrigger: number;
  zoomDeltaSignal: { seq: number; factor: number };
  onScaleChange: (scale: number) => void;
  onMapClick: (payload: MapClickPayload) => void;
  canvasRefOut: React.RefObject<HTMLCanvasElement | null>;
};

export function MapViewport({
  mapa,
  estilo,
  grade,
  mostrarSecretas,
  tool,
  objectType,
  objectRotation,
  fitTrigger,
  zoomDeltaSignal,
  onScaleChange,
  onMapClick,
  canvasRefOut,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState<ViewTransform>({ x: 40, y: 40, scale: 1 });
  const [dragging, setDragging] = useState(false);
  const dragState = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const [hoverPoint, setHoverPoint] = useState<{ fx: number; fy: number } | null>(null);

  const dims = tamanhoEmPixelsV2(mapa, TILE_PX);

  const fitToScreen = () => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const isMobile = rect.width <= 820;
    const padX = isMobile ? 28 : 420;
    const padY = isMobile ? 240 : 140;
    const availW = Math.max(200, rect.width - padX);
    const availH = Math.max(200, rect.height - padY);
    const scale = Math.min(availW / dims.largura, availH / dims.altura, 1.35);
    const clamped = Math.max(0.25, Math.round(scale * 100) / 100);
    const offsetX = isMobile
      ? (rect.width - dims.largura * clamped) / 2
      : Math.max(24, (rect.width - 330 - dims.largura * clamped) / 2);
    const offsetY = isMobile
      ? Math.max(66, (rect.height * 0.56 - dims.altura * clamped) / 2)
      : Math.max(24, (rect.height - dims.altura * clamped) / 2);
    setView({ x: offsetX, y: offsetY, scale: clamped });
    onScaleChange(clamped);
  };

  useEffect(() => {
    fitToScreen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapa.largura, mapa.altura, fitTrigger]);

  useEffect(() => {
    if (zoomDeltaSignal.seq === 0) return;
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    setView((prev) => {
      const nextScale = Math.min(3.5, Math.max(0.2, prev.scale * zoomDeltaSignal.factor));
      const ratio = nextScale / prev.scale;
      const next = {
        scale: nextScale,
        x: cx - (cx - prev.x) * ratio,
        y: cy - (cy - prev.y) * ratio,
      };
      onScaleChange(nextScale);
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoomDeltaSignal.seq]);

  // Draw map onto main canvas
  useEffect(() => {
    const canvas = canvasRefOut.current;
    if (!canvas) return;
    canvas.width = dims.largura;
    canvas.height = dims.altura;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    desenharMapa(ctx, mapa, {
      tamanhoCasa: TILE_PX,
      estilo: estilo === "noturno" ? ESTILO_NOTURNO : ESTILO_CADERNO,
      grade,
      mostrarSecretas,
    });
  }, [mapa, estilo, grade, mostrarSecretas, dims.largura, dims.altura, canvasRefOut]);

  // Draw hover indicator on overlay canvas
  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    overlay.width = dims.largura;
    overlay.height = dims.altura;
    const ctx = overlay.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, overlay.width, overlay.height);
    if (!hoverPoint || tool === "pan") return;

    const tx = Math.floor(hoverPoint.fx);
    const ty = Math.floor(hoverPoint.fy);
    if (tx < 0 || ty < 0 || tx >= mapa.largura || ty >= mapa.altura) return;

    if (tool === "rename") {
      const area = leafAreaAt(mapa, { x: tx, y: ty });
      if (!area) return;
      ctx.fillStyle = "rgba(184, 66, 43, 0.18)";
      for (const c of area.casas) {
        ctx.fillRect(c.x * TILE_PX, c.y * TILE_PX, TILE_PX, TILE_PX);
      }
      return;
    }

    if (tool === "terrain") {
      ctx.fillStyle = "rgba(184, 66, 43, 0.24)";
      ctx.fillRect(tx * TILE_PX, ty * TILE_PX, TILE_PX, TILE_PX);
      ctx.strokeStyle = "#b8422b";
      ctx.lineWidth = 2;
      ctx.strokeRect(tx * TILE_PX + 1, ty * TILE_PX + 1, TILE_PX - 2, TILE_PX - 2);
      return;
    }

    if (tool === "object") {
      const existing = objectNearPoint(mapa, hoverPoint.fx, hoverPoint.fy);
      if (existing) {
        ctx.strokeStyle = "#b8422b";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(existing.pos.x * TILE_PX, existing.pos.y * TILE_PX, TILE_PX * 0.45, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        drawGhostObject(ctx, objectType, estilo, tx, ty, TILE_PX, objectRotation);
      }
      return;
    }

    if (tool === "door") {
      const borda = nearestEdgeAt(mapa, hoverPoint.fx, hoverPoint.fy);
      if (!borda) return;
      const existing = doorAtEdge(mapa, borda);
      ctx.strokeStyle = existing ? "#b8422b" : "#c49a45";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      if (borda.lado === "n") {
        ctx.moveTo(borda.x * TILE_PX, borda.y * TILE_PX);
        ctx.lineTo((borda.x + 1) * TILE_PX, borda.y * TILE_PX);
      } else {
        ctx.moveTo(borda.x * TILE_PX, borda.y * TILE_PX);
        ctx.lineTo(borda.x * TILE_PX, (borda.y + 1) * TILE_PX);
      }
      ctx.stroke();
    }
  }, [hoverPoint, tool, objectType, objectRotation, estilo, mapa, dims.largura, dims.altura]);

  const toMapCoords = (clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const px = (clientX - rect.left - view.x) / view.scale;
    const py = (clientY - rect.top - view.y) / view.scale;
    return { fx: px / TILE_PX, fy: py / TILE_PX };
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.button !== 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragState.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: view.x,
      originY: view.y,
      moved: false,
    };
    setDragging(true);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const coords = toMapCoords(e.clientX, e.clientY);
    setHoverPoint(coords);

    const ds = dragState.current;
    if (!ds || ds.pointerId !== e.pointerId) return;
    const dx = e.clientX - ds.startX;
    const dy = e.clientY - ds.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      ds.moved = true;
    }
    if (tool === "pan" || e.buttons === 4 || ds.moved) {
      setView((prev) => ({
        ...prev,
        x: ds.originX + dx,
        y: ds.originY + dy,
      }));
    }
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const ds = dragState.current;
    dragState.current = null;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (!ds || ds.moved || tool === "pan") return;

    const coords = toMapCoords(e.clientX, e.clientY);
    if (!coords) return;
    const tileX = Math.floor(coords.fx);
    const tileY = Math.floor(coords.fy);
    if (tileX < 0 || tileY < 0 || tileX >= mapa.largura || tileY >= mapa.altura) return;

    onMapClick({
      fx: coords.fx,
      fy: coords.fy,
      tileX,
      tileY,
      borda: nearestEdgeAt(mapa, coords.fx, coords.fy),
    });
  };

  const handleWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    setView((prev) => {
      const nextScale = Math.min(3.5, Math.max(0.2, prev.scale * factor));
      const ratio = nextScale / prev.scale;
      onScaleChange(nextScale);
      return {
        scale: nextScale,
        x: cx - (cx - prev.x) * ratio,
        y: cy - (cy - prev.y) * ratio,
      };
    });
  };

  const cursorClass =
    tool !== "pan"
      ? "cursor-crosshair"
      : dragging
        ? "cursor-grabbing"
        : "cursor-grab";

  return (
    <div
      ref={containerRef}
      className={`map-viewport ${cursorClass}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        dragState.current = null;
        setDragging(false);
      }}
      onPointerLeave={() => setHoverPoint(null)}
      onWheel={handleWheel}
    >
      <div
        className="map-stage"
        style={{
          width: dims.largura,
          height: dims.altura,
          transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})`,
        }}
      >
        <canvas ref={canvasRefOut} className="map-canvas" />
        <canvas ref={overlayRef} className="map-hover-overlay" />
      </div>
    </div>
  );
}
