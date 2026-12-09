import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from "react";
import type { Borda, Luz, Mapa } from "masmorra/v2";
import { ESTILO_CADERNO, ESTILO_NOTURNO, desenharMapa, tamanhoEmPixelsV2 } from "masmorra/v2/desenho";
import { doorAtEdge, leafAreaAt, lightNearPoint, nearestEdgeAt, objectNearPoint, wallAtEdge } from "../canvasInteraction";
import type { StyleId } from "../urlState";
import { drawGhostObject } from "./PreviewSwatches";

export const TILE_PX = 36;

export type EditTool = "pan" | "rename" | "object" | "terrain" | "door" | "wall" | "light";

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
  mostrarAreas: boolean;
  tool: EditTool;
  spacePan: boolean;
  objectType: string;
  objectRotation: number;
  lightColor: Luz["cor"];
  lightRadius: number;
  highlightedAreaId: string | null;
  focusSignal: { seq: number; x: number; y: number };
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
  mostrarAreas,
  tool,
  spacePan,
  objectType,
  objectRotation,
  lightColor,
  lightRadius,
  highlightedAreaId,
  focusSignal,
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
  const effectiveTool: EditTool = spacePan ? "pan" : tool;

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

  useEffect(() => {
    if (focusSignal.seq === 0) return;
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const isMobile = rect.width <= 820;
    const targetCx = isMobile ? rect.width / 2 : (rect.width - 330) / 2;
    const targetCy = isMobile ? rect.height * 0.38 : rect.height / 2;
    setView((prev) => {
      const nextScale = Math.max(prev.scale, 1);
      onScaleChange(nextScale);
      return {
        scale: nextScale,
        x: targetCx - focusSignal.x * TILE_PX * nextScale,
        y: targetCy - focusSignal.y * TILE_PX * nextScale,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusSignal.seq]);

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
      mostrarAreas,
    });
  }, [mapa, estilo, grade, mostrarSecretas, mostrarAreas, dims.largura, dims.altura, canvasRefOut]);

  // Draw hover indicator & highlighted area on overlay canvas
  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    overlay.width = dims.largura;
    overlay.height = dims.altura;
    const ctx = overlay.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, overlay.width, overlay.height);

    if (highlightedAreaId) {
      const area = mapa.areas.find((a) => a.id === highlightedAreaId);
      if (area) {
        ctx.fillStyle = "rgba(196, 154, 69, 0.28)";
        for (const c of area.casas) {
          ctx.fillRect(c.x * TILE_PX, c.y * TILE_PX, TILE_PX, TILE_PX);
        }
      }
    }

    if (!hoverPoint || effectiveTool === "pan") return;

    const tx = Math.floor(hoverPoint.fx);
    const ty = Math.floor(hoverPoint.fy);
    if (tx < 0 || ty < 0 || tx >= mapa.largura || ty >= mapa.altura) return;

    if (effectiveTool === "rename") {
      const area = leafAreaAt(mapa, { x: tx, y: ty });
      if (!area) return;
      ctx.fillStyle = "rgba(184, 66, 43, 0.18)";
      for (const c of area.casas) {
        ctx.fillRect(c.x * TILE_PX, c.y * TILE_PX, TILE_PX, TILE_PX);
      }
      return;
    }

    if (effectiveTool === "terrain") {
      ctx.fillStyle = "rgba(184, 66, 43, 0.24)";
      ctx.fillRect(tx * TILE_PX, ty * TILE_PX, TILE_PX, TILE_PX);
      ctx.strokeStyle = "#b8422b";
      ctx.lineWidth = 2;
      ctx.strokeRect(tx * TILE_PX + 1, ty * TILE_PX + 1, TILE_PX - 2, TILE_PX - 2);
      return;
    }

    if (effectiveTool === "object") {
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

    if (effectiveTool === "door" || effectiveTool === "wall") {
      const borda = nearestEdgeAt(mapa, hoverPoint.fx, hoverPoint.fy);
      if (!borda) return;
      const existing = effectiveTool === "door" ? Boolean(doorAtEdge(mapa, borda)) : wallAtEdge(mapa, borda);
      ctx.strokeStyle = existing ? "#b8422b" : effectiveTool === "wall" ? "#2e5a44" : "#c49a45";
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
      return;
    }

    if (effectiveTool === "light") {
      const existing = lightNearPoint(mapa, hoverPoint.fx, hoverPoint.fy);
      if (existing) {
        ctx.strokeStyle = "#b8422b";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(existing.luz.pos.x * TILE_PX, existing.luz.pos.y * TILE_PX, TILE_PX * 0.55, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        const cx = (tx + 0.5) * TILE_PX;
        const cy = (ty + 0.5) * TILE_PX;
        const r = lightRadius * TILE_PX;
        const color =
          lightColor === "magia"
            ? "rgba(110, 150, 255, 0.35)"
            : lightColor === "dia"
              ? "rgba(255, 248, 210, 0.35)"
              : "rgba(255, 168, 60, 0.38)";
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        grad.addColorStop(0, color);
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = lightColor === "magia" ? "#5a82e8" : lightColor === "dia" ? "#c49a45" : "#d97724";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(cx, cy, TILE_PX * 0.28, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }, [hoverPoint, effectiveTool, objectType, objectRotation, lightColor, lightRadius, highlightedAreaId, estilo, mapa, dims.largura, dims.altura]);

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
    if (effectiveTool === "pan" || e.buttons === 4 || ds.moved) {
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
    if (!ds || ds.moved || effectiveTool === "pan") return;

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
    effectiveTool !== "pan"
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
