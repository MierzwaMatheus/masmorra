import type { Mapa, OpcoesMapa } from "../tipos.js";
export declare const MAUSOLEUS_MAX = 7;
/**
 * Cemitério murado com 4 plantas estruturais distintas pela semente (alameda, cruz com praça central,
 * cemitério de vila assimétrico com lagoa/árvore, e necrópole de mausoléus), variando portão,
 * distribuição de mausoléus, quadras de túmulos, covas abertas e elementos de destaque.
 */
export declare function gerarCemiterio(op: OpcoesMapa): Mapa;
