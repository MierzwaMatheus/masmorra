import type { Borda, Mapa } from "../tipos.js";
import type { Pt } from "./traco.js";

export const chaveBorda = (b: Borda): string => `${b.lado}${b.x},${b.y}`;
const chaveV = (x: number, y: number): string => `${x},${y}`;

/** Casa dentro da grade e não maciça ("#"). */
export function andavel(mapa: Mapa, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= mapa.largura || y >= mapa.altura) return false;
  const l = mapa.terreno[y]?.[x];
  return l !== undefined && l !== "#";
}

export function letra(mapa: Mapa, x: number, y: number): string {
  return mapa.terreno[y]?.[x] ?? "#";
}

/** Vértices (extremos) de uma borda. */
export function extremos(b: Borda): [Pt, Pt] {
  return b.lado === "n" ? [{ x: b.x, y: b.y }, { x: b.x + 1, y: b.y }] : [{ x: b.x, y: b.y }, { x: b.x, y: b.y + 1 }];
}

/** Laço do contorno entre andável e maciço: vértices da grade e, por segmento que sai do vértice, a borda. */
export type Laco = { pts: Pt[]; bordas: string[] };

/**
 * Laços fechados da fronteira andável/maciço (fora da grade conta como maciço).
 * Sentido horário na tela (andável à direita); nos pontos de sela vira à direita para separar casas na diagonal.
 */
export function lacosContorno(mapa: Mapa): Laco[] {
  return lacos(mapa, (x, y) => andavel(mapa, x, y));
}

/** Laços da fronteira de uma região qualquer de casas (mesmo sentido e regra de sela de `lacosContorno`). */
export function lacos(mapa: Mapa, dentro: (x: number, y: number) => boolean): Laco[] {
  type Aresta = { de: Pt; para: Pt; borda: string; usada: boolean };
  const saem = new Map<string, Aresta[]>();
  const todas: Aresta[] = [];
  const add = (de: Pt, para: Pt, borda: string) => {
    const a: Aresta = { de, para, borda, usada: false };
    todas.push(a);
    const k = chaveV(de.x, de.y);
    const l = saem.get(k);
    if (l) l.push(a);
    else saem.set(k, [a]);
  };
  for (let y = 0; y < mapa.altura; y++) {
    for (let x = 0; x < mapa.largura; x++) {
      if (!dentro(x, y)) continue;
      const fora = (a: number, b: number) => a < 0 || b < 0 || a >= mapa.largura || b >= mapa.altura || !dentro(a, b);
      if (fora(x, y - 1)) add({ x, y }, { x: x + 1, y }, `n${x},${y}`);
      if (fora(x + 1, y)) add({ x: x + 1, y }, { x: x + 1, y: y + 1 }, `o${x + 1},${y}`);
      if (fora(x, y + 1)) add({ x: x + 1, y: y + 1 }, { x, y: y + 1 }, `n${x},${y + 1}`);
      if (fora(x - 1, y)) add({ x, y: y + 1 }, { x, y }, `o${x},${y}`);
    }
  }
  const lacos: Laco[] = [];
  for (const inicio of todas) {
    if (inicio.usada) continue;
    const pts: Pt[] = [];
    const bordas: string[] = [];
    let a: Aresta | undefined = inicio;
    while (a && !a.usada) {
      a.usada = true;
      pts.push(a.de);
      bordas.push(a.borda);
      const dx: number = a.para.x - a.de.x;
      const dy: number = a.para.y - a.de.y;
      const opcoes: Aresta[] = (saem.get(chaveV(a.para.x, a.para.y)) ?? []).filter((o) => !o.usada);
      if (opcoes.length > 1) {
        // vira à direita: direção (-dy, dx)
        const dir: Aresta | undefined = opcoes.find((o) => o.para.x - o.de.x === -dy && o.para.y - o.de.y === dx);
        a = dir ?? opcoes[0];
      } else a = opcoes[0];
    }
    if (pts.length >= 3) lacos.push({ pts, bordas });
  }
  return lacos;
}

/** Distância (Chebyshev, em casas) de cada casa maciça até a casa andável mais próxima; andável = 0. */
export function distanciaAoChao(mapa: Mapa, limite: number): number[] {
  const { largura: w, altura: h } = mapa;
  const d = new Array<number>(w * h).fill(Infinity);
  let fila: number[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (andavel(mapa, x, y)) { d[y * w + x] = 0; fila.push(y * w + x); }
  for (let passo = 1; passo <= limite && fila.length; passo++) {
    const prox: number[] = [];
    for (const i of fila) {
      const x = i % w;
      const y = (i - x) / w;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        const nx = x + ox;
        const ny = y + oy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = ny * w + nx;
        if (d[j] === Infinity) { d[j] = passo; prox.push(j); }
      }
    }
    fila = prox;
  }
  return d;
}

/** Une bordas de parede em cadeias contínuas (cantos unidos); cada cadeia é uma lista de vértices. */
export function cadeiasDeParede(bordas: readonly Borda[]): Pt[][] {
  const viz = new Map<string, Pt[]>();
  const usadas = new Set<string>();
  const ligar = (a: Pt, b: Pt) => {
    const k = chaveV(a.x, a.y);
    const l = viz.get(k);
    if (l) l.push(b);
    else viz.set(k, [b]);
  };
  const vistas = new Set<string>();
  const lista: [Pt, Pt][] = [];
  for (const b of bordas) {
    const k = chaveBorda(b);
    if (vistas.has(k)) continue;
    vistas.add(k);
    const [p, q] = extremos(b);
    lista.push([p, q]);
    ligar(p, q);
    ligar(q, p);
  }
  const chaveA = (a: Pt, b: Pt) => (a.x < b.x || (a.x === b.x && a.y < b.y) ? `${a.x},${a.y}|${b.x},${b.y}` : `${b.x},${b.y}|${a.x},${a.y}`);
  const grau = (p: Pt) => viz.get(chaveV(p.x, p.y))?.length ?? 0;
  const andar = (de: Pt, para: Pt): Pt[] => {
    const cadeia: Pt[] = [de];
    let ant = de;
    let atual = para;
    usadas.add(chaveA(de, para));
    for (;;) {
      cadeia.push(atual);
      if (grau(atual) !== 2) break;
      const prox = (viz.get(chaveV(atual.x, atual.y)) ?? []).find((v) => !usadas.has(chaveA(atual, v)));
      if (!prox) break;
      usadas.add(chaveA(atual, prox));
      ant = atual;
      atual = prox;
    }
    void ant;
    return cadeia;
  };
  const cadeias: Pt[][] = [];
  // começa pelas pontas e cruzamentos; depois os laços fechados que sobrarem
  for (const [p, q] of lista) {
    for (const [a, b] of [[p, q], [q, p]] as const) {
      if (grau(a) !== 2 && !usadas.has(chaveA(a, b))) cadeias.push(andar(a, b));
    }
  }
  for (const [p, q] of lista) if (!usadas.has(chaveA(p, q))) cadeias.push(andar(p, q));
  return cadeias;
}
