import type { Mapa, OpcoesMapa } from "../tipos.js";
export declare const MAUSOLEUS_MAX = 7;
/**
 * Cemitério murado: portão embaixo, caminho central até o mausoléu principal (no alto), caminhos transversais
 * separando as quadras de túmulos (lápides, túmulos e covas abertas em fileiras), mausoléus menores ao lado do
 * principal e ciprestes. O mausoléu principal tem a escada que desce para a cripta.
 */
export declare function gerarCemiterio(op: OpcoesMapa): Mapa;
