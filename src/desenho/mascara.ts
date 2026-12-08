import type { Grade, Pos } from "../tipos";
import { BIT_L, BIT_N, BIT_O, BIT_S } from "./tileset.js";

function letraEm(grade: Grade, x: number, y: number): string | undefined {
  if (x < 0 || y < 0 || x >= grade.largura || y >= grade.altura) return undefined;
  return grade.casas[y]?.[x];
}

/**
 * Máscara de 4 vizinhos da MESMA letra: N=1, L=2, S=4, O=8 (0..15).
 * Fora da grade conta como "diferente" (bit 0).
 */
export function mascaraVizinhos(grade: Grade, pos: Pos, letra: string): number {
  let m = 0;
  if (letraEm(grade, pos.x, pos.y - 1) === letra) m |= BIT_N;
  if (letraEm(grade, pos.x + 1, pos.y) === letra) m |= BIT_L;
  if (letraEm(grade, pos.x, pos.y + 1) === letra) m |= BIT_S;
  if (letraEm(grade, pos.x - 1, pos.y) === letra) m |= BIT_O;
  return m;
}

/** Hash determinístico de uma posição (para escolher variações). */
export function hashPos(x: number, y: number): number {
  let h = Math.imul(x + 1, 73856093) ^ Math.imul(y + 1, 19349663);
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  return (h ^ (h >>> 15)) >>> 0;
}
