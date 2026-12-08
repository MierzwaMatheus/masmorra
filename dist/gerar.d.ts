import { type Grade, type OpcoesMasmorra, type OpcoesSala } from "./tipos.js";
export declare const SALAS_MIN = 3;
export declare const SALAS_MAX = 20;
/**
 * Gera uma masmorra determinística: mesma `semente` e opções, mesma grade.
 * Tamanho: pequena ~30, media ~48 (padrão), grande ~64 de lado; cresce sozinho (até
 * `LIMITE_LADO`) se as salas pedidas não couberem.
 */
export declare function gerarMasmorra(opcoes: OpcoesMasmorra): Grade;
/**
 * Sala avulsa (tabuleiro tático, fase 2 do Antares): uma sala `s1` ocupando a grade inteira,
 * sem rocha nem parede de contorno, recheada com módulos 3×3 e objetos do `bioma`.
 */
export declare function gerarSala(opcoes: OpcoesSala): Grade;
