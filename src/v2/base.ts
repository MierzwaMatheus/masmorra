/**
 * Helpers de grade da v2: terreno mutável de trabalho, bordas canônicas, flood fill,
 * BFS de alcance (paredes nas bordas + terreno que bloqueia) e contorno de área.
 * Puro: sem DOM, sem Math.random, sem Date.
 */
import type { Borda, Cobertura, Luz, Objeto, Pos, Terreno } from "./tipos.js";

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

/** Acumula objetos e luzes com ids estáveis ("o1", "o2"…) e números arredondados. */
export class Coletor {
  readonly objetos: Objeto[] = [];
  readonly luzes: Luz[] = [];
  constructor(private readonly rng: () => number) {}

  objeto(
    tipo: string,
    pos: Pos,
    tamanho: { w: number; h: number },
    area: string | null,
    extra: { rotacao?: number; cobertura?: Cobertura } = {},
  ): Objeto {
    const o: Objeto = {
      id: `o${this.objetos.length + 1}`,
      tipo,
      pos: { x: r2(pos.x), y: r2(pos.y) },
      tamanho: { w: r2(tamanho.w), h: r2(tamanho.h) },
      rotacao: Math.round(extra.rotacao ?? 0),
      area,
      ...(extra.cobertura ? { cobertura: extra.cobertura } : {}),
      variacao: r2(this.rng()),
    };
    this.objetos.push(o);
    return o;
  }

  luz(pos: Pos, raio: number, cor: Luz["cor"]): void {
    this.luzes.push({ pos: { x: r2(pos.x), y: r2(pos.y) }, raio: r2(raio), cor });
  }
}

/** Lado de uma casa voltado para fora da área. */
export type LadoParede = "n" | "l" | "s" | "o";
const DIR_LADO: Record<LadoParede, Pos> = { n: { x: 0, y: -1 }, l: { x: 1, y: 0 }, s: { x: 0, y: 1 }, o: { x: -1, y: 0 } };
const ROT_LADO: Record<LadoParede, number> = { n: 0, l: 90, s: 180, o: 270 };
const kxy = (k: string): [number, number] => k.split(",").map(Number) as [number, number];

export type Encaixe = { pos: Pos; rotacao: number; x: number; y: number; fw: number; fh: number; lado?: LadoParede };

/**
 * Ocupação de uma área para mobiliar: escolhe encaixes livres (retângulos de casas inteiras),
 * encostados na parede ou no meio, sem cortar a passagem entre as casas que sobram.
 */
export class Mobiliador {
  readonly casas: Set<string>;
  private readonly ocupadas = new Set<string>();
  private readonly reservadas: Set<string>;
  private readonly ordem: string[];

  constructor(casas: readonly Pos[], reservadas: Iterable<string> = []) {
    this.casas = new Set(casas.map(chave));
    this.ordem = [...casas].sort((a, b) => a.y - b.y || a.x - b.x).map(chave);
    this.reservadas = new Set(reservadas);
  }

  dentro(x: number, y: number): boolean {
    return this.casas.has(`${x},${y}`);
  }
  livre(x: number, y: number): boolean {
    const k = `${x},${y}`;
    return this.casas.has(k) && !this.ocupadas.has(k) && !this.reservadas.has(k);
  }
  reservar(x: number, y: number): void {
    this.reservadas.add(`${x},${y}`);
  }
  ocupar(x: number, y: number): void {
    this.ocupadas.add(`${x},${y}`);
  }
  /** Lados da casa voltados para fora da área. */
  ladosParede(x: number, y: number): LadoParede[] {
    return (Object.keys(DIR_LADO) as LadoParede[]).filter(l => !this.dentro(x + DIR_LADO[l].x, y + DIR_LADO[l].y));
  }
  /** Casas livres encostadas na parede, com o lado da parede. */
  casasDeParede(): { x: number; y: number; lado: LadoParede }[] {
    const r: { x: number; y: number; lado: LadoParede }[] = [];
    for (const k of this.ordem) {
      const [x, y] = kxy(k);
      if (!this.livre(x, y)) continue;
      for (const lado of this.ladosParede(x, y)) r.push({ x, y, lado });
    }
    return r;
  }
  /** Casas livres (não ocupadas nem reservadas), em ordem estável. */
  livres(): Pos[] {
    return this.ordem.filter(k => !this.ocupadas.has(k) && !this.reservadas.has(k)).map(k => {
      const [x, y] = kxy(k);
      return { x, y };
    });
  }

  private conexoSem(extra: Set<string>): boolean {
    const resto = this.ordem.filter(k => !this.ocupadas.has(k) && !extra.has(k));
    if (resto.length === 0) return true;
    const alvo = new Set(resto);
    const fila = [resto[0] as string];
    const visto = new Set(fila);
    for (let i = 0; i < fila.length; i++) {
      const [x, y] = kxy(fila[i] as string);
      for (const d of VIZINHOS4) {
        const k = `${x + d.x},${y + d.y}`;
        if (alvo.has(k) && !visto.has(k)) {
          visto.add(k);
          fila.push(k);
        }
      }
    }
    return visto.size === resto.length;
  }

  /**
   * Encaixa um objeto de w×h casas. "parede": o lado comprido encosta inteiro na parede (rotação 0 = parede
   * ao norte, 90 = leste, 180 = sul, 270 = oeste). "centro": nenhuma casa encosta na parede. Null se não couber.
   */
  colocar(rng: () => number, w: number, h: number, modo: "parede" | "centro" | "qualquer", tentativas = 12): Encaixe | null {
    const candidatos: Encaixe[] = [];
    const orientacoes: [number, number, boolean][] = w === h ? [[w, h, false]] : [[w, h, false], [h, w, true]];
    for (const k of this.ordem) {
      const [x, y] = kxy(k);
      for (const [fw, fh, girado] of orientacoes) {
        let ok = true;
        for (let dy = 0; dy < fh && ok; dy++) for (let dx = 0; dx < fw && ok; dx++) if (!this.livre(x + dx, y + dy)) ok = false;
        if (!ok) continue;
        const pos = { x: x + fw / 2, y: y + fh / 2 };
        if (modo === "parede") {
          const ladoInteiro = (l: LadoParede): boolean => {
            const cel: Pos[] = [];
            if (l === "n") for (let dx = 0; dx < fw; dx++) cel.push({ x: x + dx, y });
            if (l === "s") for (let dx = 0; dx < fw; dx++) cel.push({ x: x + dx, y: y + fh - 1 });
            if (l === "o") for (let dy = 0; dy < fh; dy++) cel.push({ x, y: y + dy });
            if (l === "l") for (let dy = 0; dy < fh; dy++) cel.push({ x: x + fw - 1, y: y + dy });
            return cel.every(c => !this.dentro(c.x + DIR_LADO[l].x, c.y + DIR_LADO[l].y));
          };
          const lados: LadoParede[] = w === h ? ["n", "l", "s", "o"] : girado ? ["l", "o"] : ["n", "s"];
          for (const lado of lados.filter(ladoInteiro)) candidatos.push({ pos, rotacao: ROT_LADO[lado], x, y, fw, fh, lado });
        } else {
          let toca = false;
          for (let dy = 0; dy < fh && !toca; dy++)
            for (let dx = 0; dx < fw && !toca; dx++) if (this.ladosParede(x + dx, y + dy).length) toca = true;
          if (modo === "centro" && toca) continue;
          candidatos.push({ pos, rotacao: girado ? 90 : 0, x, y, fw, fh });
        }
      }
    }
    for (let t = 0; t < tentativas && candidatos.length; t++) {
      const i = Math.floor(rng() * candidatos.length);
      const c = candidatos[i] as Encaixe;
      candidatos.splice(i, 1);
      const marca = new Set<string>();
      for (let dy = 0; dy < c.fh; dy++) for (let dx = 0; dx < c.fw; dx++) marca.add(`${c.x + dx},${c.y + dy}`);
      if (!this.conexoSem(marca)) continue;
      for (const k of marca) this.ocupadas.add(k);
      return c;
    }
    return null;
  }
}

/** Centro da casa empurrado para o lado da parede (tocha, estátua encostada). */
export const deslocarParaParede = (x: number, y: number, lado: LadoParede, d = 0.38): Pos => ({
  x: x + 0.5 + DIR_LADO[lado].x * d,
  y: y + 0.5 + DIR_LADO[lado].y * d,
});
