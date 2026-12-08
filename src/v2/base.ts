/**
 * Helpers de grade da v2: terreno mutável de trabalho, bordas canônicas, flood fill,
 * BFS de alcance (paredes nas bordas + terreno que bloqueia) e contorno de área.
 * Puro: sem DOM, sem Math.random, sem Date.
 */
import type { Borda, Pos, Terreno } from "./tipos.js";

/** Grade de trabalho mutável. Fora da grade conta como "#". */
export type Grade = { largura: number; altura: number; celulas: Terreno[] };

export function criarGrade(largura: number, altura: number, preenchimento: Terreno = "#"): Grade {
  return { largura, altura, celulas: new Array<Terreno>(largura * altura).fill(preenchimento) };
}

export const dentro = (g: { largura: number; altura: number }, x: number, y: number): boolean =>
  x >= 0 && y >= 0 && x < g.largura && y < g.altura;

export const ler = (g: Grade, x: number, y: number): Terreno =>
  dentro(g, x, y) ? (g.celulas[y * g.largura + x] as Terreno) : "#";

export function escrever(g: Grade, x: number, y: number, t: Terreno): void {
  if (dentro(g, x, y)) g.celulas[y * g.largura + x] = t;
}

/** Linhas de texto do contrato (`Mapa.terreno`). */
export function paraLinhas(g: Grade): string[] {
  const linhas: string[] = [];
  for (let y = 0; y < g.altura; y++) linhas.push(g.celulas.slice(y * g.largura, (y + 1) * g.largura).join(""));
  return linhas;
}

export function deLinhas(linhas: readonly string[]): Grade {
  const altura = linhas.length;
  const largura = linhas[0]?.length ?? 0;
  return { largura, altura, celulas: linhas.join("").split("") as Terreno[] };
}

/** Terreno que bloqueia passagem: maciço, água funda, abismo. */
export const bloqueiaTerreno = (t: string | undefined): boolean => t === undefined || t === "#" || t === "W" || t === "C";
export const andavel = (t: string | undefined): boolean => !bloqueiaTerreno(t);

export const chave = (p: Pos): string => `${p.x},${p.y}`;
export const indice = (g: { largura: number }, x: number, y: number): number => y * g.largura + x;

export const VIZINHOS4: readonly Pos[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];
export const VIZINHOS8: readonly Pos[] = [
  ...VIZINHOS4,
  { x: 1, y: -1 },
  { x: 1, y: 1 },
  { x: -1, y: 1 },
  { x: -1, y: -1 },
];

export const vizinhos4 = (p: Pos): Pos[] => VIZINHOS4.map(d => ({ x: p.x + d.x, y: p.y + d.y }));

/** Lado de uma casa, incluindo os não canônicos: "s" (sul) e "l" (leste). */
export type Lado = "n" | "s" | "l" | "o";

/** Normaliza para a forma canônica: sul de (x,y) = norte de (x,y+1); leste de (x,y) = oeste de (x+1,y). */
export function normalizarBorda(x: number, y: number, lado: Lado): Borda {
  if (lado === "s") return { x, y: y + 1, lado: "n" };
  if (lado === "l") return { x: x + 1, y, lado: "o" };
  return { x, y, lado };
}

/** Borda canônica entre duas casas vizinhas (4-vizinhança). Lança erro se não forem vizinhas. */
export function bordaEntre(a: Pos, b: Pos): Borda {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx === 1 && dy === 0) return { x: b.x, y: b.y, lado: "o" };
  if (dx === -1 && dy === 0) return { x: a.x, y: a.y, lado: "o" };
  if (dx === 0 && dy === 1) return { x: b.x, y: b.y, lado: "n" };
  if (dx === 0 && dy === -1) return { x: a.x, y: a.y, lado: "n" };
  throw new Error(`bordaEntre: casas não vizinhas (${a.x},${a.y}) e (${b.x},${b.y})`);
}

/** As duas casas que a borda separa: [antes, depois] (acima/abaixo ou esquerda/direita). */
export function casasDaBorda(b: Borda): [Pos, Pos] {
  return b.lado === "n" ? [{ x: b.x, y: b.y - 1 }, { x: b.x, y: b.y }] : [{ x: b.x - 1, y: b.y }, { x: b.x, y: b.y }];
}

export const chaveBorda = (b: Borda): string => `${b.x},${b.y},${b.lado}`;

/** A borda cabe na grade (inclui as bordas externas da direita e de baixo). */
export function bordaValida(g: { largura: number; altura: number }, b: Borda): boolean {
  if (!Number.isInteger(b.x) || !Number.isInteger(b.y)) return false;
  if (b.lado === "n") return b.x >= 0 && b.x < g.largura && b.y >= 0 && b.y <= g.altura;
  if (b.lado === "o") return b.x >= 0 && b.x <= g.largura && b.y >= 0 && b.y < g.altura;
  return false;
}

/** Flood fill em 4-vizinhança a partir de `inicio`, passando pelas casas aceitas por `passa`. Devolve índices. */
export function floodFill(
  g: { largura: number; altura: number },
  inicio: Pos,
  passa: (x: number, y: number) => boolean,
): Set<number> {
  const visto = new Set<number>();
  if (!dentro(g, inicio.x, inicio.y) || !passa(inicio.x, inicio.y)) return visto;
  const fila: Pos[] = [inicio];
  visto.add(indice(g, inicio.x, inicio.y));
  for (let i = 0; i < fila.length; i++) {
    const p = fila[i] as Pos;
    for (const d of VIZINHOS4) {
      const x = p.x + d.x;
      const y = p.y + d.y;
      if (!dentro(g, x, y)) continue;
      const k = indice(g, x, y);
      if (visto.has(k) || !passa(x, y)) continue;
      visto.add(k);
      fila.push({ x, y });
    }
  }
  return visto;
}

/** Componentes conexas (4-vizinhança) das casas aceitas por `passa`, em ordem de varredura. */
export function componentes(
  g: { largura: number; altura: number },
  passa: (x: number, y: number) => boolean,
): Pos[][] {
  const visto = new Set<number>();
  const lista: Pos[][] = [];
  for (let y = 0; y < g.altura; y++)
    for (let x = 0; x < g.largura; x++) {
      if (visto.has(indice(g, x, y)) || !passa(x, y)) continue;
      const comp = floodFill(g, { x, y }, passa);
      const casas: Pos[] = [];
      for (const k of [...comp].sort((a, b) => a - b)) {
        visto.add(k);
        casas.push({ x: k % g.largura, y: Math.floor(k / g.largura) });
      }
      lista.push(casas);
    }
  return lista;
}

/**
 * BFS de alcance a partir de `inicio`: passa entre casas vizinhas se nenhuma das duas bloqueia
 * (terreno "#", "W", "C") e se a borda entre elas não está em `paredes` (chaves de `chaveBorda`).
 * Portas não devem estar em `paredes` (porta substitui parede; secreta conta como aberta).
 */
export function alcance(g: Grade, inicio: Pos, paredes: ReadonlySet<string>): Set<number> {
  const visto = new Set<number>();
  if (bloqueiaTerreno(ler(g, inicio.x, inicio.y))) return visto;
  const fila: Pos[] = [inicio];
  visto.add(indice(g, inicio.x, inicio.y));
  for (let i = 0; i < fila.length; i++) {
    const p = fila[i] as Pos;
    for (const d of VIZINHOS4) {
      const q = { x: p.x + d.x, y: p.y + d.y };
      if (!dentro(g, q.x, q.y)) continue;
      const k = indice(g, q.x, q.y);
      if (visto.has(k) || bloqueiaTerreno(ler(g, q.x, q.y))) continue;
      if (paredes.has(chaveBorda(bordaEntre(p, q)))) continue;
      visto.add(k);
      fila.push(q);
    }
  }
  return visto;
}

/** Contorno de uma área: toda borda entre uma casa da área e uma casa fora dela (ou fora da grade). Ordem estável. */
export function contornoDeArea(casas: readonly Pos[]): Borda[] {
  const dentroDaArea = new Set(casas.map(chave));
  const bordas: Borda[] = [];
  const vistos = new Set<string>();
  for (const c of casas)
    for (const v of vizinhos4(c)) {
      if (dentroDaArea.has(chave(v))) continue;
      const b = bordaEntre(c, v);
      const k = chaveBorda(b);
      if (vistos.has(k)) continue;
      vistos.add(k);
      bordas.push(b);
    }
  return bordas;
}

/** Ordena bordas de forma estável (y, x, lado). */
export function ordenarBordas(bordas: Borda[]): Borda[] {
  return bordas.sort((a, b) => a.y - b.y || a.x - b.x || (a.lado < b.lado ? -1 : a.lado > b.lado ? 1 : 0));
}

/** Distância (BFS em passos 4-viz.) de cada casa aceita por `passa` até o conjunto `origens`. -1 = inalcançável. */
export function distancias(
  g: { largura: number; altura: number },
  origens: readonly Pos[],
  passa: (x: number, y: number) => boolean,
): Int32Array {
  const dist = new Int32Array(g.largura * g.altura).fill(-1);
  const fila: Pos[] = [];
  for (const o of origens) {
    if (!dentro(g, o.x, o.y)) continue;
    const k = indice(g, o.x, o.y);
    if (dist[k] !== -1) continue;
    dist[k] = 0;
    fila.push(o);
  }
  for (let i = 0; i < fila.length; i++) {
    const p = fila[i] as Pos;
    const dp = dist[indice(g, p.x, p.y)] as number;
    for (const d of VIZINHOS4) {
      const x = p.x + d.x;
      const y = p.y + d.y;
      if (!dentro(g, x, y) || !passa(x, y)) continue;
      const k = indice(g, x, y);
      if (dist[k] !== -1) continue;
      dist[k] = dp + 1;
      fila.push({ x, y });
    }
  }
  return dist;
}

/** Fila de prioridade mínima (heap binário) para Dijkstra. */
export class Heap<T> {
  private itens: { p: number; v: T }[] = [];
  get tamanho(): number {
    return this.itens.length;
  }
  push(p: number, v: T): void {
    const a = this.itens;
    a.push({ p, v });
    let i = a.length - 1;
    while (i > 0) {
      const pai = (i - 1) >> 1;
      if ((a[pai] as { p: number }).p <= p) break;
      [a[i], a[pai]] = [a[pai] as { p: number; v: T }, a[i] as { p: number; v: T }];
      i = pai;
    }
  }
  pop(): { p: number; v: T } | undefined {
    const a = this.itens;
    if (a.length === 0) return undefined;
    const topo = a[0];
    const ultimo = a.pop() as { p: number; v: T };
    if (a.length > 0) {
      a[0] = ultimo;
      let i = 0;
      for (;;) {
        const e = 2 * i + 1;
        const d = e + 1;
        let m = i;
        if (e < a.length && (a[e] as { p: number }).p < (a[m] as { p: number }).p) m = e;
        if (d < a.length && (a[d] as { p: number }).p < (a[m] as { p: number }).p) m = d;
        if (m === i) break;
        [a[i], a[m]] = [a[m] as { p: number; v: T }, a[i] as { p: number; v: T }];
        i = m;
      }
    }
    return topo;
  }
}

/** Arredonda para 2 casas decimais (saída estável e compacta). */
export const r2 = (n: number): number => Math.round(n * 100) / 100;

/** Lado da grade por tamanho. */
export const LADO_POR_TAMANHO = { pequeno: 30, medio: 45, grande: 70 } as const;
