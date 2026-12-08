/**
 * RNG determinístico: mesmo algoritmo do Antares (`src/game/procedural.ts`).
 * `hashSeed` é FNV-1a com mistura final (fmix32); `seededRandom` é mulberry32.
 */

/** Hash FNV-1a com mistura final (fmix32): chaves que só diferem no fim não geram valores correlacionados. */
export function hashSeed(seed: string): number {
  let hash = 2166136261;
  for (const char of seed) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return (hash ^ (hash >>> 16)) >>> 0;
}

export type Aleatorio = () => number;

/** Gerador mulberry32 a partir de uma semente textual: mesma semente, mesma sequência em [0, 1). */
export function seededRandom(seed: string): Aleatorio {
  let state = hashSeed(seed);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Um item da lista (lista vazia lança erro). */
export function pick<T>(random: Aleatorio, list: readonly T[]): T {
  if (list.length === 0) throw new Error("pick: lista vazia");
  return list[Math.floor(random() * list.length)] as T;
}

/** Cópia embaralhada (Fisher-Yates), igual ao Antares. */
export function shuffle<T>(random: Aleatorio, list: readonly T[]): T[] {
  const copy = [...list];
  for (let index = copy.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [copy[index], copy[other]] = [copy[other] as T, copy[index] as T];
  }
  return copy;
}

/** Inteiro uniforme em [min, max], extremos incluídos. */
export function inteiro(random: Aleatorio, min: number, max: number): number {
  if (max < min) throw new Error(`inteiro: max (${max}) menor que min (${min})`);
  return min + Math.floor(random() * (max - min + 1));
}
