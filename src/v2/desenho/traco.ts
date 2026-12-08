import { hashSeed, seededRandom, type Aleatorio } from "../../rng.js";

export type Pt = { x: number; y: number };

/** Ruído estável em [-1, 1] para uma posição (inteira ou não) a partir da semente numérica. */
export function ruido(base: number, a: number, b: number, c = 0): number {
  let h = base ^ Math.imul(Math.round(a * 64) | 0, 0x27d4eb2d);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) ^ Math.imul(Math.round(b * 64) | 0, 0x165667b1);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) ^ Math.imul(c | 0, 0x9e3779b1);
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  return ((h >>> 0) / 4294967295) * 2 - 1;
}

/** Fonte de aleatoriedade do desenho: tudo derivado da semente do mapa. */
export class Sorte {
  readonly base: number;
  constructor(readonly semente: string) {
    this.base = hashSeed(`traco|${semente}`);
  }
  /** Gerador para um ponto da grade e uma camada. */
  em(camada: string, x: number, y: number): Aleatorio {
    return seededRandom(`${this.semente}|${camada}|${x}|${y}`);
  }
  /** Tremido estável de um vértice (mesmo valor para quem compartilha o vértice). */
  tremido(x: number, y: number, canal: number): number {
    return ruido(this.base, x, y, canal);
  }
}

/** Linha tremida: desvio perpendicular estável nos pontos intermediários, extremos fixos. */
export function linhaTremida(sorte: Sorte, a: Pt, b: Pt, amp: number, passo: number, canal = 7): Pt[] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  const n = Math.max(1, Math.round(len / passo));
  const nx = -dy / (len || 1);
  const ny = dx / (len || 1);
  const pts: Pt[] = [a];
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = a.x + dx * t;
    const y = a.y + dy * t;
    const d = sorte.tremido(x, y, canal) * amp;
    pts.push({ x: x + nx * d, y: y + ny * d });
  }
  pts.push(b);
  return pts;
}

export function caminho(ctx: CanvasRenderingContext2D, pts: readonly Pt[], fechar = false): void {
  const p0 = pts[0];
  if (!p0) return;
  ctx.moveTo(p0.x, p0.y);
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i]!;
    ctx.lineTo(p.x, p.y);
  }
  if (fechar) ctx.closePath();
}

/** Caminho suave (quadráticas pelos pontos médios) por uma lista de pontos. */
export function caminhoSuave(ctx: CanvasRenderingContext2D, pts: readonly Pt[], fechar: boolean): void {
  const n = pts.length;
  if (n < 3) return caminho(ctx, pts, fechar);
  if (fechar) {
    const m0 = meio(pts[n - 1]!, pts[0]!);
    ctx.moveTo(m0.x, m0.y);
    for (let i = 0; i < n; i++) {
      const p = pts[i]!;
      const m = meio(p, pts[(i + 1) % n]!);
      ctx.quadraticCurveTo(p.x, p.y, m.x, m.y);
    }
    ctx.closePath();
    return;
  }
  ctx.moveTo(pts[0]!.x, pts[0]!.y);
  for (let i = 1; i < n - 1; i++) {
    const p = pts[i]!;
    const m = meio(p, pts[i + 1]!);
    ctx.quadraticCurveTo(p.x, p.y, m.x, m.y);
  }
  ctx.lineTo(pts[n - 1]!.x, pts[n - 1]!.y);
}

const meio = (a: Pt, b: Pt): Pt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** Ponto de contorno: `fixo` não é arredondado (canto de parede); `parede` vale para o segmento que sai dele. */
export type PtContorno = Pt & { fixo: boolean; parede: boolean };

/**
 * Chaikin em laço fechado respeitando pontos fixos: cantos livres viram curva,
 * cantos fixos (encontro com parede) ficam vivos.
 */
export function chaikinFechado(pts: readonly PtContorno[], iteracoes: number): PtContorno[] {
  let atual = [...pts];
  for (let it = 0; it < iteracoes; it++) {
    const novo: PtContorno[] = [];
    const n = atual.length;
    for (let i = 0; i < n; i++) {
      const a = atual[i]!;
      const b = atual[(i + 1) % n]!;
      const q: PtContorno = a.fixo ? a : { x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25, fixo: false, parede: a.parede };
      novo.push(q);
      if (!b.fixo) novo.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75, fixo: false, parede: false });
    }
    atual = novo;
  }
  return atual;
}

/** Elipse/círculo serrilhado: raio com tremido, `pontas` dentes. */
export function blob(sorte: Sorte, cx: number, cy: number, r: number, pontas: number, amp: number, canal: number): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < pontas; i++) {
    const ang = (i / pontas) * Math.PI * 2;
    const rr = r * (1 + amp * sorte.tremido(cx + i * 0.37, cy, canal));
    pts.push({ x: cx + Math.cos(ang) * rr, y: cy + Math.sin(ang) * rr });
  }
  return pts;
}
