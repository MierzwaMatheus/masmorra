/**
 * Contrato da grade. Mudanças aqui só com o principal (ver AGENTS.md).
 *
 * Letras de casa (as mesmas do Antares, mais "#"):
 *   "." livre (chão)       "#" rocha, fora da masmorra (nunca é chão)
 *   "W" parede             "C" abismo
 *   "D" terreno difícil    "H" meia cobertura
 *   "Q" três quartos       "T" cobertura total
 */
export type Casa = "." | "#" | "W" | "C" | "D" | "H" | "Q" | "T";
export declare const CASAS: readonly Casa[];
/** x = coluna, y = linha; origem no canto superior esquerdo. */
export type Pos = {
    x: number;
    y: number;
};
export type Retangulo = {
    x: number;
    y: number;
    w: number;
    h: number;
};
export type Sala = {
    id: string;
    nome: string;
    retangulo: Retangulo;
    /** Casas que pertencem à sala (chão e recheio), sem as paredes do contorno. */
    casas: Pos[];
};
/** Trecho de corredor; pertence a UMA sala vizinha e aparece junto com ela. */
export type Corredor = {
    id: string;
    sala: string;
    casas: Pos[];
};
/** Porta entre duas áreas. `salas[1]` null = porta para fora da masmorra. */
export type Porta = {
    id: string;
    pos: Pos;
    salas: [string, string | null];
    secreta: boolean;
};
export type Objeto = {
    id: string;
    tipo: string;
    pos: Pos;
    sala: string;
};
export type Grade = {
    versao: 1;
    semente: string;
    largura: number;
    altura: number;
    /** `altura` linhas, cada uma com `largura` caracteres de `Casa`. */
    casas: string[];
    salas: Sala[];
    corredores: Corredor[];
    portas: Porta[];
    objetos: Objeto[];
};
export declare const LIMITE_LADO = 80;
export type Tamanho = "pequena" | "media" | "grande";
export type OpcoesMasmorra = {
    semente: string;
    /** 3 a 20. */
    salas: number;
    tema?: string;
    tamanho?: Tamanho;
    /** Quantas portas secretas (padrão 0). */
    secretas?: number;
};
export type OpcoesSala = {
    semente: string;
    largura: number;
    altura: number;
    bioma?: string;
};
export type Direcao = "norte" | "leste" | "sul" | "oeste";
/** Resultado de todo ajuste: com erro, `grade` é a original sem mudança. */
export type ResultadoAjuste = {
    grade: Grade;
    erro?: string;
};
