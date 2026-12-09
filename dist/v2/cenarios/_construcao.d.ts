/**
 * Helpers privados dos cenários construídos (casa, vila, cidade, navio, cemitério).
 * Convenções:
 * - a borda de uma porta NÃO entra em `paredes` (a porta ocupa o vão da parede);
 * - cada casa andável pertence a no máximo uma área folha; a mãe (construção) agrupa as filhas e
 *   recebe a união das casas delas em `finalizar`;
 * - objetos ocupam casas inteiras (pegada) e têm rotação múltipla de 90°; casas vizinhas de porta ficam reservadas.
 */
import { type Aleatorio } from "../../rng.js";
import type { Area, Borda, Cenario, Cobertura, Luz, Mapa, Objeto, Porta, Pos, Terreno, TipoArea } from "../tipos.js";
export type Ret = {
    x: number;
    y: number;
    w: number;
    h: number;
};
/** Lado de um retângulo: n (cima), s (baixo), l (direita/leste), o (esquerda/oeste). */
export type Lado = "n" | "s" | "l" | "o";
export declare const ANDAVEIS: ReadonlySet<string>;
/** Borda entre duas casas vizinhas (4-vizinhança), na forma canônica. */
export declare function bordaEntre(a: Pos, b: Pos): Borda;
/** As duas casas separadas pela borda (a de cima/esquerda primeiro). */
export declare function casasDaBorda(b: Borda): [Pos, Pos];
export declare const VIZ4: readonly Pos[];
export declare function casasDoRet(r: Ret): Pos[];
export declare const dentroRet: (r: Ret, x: number, y: number) => boolean;
export declare class Construtor {
    readonly largura: number;
    readonly altura: number;
    readonly rng: Aleatorio;
    readonly ter: Terreno[][];
    private readonly paredesMap;
    private readonly portaSet;
    readonly portas: Porta[];
    readonly areas: Area[];
    readonly objetos: Objeto[];
    readonly luzes: Luz[];
    private readonly folhaDe;
    private readonly ocupado;
    private readonly reservado;
    private readonly contagem;
    private readonly areaPorId;
    constructor(largura: number, altura: number, fundo: Terreno, rng: Aleatorio);
    dentro(x: number, y: number): boolean;
    terreno(x: number, y: number): Terreno | undefined;
    pintar(x: number, y: number, t: Terreno): void;
    pintarRet(r: Ret, t: Terreno): void;
    andavel(x: number, y: number): boolean;
    folha(x: number, y: number): string | null;
    area(id: string): Area | undefined;
    novoId(prefixo: string): string;
    /** Área folha: marca as casas (cada casa em uma só folha). */
    novaArea(tipo: TipoArea, nome: string, casas: Pos[], extra?: {
        funcao?: string;
        pai?: string;
        prefixo?: string;
    }): Area;
    /** Área mãe: as casas vêm das filhas em `finalizar`. */
    novaMae(tipo: TipoArea, nome: string, funcao?: string): Area;
    temParede(b: Borda): boolean;
    parede(b: Borda): void;
    temPorta(b: Borda): boolean;
    /** Paredes em volta de um grupo de casas (bordas para casas fora do grupo). */
    murar(casas: Pos[], noGrupo: (x: number, y: number) => boolean): void;
    porta(b: Borda, tipo?: Porta["tipo"]): Porta;
    reservar(x: number, y: number): void;
    livreCasa(x: number, y: number): boolean;
    /** Pegada livre e inteira dentro da área `area` (null = casas sem área). */
    livre(r: Ret, area: string | null): boolean;
    /** Coloca objeto com pegada `r` (casas inteiras). `tam` é o tamanho visual antes da rotação. */
    objeto(tipo: string, r: Ret, op?: {
        rot?: number;
        tam?: {
            w: number;
            h: number;
        };
        area?: string | null;
        cobertura?: Cobertura | null;
        marcar?: boolean;
    }): Objeto;
    luz(pos: Pos, raio: number, cor?: Luz["cor"]): void;
    finalizar(cenario: Cenario, semente: string): Mapa;
}
export type Comodo = {
    area: Area;
    ret: Ret;
};
export type Construcao = {
    mae: Area;
    comodos: Comodo[];
    entrada: Porta | null;
    planta: Ret[];
};
/** Nomes neutros por função de cômodo. */
export declare const NOME_COMODO: Record<string, string>;
/** Divide retângulos (BSP) até `alvo` folhas com lado mínimo `min`. */
export declare function dividir(rng: Aleatorio, rets: Ret[], alvo: number, min?: number): Ret[];
/** Bordas compartilhadas entre dois retângulos vizinhos (em ordem ao longo da divisa). */
export declare function divisa(a: Ret, b: Ret): Borda[];
/** Bordas do lado `lado` de um retângulo, com a casa de fora. */
export declare function bordasDoLado(r: Ret, lado: Lado): {
    borda: Borda;
    dentro: Pos;
    fora: Pos;
}[];
export type OpcoesConstrucao = {
    nome: string;
    funcao: string;
    comodos: number;
    /** Lados preferidos para a porta de entrada, em ordem. */
    entrada: Lado[];
    tema?: string;
    /** Casa de fora aceitável para a entrada (padrão: andável e fora de cômodo). */
    foraOk?: (x: number, y: number) => boolean;
    /** Tipo da porta de entrada. */
    tipoEntrada?: Porta["tipo"];
    laco?: number;
    /** Fração da planta reservada para o cômodo principal (salão, sala), que não é subdividido. */
    principal?: number;
    /** Entrada sempre no cômodo principal (qualquer lado), em vez de no lado preferido. */
    entradaNoPrincipal?: boolean;
};
/**
 * Ergue uma construção na planta (retângulos sem sobreposição, vizinhos): cômodos por cortes recursivos, paredes
 * nas bordas, portas internas em árvore (+ laço opcional), entrada para fora e mobília.
 */
export declare function construir(c: Construtor, planta: Ret[], op: OpcoesConstrucao): Construcao;
/** Encosta um objeto (largura `w` ao longo da parede, profundidade `h`) numa parede do cômodo. */
export declare function encostar(c: Construtor, cm: Comodo, tipo: string, w: number, h: number, op?: {
    lados?: Lado[];
    tam?: {
        w: number;
        h: number;
    };
    cobertura?: Cobertura | null;
}): Objeto | null;
/** Objeto solto no miolo do cômodo (a `margem` casas das paredes). */
export declare function noMiolo(c: Construtor, cm: Comodo, tipo: string, w: number, h: number, op?: {
    margem?: number;
    tam?: {
        w: number;
        h: number;
    };
    rot?: number;
    centro?: boolean;
}): Objeto | null;
/** Mesa no miolo com cadeiras em volta (nas casas livres vizinhas). */
export declare function mesaComCadeiras(c: Construtor, cm: Comodo, op?: {
    comprida?: boolean;
    centro?: boolean;
}): boolean;
/** Mesa na pegada `t` com cadeiras nos lados compridos (precisa de 2+ cadeiras livres). */
export declare function mesaEm(c: Construtor, cm: Comodo, t: Ret): boolean;
/** Mobília coerente com a função do cômodo. */
export declare function mobiliar(c: Construtor, cm: Comodo, tema?: string): void;
/** Espalha objetos soltos (sem área) em casas livres com folga de construções. */
export declare function espalhar(c: Construtor, tipo: string, n: number, w: number, h: number, op?: {
    regiao?: Ret;
    folga?: number;
    tam?: {
        w: number;
        h: number;
    };
    aceita?: (r: Ret) => boolean;
    area?: string | null;
}): number;
/** Regras de validade do contrato v2 usadas nos testes dos cenários construídos. */
export declare function validarMinimo(m: Mapa): string[];
export declare const LADOS: readonly Lado[];
export declare const OPOSTO: Record<Lado, Lado>;
