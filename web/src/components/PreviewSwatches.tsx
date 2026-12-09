import type { Mapa, Porta, Terreno } from "masmorra/v2";
import { ESTILO_CADERNO, ESTILO_NOTURNO, desenharMapa } from "masmorra/v2/desenho";
import type { StyleId } from "../urlState";

const thumbCache = new Map<string, string>();

function styleOf(id: StyleId) {
  return id === "noturno" ? ESTILO_NOTURNO : ESTILO_CADERNO;
}

function renderMiniMap(mapa: Mapa, estilo: StyleId, tilePx: number, mostrarSecretas = true): string {
  const canvas = document.createElement("canvas");
  canvas.width = mapa.largura * tilePx;
  canvas.height = mapa.altura * tilePx;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  desenharMapa(ctx, mapa, {
    tamanhoCasa: tilePx,
    estilo: styleOf(estilo),
    grade: false,
    mostrarSecretas,
  });
  return canvas.toDataURL();
}

export function getObjectThumb(tipo: string, estilo: StyleId, rotacao = 0): string {
  const key = `obj:${estilo}:${tipo}:${rotacao}`;
  const cached = thumbCache.get(key);
  if (cached) return cached;

  const mapa: Mapa = {
    versao: 2,
    cenario: "casa",
    semente: `thumb-${tipo}`,
    largura: 1,
    altura: 1,
    terreno: ["."],
    paredes: [],
    portas: [],
    areas: [{ id: "a1", nome: "A", tipo: "comodo", casas: [{ x: 0, y: 0 }] }],
    objetos: [
      {
        id: "o1",
        tipo,
        pos: { x: 0.5, y: 0.5 },
        tamanho: { w: 0.82, h: 0.82 },
        rotacao,
        area: "a1",
        variacao: 0.3,
      },
    ],
    luzes: [],
  };
  const url = renderMiniMap(mapa, estilo, 44, false);
  thumbCache.set(key, url);
  return url;
}

export function getTerrainThumb(terreno: Terreno, estilo: StyleId): string {
  const key = `ter:${estilo}:${terreno}`;
  const cached = thumbCache.get(key);
  if (cached) return cached;

  const row = terreno.repeat(3);
  const mapa: Mapa = {
    versao: 2,
    cenario: terreno === "#" ? "masmorra" : "floresta",
    semente: `thumb-t-${terreno}`,
    largura: 3,
    altura: 3,
    terreno: [row, row, row],
    paredes: [],
    portas: [],
    areas:
      terreno === "#" || terreno === "W" || terreno === "C"
        ? []
        : [{ id: "a1", nome: "A", tipo: "sala", casas: [{ x: 1, y: 1 }] }],
    objetos: [],
    luzes: [],
  };
  const url = renderMiniMap(mapa, estilo, 18, false);
  thumbCache.set(key, url);
  return url;
}

export function getDoorThumb(tipo: Porta["tipo"], estilo: StyleId): string {
  const key = `door:${estilo}:${tipo}`;
  const cached = thumbCache.get(key);
  if (cached) return cached;

  const mapa: Mapa = {
    versao: 2,
    cenario: "masmorra",
    semente: `thumb-d-${tipo}`,
    largura: 3,
    altura: 2,
    terreno: ["...", "..."],
    paredes: [
      { x: 0, y: 1, lado: "n" },
      { x: 2, y: 1, lado: "n" },
    ],
    portas: [{ id: "p1", borda: { x: 1, y: 1, lado: "n" }, areas: ["a1", "a2"], tipo }],
    areas: [
      { id: "a1", nome: "A", tipo: "sala", casas: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }] },
      { id: "a2", nome: "B", tipo: "sala", casas: [{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }] },
    ],
    objetos: [],
    luzes: [],
  };
  const url = renderMiniMap(mapa, estilo, 22, true);
  thumbCache.set(key, url);
  return url;
}

export function drawGhostObject(
  ctx: CanvasRenderingContext2D,
  tipo: string,
  estilo: StyleId,
  tileX: number,
  tileY: number,
  tilePx: number,
  rotacao: number,
): void {
  const mapa: Mapa = {
    versao: 2,
    cenario: "casa",
    semente: `ghost-${tipo}`,
    largura: 1,
    altura: 1,
    terreno: ["."],
    paredes: [],
    portas: [],
    areas: [{ id: "a1", nome: "A", tipo: "comodo", casas: [{ x: 0, y: 0 }] }],
    objetos: [
      {
        id: "o1",
        tipo,
        pos: { x: 0.5, y: 0.5 },
        tamanho: { w: 0.85, h: 0.85 },
        rotacao,
        area: "a1",
        variacao: 0.3,
      },
    ],
    luzes: [],
  };
  const off = document.createElement("canvas");
  off.width = tilePx;
  off.height = tilePx;
  const octx = off.getContext("2d");
  if (!octx) return;
  desenharMapa(octx, mapa, { tamanhoCasa: tilePx, estilo: styleOf(estilo), grade: false });
  ctx.save();
  ctx.globalAlpha = 0.72;
  ctx.drawImage(off, tileX * tilePx, tileY * tilePx);
  ctx.strokeStyle = "#b8422b";
  ctx.lineWidth = 2;
  ctx.strokeRect(tileX * tilePx + 1, tileY * tilePx + 1, tilePx - 2, tilePx - 2);
  ctx.restore();
}
