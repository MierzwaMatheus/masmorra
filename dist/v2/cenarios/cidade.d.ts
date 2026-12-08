import { type Aleatorio } from "../../rng.js";
import type { Mapa, OpcoesMapa } from "../tipos.js";
type Faixa = {
    ini: number;
    len: number;
    rua: boolean;
};
/** Divide um comprimento em rua, quarteirão, rua, …, rua; a rua do meio fica mais larga (avenida). */
export declare function particionar(rng: Aleatorio, total: number, min: number, max: number): Faixa[];
/** Cidade murada: muralha com torres e portões, grade de ruas, praça central, quarteirões de construções geminadas. */
export declare function gerarCidade(op: OpcoesMapa): Mapa;
export {};
