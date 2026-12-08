/**
 * Caverna v2: forma orgânica por lóbulos (elipses com ruído) + autômato celular, uma região principal
 * conectada (ilhas grandes ligadas por túnel, pequenas tapadas), 1–4 grutas por crescimento a partir de
 * sementes afastadas, água rasa/funda opcional, entulho, pedras, estalagmites, cogumelos, ossos e um
 * acampamento com fogueira. Sem paredes: o contorno é o próprio terreno "#".
 */
import { type Aleatorio } from "../../rng.js";
import { type Grade } from "../base.js";
import type { Mapa, OpcoesMapa } from "../tipos.js";
/** Ruído de valor suave (grade de reticulado com interpolação). */
export declare function ruidoSuave(rng: Aleatorio, largura: number, altura: number, passo: number): (x: number, y: number) => number;
/** Liga ilhas andáveis à maior região cavando um túnel reto-em-L; ilhas pequenas viram rocha. */
export declare function unificarRegiao(g: Grade, rng: Aleatorio, minIlha: number): void;
export declare function gerarCaverna(op: OpcoesMapa): Mapa;
