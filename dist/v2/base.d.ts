/**
 * Helpers de grade da v2: terreno mutável de trabalho, bordas canônicas, flood fill,
 * BFS de alcance (paredes nas bordas + terreno que bloqueia) e contorno de área.
 * Puro: sem DOM, sem Math.random, sem Date.
 */
import type { Borda, Cobertura, Luz, Objeto, Pos, Terreno } from "./tipos.js";
/** Grade de trabalho mutável. Fora da grade conta como "#". */
export type Grade = {
    largura: number;
    altura: number;
    celulas: Terreno[];
};
export declare function criarGrade(largura: number, altura: number, preenchimento?: Terreno): Grade;
export declare const dentro: (g: {
    largura: number;
    altura: number;
}, x: number, y: number) => boolean;
export declare const ler: (g: Grade, x: number, y: number) => Terreno;
export declare function escrever(g: Grade, x: number, y: number, t: Terreno): void;
/** Linhas de texto do contrato (`Mapa.terreno`). */
export declare function paraLinhas(g: Grade): string[];
export declare function deLinhas(linhas: readonly string[]): Grade;
/** Terreno que bloqueia passagem: maciço, água funda, abismo. */
export declare const bloqueiaTerreno: (t: string | undefined) => boolean;
export declare const andavel: (t: string | undefined) => boolean;
export declare const chave: (p: Pos) => string;
export declare const indice: (g: {
    largura: number;
}, x: number, y: number) => number;
export declare const VIZINHOS4: readonly Pos[];
export declare const VIZINHOS8: readonly Pos[];
export declare const vizinhos4: (p: Pos) => Pos[];
/** Lado de uma casa, incluindo os não canônicos: "s" (sul) e "l" (leste). */
export type Lado = "n" | "s" | "l" | "o";
/** Normaliza para a forma canônica: sul de (x,y) = norte de (x,y+1); leste de (x,y) = oeste de (x+1,y). */
export declare function normalizarBorda(x: number, y: number, lado: Lado): Borda;
/** Borda canônica entre duas casas vizinhas (4-vizinhança). Lança erro se não forem vizinhas. */
export declare function bordaEntre(a: Pos, b: Pos): Borda;
/** As duas casas que a borda separa: [antes, depois] (acima/abaixo ou esquerda/direita). */
export declare function casasDaBorda(b: Borda): [Pos, Pos];
export declare const chaveBorda: (b: Borda) => string;
/** A borda cabe na grade (inclui as bordas externas da direita e de baixo). */
export declare function bordaValida(g: {
    largura: number;
    altura: number;
}, b: Borda): boolean;
/** Flood fill em 4-vizinhança a partir de `inicio`, passando pelas casas aceitas por `passa`. Devolve índices. */
export declare function floodFill(g: {
    largura: number;
    altura: number;
}, inicio: Pos, passa: (x: number, y: number) => boolean): Set<number>;
/** Componentes conexas (4-vizinhança) das casas aceitas por `passa`, em ordem de varredura. */
export declare function componentes(g: {
    largura: number;
    altura: number;
}, passa: (x: number, y: number) => boolean): Pos[][];
/**
 * BFS de alcance a partir de `inicio`: passa entre casas vizinhas se nenhuma das duas bloqueia
 * (terreno "#", "W", "C") e se a borda entre elas não está em `paredes` (chaves de `chaveBorda`).
 * Portas não devem estar em `paredes` (porta substitui parede; secreta conta como aberta).
 */
export declare function alcance(g: Grade, inicio: Pos, paredes: ReadonlySet<string>): Set<number>;
/** Contorno de uma área: toda borda entre uma casa da área e uma casa fora dela (ou fora da grade). Ordem estável. */
export declare function contornoDeArea(casas: readonly Pos[]): Borda[];
/** Ordena bordas de forma estável (y, x, lado). */
export declare function ordenarBordas(bordas: Borda[]): Borda[];
/** Distância (BFS em passos 4-viz.) de cada casa aceita por `passa` até o conjunto `origens`. -1 = inalcançável. */
export declare function distancias(g: {
    largura: number;
    altura: number;
}, origens: readonly Pos[], passa: (x: number, y: number) => boolean): Int32Array;
/** Fila de prioridade mínima (heap binário) para Dijkstra. */
export declare class Heap<T> {
    private itens;
    get tamanho(): number;
    push(p: number, v: T): void;
    pop(): {
        p: number;
        v: T;
    } | undefined;
}
/** Arredonda para 2 casas decimais (saída estável e compacta). */
export declare const r2: (n: number) => number;
/** Lado da grade por tamanho. */
export declare const LADO_POR_TAMANHO: {
    readonly pequeno: 30;
    readonly medio: 45;
    readonly grande: 70;
};
/** Acumula objetos e luzes com ids estáveis ("o1", "o2"…) e números arredondados. */
export declare class Coletor {
    private readonly rng;
    readonly objetos: Objeto[];
    readonly luzes: Luz[];
    constructor(rng: () => number);
    objeto(tipo: string, pos: Pos, tamanho: {
        w: number;
        h: number;
    }, area: string | null, extra?: {
        rotacao?: number;
        cobertura?: Cobertura;
    }): Objeto;
    luz(pos: Pos, raio: number, cor: Luz["cor"]): void;
}
/** Lado de uma casa voltado para fora da área. */
export type LadoParede = "n" | "l" | "s" | "o";
export type Encaixe = {
    pos: Pos;
    rotacao: number;
    x: number;
    y: number;
    fw: number;
    fh: number;
    lado?: LadoParede;
};
/**
 * Ocupação de uma área para mobiliar: escolhe encaixes livres (retângulos de casas inteiras),
 * encostados na parede ou no meio, sem cortar a passagem entre as casas que sobram.
 */
export declare class Mobiliador {
    readonly casas: Set<string>;
    private readonly ocupadas;
    private readonly reservadas;
    private readonly ordem;
    constructor(casas: readonly Pos[], reservadas?: Iterable<string>);
    dentro(x: number, y: number): boolean;
    livre(x: number, y: number): boolean;
    reservar(x: number, y: number): void;
    ocupar(x: number, y: number): void;
    /** Lados da casa voltados para fora da área. */
    ladosParede(x: number, y: number): LadoParede[];
    /** Casas livres encostadas na parede, com o lado da parede. */
    casasDeParede(): {
        x: number;
        y: number;
        lado: LadoParede;
    }[];
    /** Casas livres (não ocupadas nem reservadas), em ordem estável. */
    livres(): Pos[];
    private conexoSem;
    /**
     * Encaixa um objeto de w×h casas. "parede": o lado comprido encosta inteiro na parede (rotação 0 = parede
     * ao norte, 90 = leste, 180 = sul, 270 = oeste). "centro": nenhuma casa encosta na parede. Null se não couber.
     */
    colocar(rng: () => number, w: number, h: number, modo: "parede" | "centro" | "qualquer", tentativas?: number): Encaixe | null;
}
/** Centro da casa empurrado para o lado da parede (tocha, estátua encostada). */
export declare const deslocarParaParede: (x: number, y: number, lado: LadoParede, d?: number) => Pos;
