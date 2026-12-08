import type { Mapa } from "../tipos.js";
import { type EstiloTraco } from "./estilo.js";
export type OpcoesTraco = {
    /** Lado de cada casa em pixels. */
    tamanhoCasa: number;
    estilo?: EstiloTraco;
    /** Grade fina sobre as casas andáveis (padrão true). */
    grade?: boolean;
    /** Áreas cobertas por um véu (o mestre vê o que ainda está oculto). */
    escurecerAreas?: Set<string>;
    /** Desenha a marca "S" nas portas secretas (padrão false: viram parede comum). */
    mostrarSecretas?: boolean;
};
export declare function tamanhoEmPixelsV2(mapa: Mapa, tamanhoCasa: number): {
    largura: number;
    altura: number;
};
/** Troca o alfa de uma cor rgba()/hex por `fator` × alfa original. */
export declare function comAlfa(cor: string, fator: number): string;
/** Desenha o mapa v2 a traço (tinta sobre papel). Determinístico: tudo deriva de `mapa.semente`. */
export declare function desenharMapa(ctx: CanvasRenderingContext2D, mapa: Mapa, opcoes: OpcoesTraco): void;
