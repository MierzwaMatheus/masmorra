/**
 * RNG determinístico: mesmo algoritmo do Antares (`src/game/procedural.ts`).
 * `hashSeed` é FNV-1a com mistura final (fmix32); `seededRandom` é mulberry32.
 */
/** Hash FNV-1a com mistura final (fmix32): chaves que só diferem no fim não geram valores correlacionados. */
export declare function hashSeed(seed: string): number;
export type Aleatorio = () => number;
/** Gerador mulberry32 a partir de uma semente textual: mesma semente, mesma sequência em [0, 1). */
export declare function seededRandom(seed: string): Aleatorio;
/** Um item da lista (lista vazia lança erro). */
export declare function pick<T>(random: Aleatorio, list: readonly T[]): T;
/** Cópia embaralhada (Fisher-Yates), igual ao Antares. */
export declare function shuffle<T>(random: Aleatorio, list: readonly T[]): T[];
/** Inteiro uniforme em [min, max], extremos incluídos. */
export declare function inteiro(random: Aleatorio, min: number, max: number): number;
