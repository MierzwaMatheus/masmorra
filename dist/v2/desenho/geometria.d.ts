import type { Borda, Mapa } from "../tipos.js";
import type { Pt } from "./traco.js";
export declare const chaveBorda: (b: Borda) => string;
/** Casa dentro da grade e não maciça ("#"). */
export declare function andavel(mapa: Mapa, x: number, y: number): boolean;
export declare function letra(mapa: Mapa, x: number, y: number): string;
/** Vértices (extremos) de uma borda. */
export declare function extremos(b: Borda): [Pt, Pt];
/** Laço do contorno entre andável e maciço: vértices da grade e, por segmento que sai do vértice, a borda. */
export type Laco = {
    pts: Pt[];
    bordas: string[];
};
/**
 * Laços fechados da fronteira andável/maciço (fora da grade conta como maciço).
 * Sentido horário na tela (andável à direita); nos pontos de sela vira à direita para separar casas na diagonal.
 */
export declare function lacosContorno(mapa: Mapa): Laco[];
/** Laços da fronteira de uma região qualquer de casas (mesmo sentido e regra de sela de `lacosContorno`). */
export declare function lacos(mapa: Mapa, dentro: (x: number, y: number) => boolean): Laco[];
/** Distância (Chebyshev, em casas) de cada casa maciça até a casa andável mais próxima; andável = 0. */
export declare function distanciaAoChao(mapa: Mapa, limite: number): number[];
/** Une bordas de parede em cadeias contínuas (cantos unidos); cada cadeia é uma lista de vértices. */
export declare function cadeiasDeParede(bordas: readonly Borda[]): Pt[][];
