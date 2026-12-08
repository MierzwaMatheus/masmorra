import type { Aleatorio } from "../../rng.js";
import type { Objeto } from "../tipos.js";
import type { EstiloTraco } from "./estilo.js";
import { type Sorte } from "./traco.js";
/** O que cada desenhista de objeto recebe: coordenadas locais com origem no centro do objeto, já rotacionadas. */
export type Pincel = {
    ctx: CanvasRenderingContext2D;
    /** Lado da casa em px. */
    t: number;
    e: EstiloTraco;
    rnd: Aleatorio;
    /** Variação estável do objeto (0..1). */
    v: number;
    sorte: Sorte;
    /** Deslocamento da sombra em coordenadas locais (luz fixa vinda do alto à esquerda da tela). */
    sx: number;
    sy: number;
    tipo: string;
    /** Reforço do traço (1 = normal): objetos pequenos em escala pequena ganham traço mais grosso. */
    ref?: number;
    /** Alcance em px até a borda do convés (mastro: comprimento da verga). */
    alcance?: number;
};
type Desenhista = (p: Pincel, w: number, h: number) => void;
export declare function copa(p: Pincel, r: number, comSombra?: boolean): void;
export declare const DESENHISTAS: Readonly<Record<string, Desenhista>>;
export declare const camadaDoObjeto: (tipo: string) => number;
/** Desenha um objeto do mapa (desconhecido vira círculo com a inicial). */
export declare function desenharObjeto(ctx: CanvasRenderingContext2D, o: Objeto, t: number, e: EstiloTraco, sorte: Sorte, extra?: {
    alcance?: number;
}): void;
export {};
