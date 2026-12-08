import type { Grade, Pos } from "../tipos";
/**
 * Máscara de 4 vizinhos da MESMA letra: N=1, L=2, S=4, O=8 (0..15).
 * Fora da grade conta como "diferente" (bit 0).
 */
export declare function mascaraVizinhos(grade: Grade, pos: Pos, letra: string): number;
/** Hash determinístico de uma posição (para escolher variações). */
export declare function hashPos(x: number, y: number): number;
