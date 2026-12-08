import type { Casa, Grade, Pos, Retangulo } from "./tipos.js";
/** Chave textual de uma posição, para usar em Set/Map. */
export declare const chave: (p: Pos) => string;
export declare const VIZINHOS4: readonly Pos[];
export declare const vizinhos4: (p: Pos) => Pos[];
/** Casas que bloqueiam passagem (como no `connected` do Antares, mais a rocha). */
export declare const bloqueia: (c: string | undefined) => boolean;
/** Casas de chão: precisam pertencer a exatamente uma área. */
export declare const ehChao: (c: string | undefined) => boolean;
/** Cópia profunda (a grade é JSON puro). */
export declare const clonar: (g: Grade) => Grade;
/** Grade de trabalho mutável (linhas como arrays). */
export type Mapa = Casa[][];
export declare const paraMapa: (casas: readonly string[]) => Mapa;
export declare const deMapa: (m: Mapa) => string[];
export declare const dentro: (g: {
    largura: number;
    altura: number;
}, p: Pos) => boolean;
export declare const casaEm: (g: Grade, p: Pos) => string | undefined;
/** Casas de um retângulo, linha a linha. */
export declare function casasDe(r: Retangulo): Pos[];
/** Anel de parede em volta do interior `r` (inclui os cantos). */
export declare function anelDe(r: Retangulo): Pos[];
export declare const ehCanto: (r: Retangulo, p: Pos) => boolean;
/** Próximo id livre com o prefixo (`p`, `o`...): maior número usado + 1. */
export declare function proximoId(prefixo: string, ids: readonly string[]): string;
/** Hash FNV-1a (32 bits, hex) de um texto: usado para congelar a saída nos testes. */
export declare function hashTexto(s: string): string;
