import { type Mapa, type OpcoesMapa } from "../tipos.js";
import { type Ret } from "./_construcao.js";
export declare const COMODOS_MAX = 16;
/** Planta retangular, em L ou em T (retângulos vizinhos, sem sobreposição). */
export declare function plantaDaCasa(rng: () => number, x0: number, y0: number, w: number, h: number, forma: "ret" | "L" | "T"): Ret[];
/** Casa (ou taverna, com tema "taverna") com quintal em volta. */
export declare function gerarCasa(op: OpcoesMapa): Mapa;
