import type { Casa, Grade, Pos, Retangulo } from "./tipos.js";

/** Chave textual de uma posição, para usar em Set/Map. */
export const chave = (p: Pos): string => `${p.x},${p.y}`;

export const VIZINHOS4: readonly Pos[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];

export const vizinhos4 = (p: Pos): Pos[] => VIZINHOS4.map(d => ({ x: p.x + d.x, y: p.y + d.y }));

/** Casas que bloqueiam passagem (como no `connected` do Antares, mais a rocha). */
export const bloqueia = (c: string | undefined): boolean => c === undefined || c === "W" || c === "C" || c === "#";

/** Casas de chão: precisam pertencer a exatamente uma área. */
export const ehChao = (c: string | undefined): boolean => c === "." || c === "D" || c === "H" || c === "Q" || c === "T";

/** Cópia profunda (a grade é JSON puro). */
export const clonar = (g: Grade): Grade => JSON.parse(JSON.stringify(g)) as Grade;

/** Grade de trabalho mutável (linhas como arrays). */
export type Mapa = Casa[][];

export const paraMapa = (casas: readonly string[]): Mapa => casas.map(l => [...l] as Casa[]);
export const deMapa = (m: Mapa): string[] => m.map(l => l.join(""));

export const dentro = (g: { largura: number; altura: number }, p: Pos): boolean =>
  p.x >= 0 && p.y >= 0 && p.x < g.largura && p.y < g.altura;

export const casaEm = (g: Grade, p: Pos): string | undefined => g.casas[p.y]?.[p.x];

/** Casas de um retângulo, linha a linha. */
export function casasDe(r: Retangulo): Pos[] {
  const out: Pos[] = [];
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) out.push({ x, y });
  return out;
}

/** Anel de parede em volta do interior `r` (inclui os cantos). */
export function anelDe(r: Retangulo): Pos[] {
  const out: Pos[] = [];
  for (let y = r.y - 1; y <= r.y + r.h; y++)
    for (let x = r.x - 1; x <= r.x + r.w; x++)
      if (y === r.y - 1 || y === r.y + r.h || x === r.x - 1 || x === r.x + r.w) out.push({ x, y });
  return out;
}

export const ehCanto = (r: Retangulo, p: Pos): boolean =>
  (p.x === r.x - 1 || p.x === r.x + r.w) && (p.y === r.y - 1 || p.y === r.y + r.h);

/** Próximo id livre com o prefixo (`p`, `o`...): maior número usado + 1. */
export function proximoId(prefixo: string, ids: readonly string[]): string {
  let max = 0;
  for (const id of ids) {
    const m = new RegExp(`^${prefixo}(\\d+)$`).exec(id);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `${prefixo}${max + 1}`;
}

/** Hash FNV-1a (32 bits, hex) de um texto: usado para congelar a saída nos testes. */
export function hashTexto(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16).padStart(8, "0");
}
