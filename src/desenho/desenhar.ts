import type { Casa, Grade, Pos } from "../tipos";
import { hashPos, mascaraVizinhos } from "./mascara.js";
import type { Recorte, Tileset } from "./tileset.js";

export type OpcoesDesenho = {
  /** Lado de cada casa em pixels do canvas. */
  tamanhoCasa: number;
  /** Ids das salas a esmaecer (o mestre vê salas ocultas). */
  escurecerSalas?: Set<string>;
  /** Linhas da grade (padrão true). */
  grade?: boolean;
  corGrade?: string;
};

export const COR_GRADE_PADRAO = "rgba(0,0,0,0.18)";
export const COR_VEU = "rgba(0,0,0,0.62)";
const COR_FALTA = "#ff00ff";

export function tamanhoEmPixels(grade: Grade, tamanhoCasa: number): { largura: number; altura: number } {
  return { largura: grade.largura * tamanhoCasa, altura: grade.altura * tamanhoCasa };
}

function ehRecorte(v: unknown): v is Recorte {
  return typeof v === "object" && v !== null && "w" in v && "h" in v;
}

/** Resolve a entrada de uma casa para um recorte ou cor. */
export function resolverCasa(grade: Grade, tileset: Tileset, pos: Pos, letra: Casa): Recorte | string {
  const e = tileset.casas[letra];
  if (e === undefined) return COR_FALTA;
  if (typeof e === "string") return e;
  if (Array.isArray(e)) {
    if (e.length === 0) return COR_FALTA;
    return e[hashPos(pos.x, pos.y) % e.length] ?? COR_FALTA;
  }
  if (ehRecorte(e)) return e;
  return e.porMascara[mascaraVizinhos(grade, pos, letra)] ?? COR_FALTA;
}

function pintar(
  ctx: CanvasRenderingContext2D,
  tileset: Tileset,
  alvo: Recorte | string,
  dx: number,
  dy: number,
  lado: number,
): void {
  if (typeof alvo === "string" || !tileset.imagem) {
    ctx.fillStyle = typeof alvo === "string" ? alvo : COR_FALTA;
    ctx.fillRect(dx, dy, lado, lado);
    return;
  }
  ctx.drawImage(tileset.imagem, alvo.x, alvo.y, alvo.w, alvo.h, dx, dy, lado, lado);
}

const ehSemImagem = (t: Tileset) => !t.imagem;

export function desenhar(
  ctx: CanvasRenderingContext2D,
  grade: Grade,
  tileset: Tileset,
  opcoes: OpcoesDesenho,
): void {
  const t = opcoes.tamanhoCasa;
  const { largura, altura } = tamanhoEmPixels(grade, t);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, largura, altura);

  // 1. casas
  for (let y = 0; y < grade.altura; y++) {
    for (let x = 0; x < grade.largura; x++) {
      const letra = (grade.casas[y]?.[x] ?? "#") as Casa;
      pintar(ctx, tileset, resolverCasa(grade, tileset, { x, y }, letra), x * t, y * t, t);
      if (letra === "W" && ehSemImagem(tileset)) {
        ctx.strokeStyle = "#2b2d33";
        ctx.lineWidth = 1;
        ctx.strokeRect(x * t + 0.5, y * t + 0.5, t - 1, t - 1);
      }
    }
  }

  // 2. portas
  for (const p of grade.portas) {
    const alvo = p.secreta ? tileset.portas.secreta : tileset.portas.aberta;
    const m = Math.max(1, Math.round(t * 0.15));
    pintar(ctx, tileset, alvo, p.pos.x * t + m, p.pos.y * t + m, t - 2 * m);
    if (p.secreta && ehSemImagem(tileset)) {
      ctx.strokeStyle = "#d9c2f2";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 2]);
      ctx.strokeRect(p.pos.x * t + m + 0.5, p.pos.y * t + m + 0.5, t - 2 * m - 1, t - 2 * m - 1);
      ctx.setLineDash([]);
    }
  }

  // 3. objetos (cor + inicial centralizada quando sem imagem)
  for (const o of grade.objetos) {
    const alvo = tileset.objetos[o.tipo] ?? tileset.objetoPadrao;
    const m = Math.max(1, Math.round(t * 0.12));
    pintar(ctx, tileset, alvo, o.pos.x * t + m, o.pos.y * t + m, t - 2 * m);
    if (ehSemImagem(tileset) && o.tipo.length > 0) {
      ctx.fillStyle = "#ffffff";
      ctx.font = `bold ${Math.max(6, Math.round(t * 0.5))}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(o.tipo.charAt(0).toUpperCase(), o.pos.x * t + t / 2, o.pos.y * t + t / 2);
    }
  }

  // 4. linhas da grade
  if (opcoes.grade !== false) {
    ctx.strokeStyle = opcoes.corGrade ?? COR_GRADE_PADRAO;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= grade.largura; x++) {
      ctx.moveTo(x * t + 0.5, 0);
      ctx.lineTo(x * t + 0.5, altura);
    }
    for (let y = 0; y <= grade.altura; y++) {
      ctx.moveTo(0, y * t + 0.5);
      ctx.lineTo(largura, y * t + 0.5);
    }
    ctx.stroke();
  }

  // 5. véu sobre as salas escurecidas (casas da sala e seus corredores)
  const esc = opcoes.escurecerSalas;
  if (esc && esc.size > 0) {
    ctx.fillStyle = COR_VEU;
    const veu = (c: Pos) => ctx.fillRect(c.x * t, c.y * t, t, t);
    for (const s of grade.salas) if (esc.has(s.id)) s.casas.forEach(veu);
    for (const c of grade.corredores) if (esc.has(c.sala)) c.casas.forEach(veu);
  }
}

