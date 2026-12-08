import { type Aleatorio } from "../../rng.js";
export type Pt = {
    x: number;
    y: number;
};
/** Ruído estável em [-1, 1] para uma posição (inteira ou não) a partir da semente numérica. */
export declare function ruido(base: number, a: number, b: number, c?: number): number;
/** Fonte de aleatoriedade do desenho: tudo derivado da semente do mapa. */
export declare class Sorte {
    readonly semente: string;
    readonly base: number;
    constructor(semente: string);
    /** Gerador para um ponto da grade e uma camada. */
    em(camada: string, x: number, y: number): Aleatorio;
    /** Tremido estável de um vértice (mesmo valor para quem compartilha o vértice). */
    tremido(x: number, y: number, canal: number): number;
}
/** Linha tremida: desvio perpendicular estável nos pontos intermediários, extremos fixos. */
export declare function linhaTremida(sorte: Sorte, a: Pt, b: Pt, amp: number, passo: number, canal?: number): Pt[];
export declare function caminho(ctx: CanvasRenderingContext2D, pts: readonly Pt[], fechar?: boolean): void;
/** Caminho suave (quadráticas pelos pontos médios) por uma lista de pontos. */
export declare function caminhoSuave(ctx: CanvasRenderingContext2D, pts: readonly Pt[], fechar: boolean): void;
/** Ponto de contorno: `fixo` não é arredondado (canto de parede); `parede` vale para o segmento que sai dele. */
export type PtContorno = Pt & {
    fixo: boolean;
    parede: boolean;
};
/**
 * Chaikin em laço fechado respeitando pontos fixos: cantos livres viram curva,
 * cantos fixos (encontro com parede) ficam vivos.
 */
export declare function chaikinFechado(pts: readonly PtContorno[], iteracoes: number): PtContorno[];
/** Elipse/círculo serrilhado: raio com tremido, `pontas` dentes. */
export declare function blob(sorte: Sorte, cx: number, cy: number, r: number, pontas: number, amp: number, canal: number): Pt[];
