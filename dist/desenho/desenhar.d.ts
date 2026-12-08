import type { Casa, Grade, Pos } from "../tipos";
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
export declare const COR_GRADE_PADRAO = "rgba(0,0,0,0.18)";
export declare const COR_VEU = "rgba(0,0,0,0.62)";
export declare function tamanhoEmPixels(grade: Grade, tamanhoCasa: number): {
    largura: number;
    altura: number;
};
/** Resolve a entrada de uma casa para um recorte ou cor. */
export declare function resolverCasa(grade: Grade, tileset: Tileset, pos: Pos, letra: Casa): Recorte | string;
export declare function desenhar(ctx: CanvasRenderingContext2D, grade: Grade, tileset: Tileset, opcoes: OpcoesDesenho): void;
