import type { Area, Borda, Mapa, Porta, TipoArea } from "../tipos.js";
import { ESTILO_CADERNO, type EstiloTraco } from "./estilo.js";
import { andavel, cadeiasDeParede, chaveBorda, distanciaAoChao, extremos, lacos, lacosContorno, letra, type Laco } from "./geometria.js";
import { camadaDoObjeto, copa, desenharObjeto, type Pincel } from "./objetos.js";
import { caminho, chaikinFechado, linhaTremida, Sorte, type Pt, type PtContorno } from "./traco.js";

export type OpcoesTraco = {
  /** Lado de cada casa em pixels. */
  tamanhoCasa: number;
  estilo?: EstiloTraco;
  /** Grade fina sobre as casas andáveis (padrão true). */
  grade?: boolean;
  /** Áreas cobertas por um véu (o mestre vê o que ainda está oculto). */
  escurecerAreas?: Set<string>;
  /** Desenha a marca "S" nas portas secretas (padrão false: viram parede comum). */
  mostrarSecretas?: boolean;
  /** Desenha números e nomes das áreas no mapa (Chave do Mestre / DM Key, padrão false). */
  mostrarAreas?: boolean;
};

export function tamanhoEmPixelsV2(mapa: Mapa, tamanhoCasa: number): { largura: number; altura: number } {
  return { largura: mapa.largura * tamanhoCasa, altura: mapa.altura * tamanhoCasa };
}

type Fora = "rocha" | "mata" | "mar" | "campo";
const FORA: Record<Mapa["cenario"], Fora> = {
  masmorra: "rocha", caverna: "rocha", floresta: "mata", navio: "mar", casa: "campo", vila: "campo", cidade: "campo", cemiterio: "campo",
  estrada: "campo", acampamento: "mata", ruinas: "campo", templo: "campo", taverna: "campo", torre: "rocha",
  pantano: "campo", costa: "mar", deserto: "campo", oasis: "campo", desfiladeiro: "rocha",
  mina: "rocha", esgoto: "rocha", forte: "campo", arena: "rocha",
};

type Piso = "grama" | "tabuas" | "pedra";
const PISO: Record<TipoArea, Piso> = {
  sala: "pedra", corredor: "pedra", gruta: "pedra", rua: "pedra", praca: "pedra",
  comodo: "tabuas", construcao: "tabuas", conves: "tabuas", cabine: "tabuas", porao: "tabuas",
  clareira: "grama", trilha: "grama", patio: "grama",
};

/** Tudo o que as camadas compartilham. */
type Cena = {
  ctx: CanvasRenderingContext2D;
  mapa: Mapa;
  t: number;
  e: EstiloTraco;
  sorte: Sorte;
  fora: Fora;
  /** Contorno do chão já suavizado (px). */
  chao: PtContorno[][];
  /** Bordas tratadas como parede (paredes + portas). */
  bordasParede: Set<string>;
  /** Vértices e bordas encostados no maciço: regiões de terreno ficam retas ali (o recorte do chão faz a curva). */
  macico: { fixos: Set<string>; bordas: Set<string> };
};

function encostaNoMacico(mapa: Mapa): Cena["macico"] {
  const fixos = new Set<string>();
  const bordas = new Set<string>();
  for (let y = -1; y <= mapa.altura; y++) for (let x = -1; x <= mapa.largura; x++) {
    if (andavel(mapa, x, y)) continue;
    for (const [vx, vy] of [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]] as const) fixos.add(`${vx},${vy}`);
    bordas.add(`n${x},${y}`); bordas.add(`n${x},${y + 1}`); bordas.add(`o${x},${y}`); bordas.add(`o${x + 1},${y}`);
  }
  return { fixos, bordas };
}

/** Separa um laço suavizado em trechos que levam traço (segmentos sem `parede`). */
function trechosLivres(lacosPx: readonly PtContorno[][]): { fechados: Pt[][]; trechos: Pt[][] } {
  const trechos: Pt[][] = [];
  const fechados: Pt[][] = [];
  for (const l of lacosPx) {
    const n = l.length;
    const ini = l.findIndex((p) => p.parede);
    if (ini < 0) { fechados.push(l); continue; }
    let atual: Pt[] = [];
    for (let k = 1; k <= n; k++) {
      const i = (ini + k) % n;
      const p = l[i]!;
      if (!p.parede) {
        if (!atual.length) atual.push(p);
        atual.push(l[(i + 1) % n]!);
      } else if (atual.length) { trechos.push(atual); atual = []; }
    }
    if (atual.length) trechos.push(atual);
  }
  return { fechados, trechos };
}

function riscarLivres(ctx: CanvasRenderingContext2D, lacosPx: readonly PtContorno[][]): void {
  const { fechados, trechos } = trechosLivres(lacosPx);
  ctx.beginPath();
  for (const f of fechados) caminho(ctx, f, true);
  for (const tr of trechos) caminho(ctx, tr);
}

/** Troca o alfa de uma cor rgba()/hex por `fator` × alfa original. */
export function comAlfa(cor: string, fator: number): string {
  const m = /^rgba?\(([^)]+)\)$/.exec(cor.trim());
  if (m) {
    const partes = m[1]!.split(",").map((s) => s.trim());
    const a = partes[3] !== undefined ? Number(partes[3]) : 1;
    return `rgba(${partes[0]},${partes[1]},${partes[2]},${+(a * fator).toFixed(3)})`;
  }
  const h = /^#([0-9a-f]{6})$/i.exec(cor.trim());
  if (h) {
    const n = parseInt(h[1]!, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${+fator.toFixed(3)})`;
  }
  return cor;
}

/** Suaviza um laço da grade: tremido nos vértices livres e Chaikin; vértices fixos (paredes) ficam vivos. */
function suavizar(laco: Laco, c: Pick<Cena, "sorte" | "t">, opc: { fixos?: Set<string>; paredes?: Set<string>; amp: number; iter: number; canal: number; medias?: number }): PtContorno[] {
  const { t, sorte } = c;
  const pts: PtContorno[] = laco.pts.map((p, i) => {
    const fixo = opc.fixos?.has(`${p.x},${p.y}`) ?? false;
    const dx = fixo ? 0 : sorte.tremido(p.x, p.y, opc.canal) * opc.amp;
    const dy = fixo ? 0 : sorte.tremido(p.x, p.y, opc.canal + 1) * opc.amp;
    return { x: (p.x + dx) * t, y: (p.y + dy) * t, fixo, parede: opc.paredes?.has(laco.bordas[i]!) ?? false };
  });
  return chaikinFechado(mediasFechado(pts, opc.medias ?? 0), opc.iter);
}

/** Passadas de ponto médio (cantos livres trocados pelos meios das arestas): escadinha de casas vira reta diagonal. */
function mediasFechado(pts: PtContorno[], passadas: number): PtContorno[] {
  let atual = pts;
  for (let k = 0; k < passadas; k++) {
    const novo: PtContorno[] = [];
    const n = atual.length;
    for (let i = 0; i < n; i++) {
      const a = atual[i]!;
      const b = atual[(i + 1) % n]!;
      if (a.fixo) novo.push(a);
      novo.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, fixo: false, parede: a.parede });
    }
    atual = novo;
  }
  return atual;
}

function caminhoLacos(ctx: CanvasRenderingContext2D, lacosPx: readonly Pt[][]): void {
  ctx.beginPath();
  for (const l of lacosPx) caminho(ctx, l, true);
}

// ——— camadas ——————————————————————————————————————————————————————————————

function papel(c: Cena): void {
  const { ctx, mapa, t, e, sorte } = c;
  const W = mapa.largura * t;
  const H = mapa.altura * t;
  ctx.fillStyle = e.papel;
  ctx.fillRect(0, 0, W, H);
  const rnd = sorte.em("papel", 0, 0);
  const manchas = Math.ceil((mapa.largura * mapa.altura) / 30);
  for (let i = 0; i < manchas; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const r = t * (2 + rnd() * 5);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, e.papelMancha);
    g.addColorStop(1, comAlfa(e.papelMancha, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // fibras e pintinhas do papel
  ctx.fillStyle = comAlfa(e.tintaFraca, 0.25);
  const pintas = mapa.largura * mapa.altura * 2;
  for (let i = 0; i < pintas; i++) {
    const s = t * (0.015 + rnd() * 0.03);
    ctx.fillRect(rnd() * W, rnd() * H, s, s);
  }
}

/** Hachura de rocha: feixes de traços curtos numa faixa em volta do chão. */
function hachura(c: Cena, dist: number[]): void {
  const { ctx, mapa, t, e, sorte } = c;
  ctx.save();
  ctx.lineCap = "round";
  // lavada escura colada ao chão, seguindo o contorno suave (sem degraus de casa)
  ctx.lineJoin = "round";
  for (const [larg, alfa] of [[2.6, 0.16], [1.2, 0.3]] as const) {
    caminhoLacos(ctx, c.chao);
    ctx.strokeStyle = comAlfa(e.sombra, alfa);
    ctx.lineWidth = larg * t;
    ctx.stroke();
  }
  // feixes: escuros junto do chão, mais fracos e esparsos para fora
  const feixesPorFaixa: [number, string, number][] = [[1, comAlfa(e.tinta, 0.62), 1.15], [2, e.tintaFraca, 1], [3, comAlfa(e.tintaFraca, 0.6), 0.9]];
  for (const [faixa, cor, esp] of feixesPorFaixa) {
    ctx.strokeStyle = cor;
    ctx.lineWidth = Math.max(0.5, e.espDetalhe * t * esp);
    ctx.beginPath();
    for (let y = 0; y < mapa.altura; y++) for (let x = 0; x < mapa.largura; x++) {
      const d = dist[y * mapa.largura + x]!;
      if (d !== faixa) continue;
      const rnd = sorte.em("hachura", x, y);
      const feixes = d === 1 ? 6 : d === 2 ? 4 : rnd() < 0.6 ? 2 : 0;
      for (let f = 0; f < feixes; f++) {
        const cx = (x + rnd()) * t;
        const cy = (y + rnd()) * t;
        const ang = rnd() * Math.PI;
        const n = 4 + Math.floor(rnd() * 3);
        const L = t * (0.3 + rnd() * 0.18);
        const ux = Math.cos(ang);
        const uy = Math.sin(ang);
        const passo = t * 0.07;
        for (let k = 0; k < n; k++) {
          const off = (k - (n - 1) / 2) * passo;
          const px = cx - uy * off;
          const py = cy + ux * off;
          const l = L * (0.75 + rnd() * 0.35);
          ctx.moveTo(px - (ux * l) / 2, py - (uy * l) / 2);
          ctx.lineTo(px + (ux * l) / 2, py + (uy * l) / 2);
        }
      }
    }
    ctx.stroke();
  }
  // pedrinhas soltas na rocha
  ctx.lineWidth = Math.max(0.5, e.espDetalhe * t);
  for (let y = 0; y < mapa.altura; y++) for (let x = 0; x < mapa.largura; x++) {
    const d = dist[y * mapa.largura + x]!;
    if (d < 1 || d > 2) continue;
    const rnd = sorte.em("seixo", x, y);
    if (rnd() > 0.22) continue;
    pedrinha(c, (x + 0.2 + rnd() * 0.6) * t, (y + 0.2 + rnd() * 0.6) * t, t * (0.05 + rnd() * 0.05), rnd);
  }
  ctx.restore();
}

function pedrinha(c: Cena, x: number, y: number, r: number, rnd: () => number): void {
  const { ctx, e, t } = c;
  const lados = 5 + Math.floor(rnd() * 3);
  const pts: Pt[] = [];
  for (let k = 0; k < lados; k++) {
    const a = (k / lados) * Math.PI * 2;
    const rr = r * (0.7 + rnd() * 0.5);
    pts.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr * 0.85 });
  }
  ctx.beginPath();
  caminho(ctx, pts, true);
  ctx.fillStyle = e.chao;
  ctx.fill();
  ctx.strokeStyle = e.tinta;
  ctx.lineWidth = Math.max(0.5, e.espDetalhe * t * 0.9);
  ctx.stroke();
}

function tufo(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.moveTo(x - s * 0.5, y - s * 0.7);
  ctx.lineTo(x - s * 0.1, y);
  ctx.lineTo(x, y - s);
  ctx.moveTo(x + s * 0.1, y);
  ctx.lineTo(x + s * 0.5, y - s * 0.65);
}

function campo(c: Cena): void {
  const { ctx, mapa, t, e, sorte } = c;
  ctx.save();
  ctx.fillStyle = e.grama;
  for (let y = 0; y < mapa.altura; y++) for (let x = 0; x < mapa.largura; x++) {
    if (!andavel(mapa, x, y)) ctx.fillRect(x * t, y * t, t, t);
  }
  ctx.strokeStyle = e.tintaFraca;
  ctx.lineWidth = Math.max(0.5, e.espDetalhe * t * 0.8);
  ctx.beginPath();
  for (let y = 0; y < mapa.altura; y++) for (let x = 0; x < mapa.largura; x++) {
    if (andavel(mapa, x, y)) continue;
    const rnd = sorte.em("campo", x, y);
    const n = Math.floor(rnd() * 3);
    for (let k = 0; k < n; k++) tufo(ctx, (x + rnd()) * t, (y + rnd()) * t, t * 0.14);
  }
  ctx.stroke();
  ctx.restore();
}

function mar(c: Cena): void {
  const { ctx, mapa, t, e, sorte } = c;
  ctx.save();
  ctx.fillStyle = e.mar;
  for (let y = 0; y < mapa.altura; y++) for (let x = 0; x < mapa.largura; x++) {
    if (!andavel(mapa, x, y)) ctx.fillRect(x * t, y * t, t, t);
  }
  ctx.strokeStyle = e.tintaFraca;
  ctx.lineWidth = Math.max(0.5, e.espDetalhe * t);
  ctx.beginPath();
  for (let y = 0; y < mapa.altura; y++) for (let x = 0; x < mapa.largura; x++) {
    if (andavel(mapa, x, y)) continue;
    const rnd = sorte.em("mar", x, y);
    if (rnd() > 0.4) continue;
    onda(ctx, (x + rnd()) * t, (y + rnd()) * t, t * 0.35);
  }
  ctx.stroke();
  ctx.restore();
}

function onda(ctx: CanvasRenderingContext2D, x: number, y: number, L: number): void {
  ctx.moveTo(x - L / 2, y);
  ctx.quadraticCurveTo(x - L / 4, y - L * 0.22, x, y);
  ctx.quadraticCurveTo(x + L / 4, y + L * 0.22, x + L / 2, y);
}

/** Área mais específica (filha) de cada casa. */
function areasPorCasa(mapa: Mapa): Map<number, Area> {
  const m = new Map<number, Area>();
  for (const a of mapa.areas) for (const p of a.casas) {
    const k = p.y * mapa.largura + p.x;
    const atual = m.get(k);
    if (!atual || (a.pai && !atual.pai) || a.pai === atual.id) m.set(k, a);
  }
  return m;
}

function texturaPiso(c: Cena): void {
  const { ctx, mapa, t, e, sorte } = c;
  const porCasa = areasPorCasa(mapa);
  const padrao: Piso = c.fora === "mata" ? "grama" : c.fora === "mar" ? "tabuas" : "pedra";
  ctx.save();
  ctx.lineCap = "round";
  const grama = new Path2DLike();
  const tabuas = new Path2DLike();
  const rachas = new Path2DLike();
  for (let y = 0; y < mapa.altura; y++) for (let x = 0; x < mapa.largura; x++) {
    const l = letra(mapa, x, y);
    if (l !== "." && l !== "D") continue;
    const area = porCasa.get(y * mapa.largura + x);
    const piso = area ? PISO[area.tipo] ?? padrao : padrao;
    const rnd = sorte.em("piso", x, y);
    if (piso === "grama") {
      ctx.fillStyle = e.grama;
      ctx.fillRect(x * t, y * t, t, t);
      const n = Math.floor(rnd() * 2.6);
      for (let k = 0; k < n; k++) grama.tufo((x + 0.1 + rnd() * 0.8) * t, (y + 0.2 + rnd() * 0.7) * t, t * (0.13 + rnd() * 0.07));
      if (rnd() < 0.12) grama.ponto((x + rnd()) * t, (y + rnd()) * t, t * 0.03);
    } else if (piso === "tabuas") {
      // tábuas horizontais (3 por casa) com emendas desencontradas
      for (let k = 1; k <= 3; k++) {
        const yy = (y + k / 3) * t;
        if (k < 3) tabuas.linha(x * t, yy, (x + 1) * t, yy);
        const emenda = (x + ((k * 0.37 + y * 0.61 + x * 0.13) % 1)) * t;
        if (rnd() < 0.55) tabuas.linha(emenda, (y + (k - 1) / 3) * t, emenda, yy);
      }
    } else {
      const n = Math.floor(rnd() * 3);
      for (let k = 0; k < n; k++) rachas.ponto((x + rnd()) * t, (y + rnd()) * t, t * (0.015 + rnd() * 0.02));
      if (rnd() < 0.07) {
        const x0 = (x + rnd()) * t;
        const y0 = (y + rnd()) * t;
        rachas.racha(x0, y0, t * 0.3, rnd);
      }
      if (rnd() < 0.05) pedrinha(c, (x + 0.2 + rnd() * 0.6) * t, (y + 0.2 + rnd() * 0.6) * t, t * 0.05, rnd);
    }
  }
  ctx.strokeStyle = e.tintaFraca;
  ctx.fillStyle = e.tintaFraca;
  ctx.lineWidth = Math.max(0.6, e.espDetalhe * t);
  grama.riscar(ctx);
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = Math.max(0.5, e.espDetalhe * t * 0.6);
  tabuas.riscar(ctx);
  ctx.globalAlpha = 0.7;
  rachas.riscar(ctx);
  ctx.restore();
}

/** Acumula traços e pontos para riscar de uma vez (menos chamadas no canvas). */
class Path2DLike {
  private ops: ((ctx: CanvasRenderingContext2D) => void)[] = [];
  private pontos: [number, number, number][] = [];
  linha(x1: number, y1: number, x2: number, y2: number): void {
    this.ops.push((ctx) => { ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); });
  }
  tufo(x: number, y: number, s: number): void {
    this.ops.push((ctx) => tufo(ctx, x, y, s));
  }
  racha(x: number, y: number, L: number, rnd: () => number): void {
    const pts: Pt[] = [{ x, y }];
    let a = rnd() * Math.PI * 2;
    for (let i = 0; i < 3; i++) {
      a += (rnd() - 0.5) * 1.2;
      const p = pts[pts.length - 1]!;
      pts.push({ x: p.x + Math.cos(a) * L / 3, y: p.y + Math.sin(a) * L / 3 });
    }
    this.ops.push((ctx) => caminho(ctx, pts));
  }
  ponto(x: number, y: number, r: number): void {
    this.pontos.push([x, y, r]);
  }
  riscar(ctx: CanvasRenderingContext2D): void {
    if (this.ops.length) {
      ctx.beginPath();
      for (const op of this.ops) op(ctx);
      ctx.stroke();
    }
    if (this.pontos.length) {
      ctx.beginPath();
      for (const [x, y, r] of this.pontos) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2); }
      ctx.fill();
    }
  }
}

/** Terrenos especiais: trilha, água, difícil (antes da grade) e abismo (depois). */
function caminhos(c: Cena): void {
  const { ctx, mapa, t, e, sorte } = c;
  if (!mapa.terreno.some((l) => l.includes("="))) return;
  const ls = lacos(mapa, (x, y) => letra(mapa, x, y) === "=" || !andavel(mapa, x, y)).map((l) => suavizar(l, c, { fixos: c.macico.fixos, paredes: c.macico.bordas, amp: 0.22, iter: 3, canal: 21 }));
  if (!ls.length) return;
  ctx.save();
  caminhoLacos(ctx, ls);
  ctx.fillStyle = e.terra;
  ctx.fill("evenodd");
  ctx.save();
  riscarLivres(ctx, ls);
  ctx.setLineDash([t * 0.18, t * 0.14]);
  ctx.strokeStyle = e.tintaFraca;
  ctx.lineWidth = Math.max(0.5, e.espDetalhe * t * 0.8);
  ctx.stroke();
  ctx.restore();
  caminhoLacos(ctx, ls);
  ctx.clip("evenodd");
  const pontos = new Path2DLike();
  for (let y = 0; y < mapa.altura; y++) for (let x = 0; x < mapa.largura; x++) {
    if (letra(mapa, x, y) !== "=") continue;
    const rnd = sorte.em("trilha", x, y);
    for (let k = 0; k < 5; k++) pontos.ponto((x + rnd()) * t, (y + rnd()) * t, t * (0.012 + rnd() * 0.02));
    if (rnd() < 0.3) pedrinha(c, (x + 0.15 + rnd() * 0.7) * t, (y + 0.15 + rnd() * 0.7) * t, t * (0.04 + rnd() * 0.04), rnd);
  }
  ctx.fillStyle = e.tintaFraca;
  pontos.riscar(ctx);
  ctx.restore();
}

function aguas(c: Cena): void {
  const { ctx, mapa, t, e, sorte } = c;
  const ehAgua = (x: number, y: number) => { const l = letra(mapa, x, y); return l === "~" || l === "W"; };
  // o maciço entra na região: a água encosta na parede (o recorte do chão esconde o resto)
  if (!mapa.terreno.some((l) => l.includes("~") || l.includes("W"))) return;
  const rasa = lacos(mapa, (x, y) => ehAgua(x, y) || !andavel(mapa, x, y)).map((l) => suavizar(l, c, { fixos: c.macico.fixos, paredes: c.macico.bordas, amp: 0.28, iter: 4, canal: 31 }));
  if (!rasa.length) return;
  const funda = lacos(mapa, (x, y) => letra(mapa, x, y) === "W").map((l) => suavizar(l, c, { amp: 0.32, iter: 4, canal: 33 }));
  ctx.save();
  caminhoLacos(ctx, rasa);
  ctx.fillStyle = e.agua;
  ctx.fill("evenodd");
  if (funda.length) {
    caminhoLacos(ctx, funda);
    ctx.fillStyle = e.aguaFunda;
    ctx.fill("evenodd");
  }
  ctx.lineCap = "round";
  ctx.strokeStyle = e.tintaFraca;
  ctx.lineWidth = Math.max(0.5, e.espDetalhe * t);
  ctx.beginPath();
  for (let y = 0; y < mapa.altura; y++) for (let x = 0; x < mapa.largura; x++) {
    if (!ehAgua(x, y)) continue;
    const rnd = sorte.em("agua", x, y);
    const n = letra(mapa, x, y) === "W" ? 2 : rnd() < 0.6 ? 1 : 0;
    for (let k = 0; k < n; k++) onda(ctx, (x + 0.25 + rnd() * 0.5) * t, (y + 0.2 + rnd() * 0.6) * t, t * 0.4);
  }
  ctx.stroke();
  // margem: traço fino só onde a água encontra o chão
  riscarLivres(ctx, rasa);
  ctx.strokeStyle = e.tinta;
  ctx.lineWidth = Math.max(0.6, e.espDetalhe * t * 1.6);
  ctx.stroke();
  ctx.restore();
}

function dificil(c: Cena): void {
  const { ctx, mapa, t, e, sorte } = c;
  const raizes = new Path2DLike();
  for (let y = 0; y < mapa.altura; y++) for (let x = 0; x < mapa.largura; x++) {
    if (letra(mapa, x, y) !== "D") continue;
    const rnd = sorte.em("dificil", x, y);
    if (c.fora === "mata") {
      for (let k = 0; k < 2; k++) raizes.racha((x + rnd()) * t, (y + rnd()) * t, t * 0.5, rnd);
    }
    const n = 3 + Math.floor(rnd() * 4);
    for (let k = 0; k < n; k++) pedrinha(c, (x + 0.12 + rnd() * 0.76) * t, (y + 0.12 + rnd() * 0.76) * t, t * (0.04 + rnd() * 0.06), rnd);
    for (let k = 0; k < 4; k++) raizes.ponto((x + rnd()) * t, (y + rnd()) * t, t * 0.018);
  }
  ctx.save();
  ctx.strokeStyle = e.tinta;
  ctx.fillStyle = e.tintaFraca;
  ctx.lineWidth = Math.max(0.5, e.espDetalhe * t);
  raizes.riscar(ctx);
  ctx.restore();
}

function abismos(c: Cena): void {
  const { ctx, mapa, t, e, sorte } = c;
  if (!mapa.terreno.some((l) => l.includes("C"))) return;
  const ls = lacos(mapa, (x, y) => letra(mapa, x, y) === "C" || !andavel(mapa, x, y)).map((l) => suavizar(l, c, { fixos: c.macico.fixos, paredes: c.macico.bordas, amp: 0.15, iter: 2, canal: 41 }));
  if (!ls.length) return;
  ctx.save();
  caminhoLacos(ctx, ls);
  ctx.fillStyle = e.abismo;
  ctx.fill("evenodd");
  riscarLivres(ctx, ls);
  ctx.strokeStyle = e.tinta;
  ctx.lineWidth = e.espContorno * t;
  ctx.lineJoin = "round";
  ctx.stroke();
  // fendas claras para dar profundidade
  caminhoLacos(ctx, ls);
  ctx.clip("evenodd");
  ctx.strokeStyle = comAlfa(e.chao, 0.25);
  ctx.lineWidth = Math.max(0.5, e.espDetalhe * t);
  const rach = new Path2DLike();
  for (let y = 0; y < mapa.altura; y++) for (let x = 0; x < mapa.largura; x++) {
    if (letra(mapa, x, y) !== "C") continue;
    const rnd = sorte.em("abismo", x, y);
    if (rnd() < 0.5) rach.racha((x + rnd()) * t, (y + rnd()) * t, t * 0.6, rnd);
  }
  rach.riscar(ctx);
  ctx.restore();
}

function grade(c: Cena): void {
  const { ctx, mapa, t, e, sorte } = c;
  ctx.save();
  caminhoLacos(ctx, c.chao);
  ctx.clip("evenodd");
  ctx.strokeStyle = comAlfa(e.tintaFraca, 0.75);
  ctx.lineWidth = Math.max(0.5, e.espGrade * t);
  ctx.beginPath();
  const amp = 0.03;
  for (let x = 1; x < mapa.largura; x++) {
    let ini = -1;
    for (let y = 0; y <= mapa.altura; y++) {
      const ativo = y < mapa.altura && (andavel(mapa, x, y) || andavel(mapa, x - 1, y));
      if (ativo && ini < 0) ini = y;
      if (!ativo && ini >= 0) {
        const pts: Pt[] = [];
        for (let k = ini; k <= y; k++) pts.push({ x: (x + sorte.tremido(x, k, 51) * amp) * t, y: k * t });
        caminho(ctx, pts);
        ini = -1;
      }
    }
  }
  for (let y = 1; y < mapa.altura; y++) {
    let ini = -1;
    for (let x = 0; x <= mapa.largura; x++) {
      const ativo = x < mapa.largura && (andavel(mapa, x, y) || andavel(mapa, x, y - 1));
      if (ativo && ini < 0) ini = x;
      if (!ativo && ini >= 0) {
        const pts: Pt[] = [];
        for (let k = ini; k <= x; k++) pts.push({ x: k * t, y: (y + sorte.tremido(k, y, 52) * amp) * t });
        caminho(ctx, pts);
        ini = -1;
      }
    }
  }
  ctx.stroke();
  ctx.restore();
}

function luzes(c: Cena): void {
  const { ctx, mapa, t, e } = c;
  if (!mapa.luzes.length) return;
  ctx.save();
  ctx.globalCompositeOperation = e.luzComposicao;
  const porCasa = areasPorCasa(mapa);
  for (const l of mapa.luzes) {
    // o brilho fica na área da luz (não atravessa parede); luz fora de área brilha livre
    const area = porCasa.get(Math.floor(l.pos.y) * mapa.largura + Math.floor(l.pos.x));
    ctx.save();
    if (area && mapa.paredes.length) {
      ctx.beginPath();
      for (const p of area.casas) ctx.rect(p.x * t, p.y * t, t, t);
      ctx.clip();
    }
    const cx = l.pos.x * t;
    const cy = l.pos.y * t;
    const R = Math.max(0.5, l.raio) * t;
    const cor = l.cor === "magia" ? e.luzMagia : l.cor === "dia" ? e.luzDia : e.luzFogo;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    g.addColorStop(0, cor);
    g.addColorStop(0.35, comAlfa(cor, 0.6));
    g.addColorStop(0.7, comAlfa(cor, 0.18));
    g.addColorStop(1, comAlfa(cor, 0));
    ctx.fillStyle = g;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    ctx.restore();
  }
  ctx.restore();
}

/** Mata fechada: copas sobrepostas em toda casa "#" (a da borda da clareira invade um pouco o chão). */
function mata(c: Cena, dist: number[]): void {
  const { ctx, mapa, t, e, sorte } = c;
  ctx.save();
  ctx.fillStyle = comAlfa(e.sombra, 1.4);
  for (let y = 0; y < mapa.altura; y++) for (let x = 0; x < mapa.largura; x++) {
    if (!andavel(mapa, x, y)) ctx.fillRect(x * t, y * t, t, t);
  }
  type Copa = { x: number; y: number; r: number; v: number; ordem: number; rnd: () => number };
  const copas: Copa[] = [];
  // trilhas ("=") ficam à vista: a copa vizinha encolhe até no máximo roçar a trilha
  const trilha: { x: number; y: number }[] = [];
  for (let y = 0; y < mapa.altura; y++) for (let x = 0; x < mapa.largura; x++) if (letra(mapa, x, y) === "=") trilha.push({ x, y });
  const porTrilha = new Map<string, { x: number; y: number }[]>();
  for (const p of trilha) {
    const k = `${Math.floor(p.x / 4)},${Math.floor(p.y / 4)}`;
    const l = porTrilha.get(k) ?? [];
    l.push(p);
    porTrilha.set(k, l);
  }
  const folgaTrilha = (cx: number, cy: number): number => {
    let melhor = Infinity;
    const bx = Math.floor(cx / 4), by = Math.floor(cy / 4);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      for (const p of porTrilha.get(`${bx + dx},${by + dy}`) ?? []) {
        const ex = Math.max(p.x - cx, 0, cx - (p.x + 1));
        const ey = Math.max(p.y - cy, 0, cy - (p.y + 1));
        melhor = Math.min(melhor, Math.hypot(ex, ey));
      }
    }
    return melhor;
  };
  for (let y = 0; y < mapa.altura; y++) for (let x = 0; x < mapa.largura; x++) {
    const d = dist[y * mapa.largura + x]!;
    if (d < 1) continue;
    const rnd = sorte.em("mata", x, y);
    // densidade: 1 copa grande por casa, menos no miolo (as grandes cobrem)
    if (d > 2 && rnd() < 0.55) continue;
    let r = t * (d === 1 ? 0.75 + rnd() * 0.4 : d === 2 ? 0.85 + rnd() * 0.5 : 1.1 + rnd() * 0.7);
    const cx = x + 0.5 + (rnd() - 0.5) * 0.6;
    const cy = y + 0.5 + (rnd() - 0.5) * 0.6;
    if (trilha.length) r = Math.min(r, Math.max(t * 0.42, (folgaTrilha(cx, cy) + 0.12) * t));
    copas.push({ x: cx * t, y: cy * t, r, v: rnd(), ordem: rnd(), rnd });
  }
  copas.sort((a, b) => a.ordem - b.ordem);
  for (const k of copas) {
    ctx.save();
    ctx.translate(k.x, k.y);
    const p: Pincel = { ctx, t, e, rnd: k.rnd, v: k.v, sorte, sx: t * 0.1, sy: t * 0.13, tipo: "arvore" };
    copa(p, k.r);
    ctx.restore();
  }
  ctx.restore();
}

/** Traço grosso suave onde o chão encontra o maciço sem parede. */
function contorno(c: Cena): void {
  const { ctx, t, e } = c;
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const tracar = () => riscarLivres(ctx, c.chao);
  ctx.save();
  ctx.translate(t * 0.04, t * 0.05);
  tracar();
  const esp = c.fora === "mar" ? e.espParede * 1.15 : e.espContorno;
  ctx.strokeStyle = e.sombra;
  ctx.lineWidth = esp * t * 1.8;
  ctx.stroke();
  ctx.restore();
  if (c.fora === "mar") {
    // amurada: segundo traço fino por dentro do casco
    ctx.save();
    caminhoLacos(ctx, c.chao);
    ctx.clip("evenodd");
    tracar();
    ctx.strokeStyle = e.tinta;
    ctx.lineWidth = esp * t * 3.4;
    ctx.stroke();
    tracar();
    ctx.strokeStyle = e.preenchimento;
    ctx.lineWidth = esp * t * 2.4;
    ctx.stroke();
    ctx.restore();
  }
  tracar();
  ctx.strokeStyle = e.tinta;
  ctx.lineWidth = esp * t;
  ctx.stroke();
  ctx.restore();
}

function paredes(c: Cena, bordas: readonly Borda[]): void {
  const { ctx, t, e, sorte } = c;
  if (!bordas.length) return;
  const cadeias = cadeiasDeParede(bordas).map((cad) => {
    const vs = cad.map((v) => ({ x: (v.x + sorte.tremido(v.x, v.y, 61) * 0.035) * t, y: (v.y + sorte.tremido(v.x, v.y, 62) * 0.035) * t }));
    const pts: Pt[] = [];
    for (let i = 0; i < vs.length - 1; i++) {
      const seg = linhaTremida(sorte, vs[i]!, vs[i + 1]!, t * 0.018, t * 0.34, 63);
      if (i > 0) seg.shift();
      pts.push(...seg);
    }
    const fechada = cad.length > 2 && cad[0]!.x === cad[cad.length - 1]!.x && cad[0]!.y === cad[cad.length - 1]!.y;
    return { pts, fechada };
  });
  const tracar = (dx: number, dy: number) => {
    ctx.beginPath();
    for (const { pts, fechada } of cadeias) {
      caminho(ctx, pts.map((p) => ({ x: p.x + dx, y: p.y + dy })), fechada);
    }
  };
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  tracar(t * 0.05, t * 0.06);
  ctx.strokeStyle = e.sombra;
  ctx.lineWidth = e.espParede * t * 1.7;
  ctx.stroke();
  tracar(0, 0);
  ctx.strokeStyle = e.tinta;
  ctx.lineWidth = e.espParede * t;
  ctx.stroke();
  // segunda passada mais fina e deslocada: traço de pena irregular
  tracar(t * 0.018, -t * 0.014);
  ctx.lineWidth = e.espParede * t * 0.55;
  ctx.stroke();
  ctx.restore();
}

function portas(c: Cena, lista: readonly Porta[], mostrarSecretas: boolean): void {
  const { ctx, t, e } = c;
  ctx.save();
  ctx.lineJoin = "round";
  for (const p of lista) {
    const [a, b] = extremos(p.borda);
    const cx = ((a.x + b.x) / 2) * t;
    const cy = ((a.y + b.y) / 2) * t;
    ctx.save();
    ctx.translate(cx, cy);
    if (p.borda.lado === "o") ctx.rotate(Math.PI / 2);
    // eixo x local ao longo da borda
    if (p.tipo === "secreta") {
      if (mostrarSecretas) {
        // "S" sobre a própria parede, num respiro de papel
        ctx.rotate(p.borda.lado === "o" ? -Math.PI / 2 : 0);
        ctx.beginPath();
        ctx.ellipse(0, 0, t * 0.2, t * 0.26, 0, 0, Math.PI * 2);
        ctx.fillStyle = e.chao;
        ctx.fill();
        ctx.fillStyle = e.tinta;
        ctx.font = `italic bold ${Math.round(t * 0.46)}px ${e.fonte}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("S", 0, t * 0.02);
      }
      ctx.restore();
      continue;
    }
    ctx.strokeStyle = e.tinta;
    ctx.lineWidth = e.espObjeto * t;
    if (p.tipo === "arco") {
      // dois pilares fortes e o vão do arco marcado dos dois lados da parede
      const lw = Math.max(1, e.espDetalhe * t * 1.4);
      ctx.beginPath();
      ctx.moveTo(-t * 0.4, -t * 0.12);
      ctx.lineTo(t * 0.4, -t * 0.12);
      ctx.moveTo(-t * 0.4, t * 0.12);
      ctx.lineTo(t * 0.4, t * 0.12);
      ctx.lineWidth = lw;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-t * 0.4, 0);
      ctx.quadraticCurveTo(0, -t * 0.09, t * 0.4, 0);
      ctx.setLineDash([Math.max(1.5, t * 0.07), Math.max(1.5, t * 0.07)]);
      ctx.lineWidth = Math.max(0.8, e.espDetalhe * t);
      ctx.stroke();
      ctx.setLineDash([]);
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.rect(s * t * 0.5 - t * 0.13, -t * 0.19, t * 0.26, t * 0.38);
        ctx.fillStyle = e.tinta;
        ctx.fill();
        ctx.beginPath();
        ctx.rect(s * t * 0.5 - t * 0.06, -t * 0.08, t * 0.12, t * 0.16);
        ctx.fillStyle = e.preenchimentoEscuro;
        ctx.fill();
      }
    } else if (p.tipo === "portao") {
      ctx.beginPath();
      ctx.rect(-t * 0.46, -t * 0.12, t * 0.92, t * 0.24);
      ctx.fillStyle = e.preenchimentoEscuro;
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      for (let k = -3; k <= 3; k++) { ctx.moveTo(k * t * 0.12, -t * 0.12); ctx.lineTo(k * t * 0.12, t * 0.12); }
      ctx.moveTo(0, -t * 0.12);
      ctx.lineTo(0, t * 0.12);
      ctx.lineWidth = e.espDetalhe * t;
      ctx.stroke();
    } else if (p.tipo === "escada") {
      ctx.beginPath();
      ctx.rect(-t * 0.4, -t * 0.2, t * 0.8, t * 0.4);
      ctx.fillStyle = e.preenchimento;
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      for (let k = 1; k < 4; k++) { ctx.moveTo(-t * 0.4, -t * 0.2 + k * t * 0.1); ctx.lineTo(t * 0.4, -t * 0.2 + k * t * 0.1); }
      ctx.lineWidth = e.espDetalhe * t;
      ctx.stroke();
    } else {
      // porta comum: folha sobre a parede, com batente
      ctx.beginPath();
      ctx.rect(-t * 0.3, -t * 0.1, t * 0.6, t * 0.2);
      ctx.fillStyle = e.chao;
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-t * 0.3, 0);
      ctx.lineTo(t * 0.3, 0);
      ctx.lineWidth = e.espDetalhe * t;
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

function veu(c: Cena, ids: Set<string>): void {
  const { ctx, mapa, t, e } = c;
  if (!ids.size) return;
  ctx.save();
  ctx.fillStyle = e.veu;
  const feitas = new Set<number>();
  for (const a of mapa.areas) {
    if (!ids.has(a.id)) continue;
    for (const p of a.casas) {
      const k = p.y * mapa.largura + p.x;
      if (feitas.has(k)) continue;
      feitas.add(k);
      ctx.fillRect(p.x * t, p.y * t, t, t);
    }
  }
  ctx.restore();
}

/** Ponto interno seguro para ancorar o rótulo de uma área (em unidades de casa). */
function pontoRotuloArea(mapa: Mapa, area: Area): { x: number; y: number } | null {
  const base = area.casas.filter((p) => andavel(mapa, p.x, p.y));
  const lista = base.length ? base : area.casas;
  if (!lista.length) return null;
  const cx = lista.reduce((s, p) => s + p.x + 0.5, 0) / lista.length;
  const cy = lista.reduce((s, p) => s + p.y + 0.5, 0) / lista.length;
  const tx = Math.floor(cx);
  const ty = Math.floor(cy);
  if (lista.some((p) => p.x === tx && p.y === ty)) return { x: cx, y: cy };
  let melhor = lista[0]!;
  let melhorD = Infinity;
  for (const p of lista) {
    const d = (p.x + 0.5 - cx) ** 2 + (p.y + 0.5 - cy) ** 2;
    if (d < melhorD) { melhorD = d; melhor = p; }
  }
  return { x: melhor.x + 0.5, y: melhor.y + 0.5 };
}

/** Rótulos numerados das áreas (Chave do Mestre / DM Key). */
function rotulosAreas(c: Cena): void {
  const { ctx, mapa, t, e } = c;
  if (!mapa.areas.length) return;
  // Ignora áreas agrupadoras (mãe cujas casas são compartilhadas com filhas) para evitar sobreposição.
  const agrupadoras = new Set<string>();
  const porCasa = new Map<string, Area[]>();
  for (const a of mapa.areas) {
    for (const p of a.casas) {
      const k = `${p.x},${p.y}`;
      const arr = porCasa.get(k) ?? [];
      arr.push(a);
      porCasa.set(k, arr);
    }
  }
  for (const lista of porCasa.values()) {
    for (const a of lista) {
      if (a.pai && lista.some((o) => o.id === a.pai)) agrupadoras.add(a.pai);
    }
  }

  const visiveis = mapa.areas.filter((a) => !agrupadoras.has(a.id));
  if (!visiveis.length) return;

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";

  const raio = Math.max(8, t * 0.3);
  const numPx = Math.max(10, Math.round(t * 0.34));
  const nomePx = Math.max(9, Math.round(t * 0.27));

  visiveis.forEach((area, idx) => {
    const pt = pontoRotuloArea(mapa, area);
    if (!pt) return;
    const x = pt.x * t;
    const y = pt.y * t;
    const numero = String(idx + 1);

    // Selo circular numerado
    ctx.beginPath();
    ctx.arc(x, y, raio, 0, Math.PI * 2);
    ctx.fillStyle = comAlfa(e.chao, 0.92);
    ctx.fill();
    ctx.strokeStyle = e.tinta;
    ctx.lineWidth = Math.max(1.2, t * 0.05);
    ctx.stroke();

    ctx.font = `bold ${numPx}px ${e.fonte}`;
    ctx.fillStyle = e.tinta;
    ctx.fillText(numero, x, y + t * 0.02);

    // Nome da área abaixo do selo (quando cabe minimamente)
    const nome = area.nome.trim();
    if (nome && area.casas.length >= 2) {
      const curto = nome.length > 22 ? `${nome.slice(0, 21)}…` : nome;
      const ny = y + raio + nomePx * 0.72;
      ctx.font = `600 ${nomePx}px ${e.fonte}`;
      ctx.strokeStyle = comAlfa(e.chao, 0.92);
      ctx.lineWidth = Math.max(2.5, t * 0.11);
      ctx.strokeText(curto, x, ny);
      ctx.fillStyle = e.tinta;
      ctx.fillText(curto, x, ny);
    }
  });

  ctx.restore();
}

/** Distância (casas) do ponto até a borda andável mais próxima na vertical: meia boca do navio no mastro. */
function alcanceTransversal(mapa: Mapa, pos: { x: number; y: number }): number {
  const x = Math.floor(pos.x);
  let cima = Math.floor(pos.y);
  while (andavel(mapa, x, cima - 1)) cima--;
  let baixo = Math.floor(pos.y);
  while (andavel(mapa, x, baixo + 1)) baixo++;
  return Math.max(1, Math.min(pos.y - cima, baixo + 1 - pos.y));
}

/** Desenha o mapa v2 a traço (tinta sobre papel). Determinístico: tudo deriva de `mapa.semente`. */
export function desenharMapa(ctx: CanvasRenderingContext2D, mapa: Mapa, opcoes: OpcoesTraco): void {
  const t = opcoes.tamanhoCasa;
  const e = opcoes.estilo ?? ESTILO_CADERNO;
  const sorte = new Sorte(mapa.semente);
  const fora = FORA[mapa.cenario] ?? "rocha";
  const mostrarSecretas = opcoes.mostrarSecretas ?? false;

  const chavesPorta = new Set(mapa.portas.map((p) => chaveBorda(p.borda)));
  const bordasParede = new Set<string>([...mapa.paredes.map(chaveBorda), ...chavesPorta]);
  const fixos = new Set<string>();
  for (const b of [...mapa.paredes, ...mapa.portas.map((p) => p.borda)]) for (const v of extremos(b)) fixos.add(`${v.x},${v.y}`);

  // a borda da grade não ganha traço nem tremido: o mapa termina reto
  const semTraco = new Set(bordasParede);
  for (let x = 0; x < mapa.largura; x++) { semTraco.add(`n${x},0`); semTraco.add(`n${x},${mapa.altura}`); }
  for (let y = 0; y < mapa.altura; y++) { semTraco.add(`o0,${y}`); semTraco.add(`o${mapa.largura},${y}`); }
  for (let x = 0; x <= mapa.largura; x++) { fixos.add(`${x},0`); fixos.add(`${x},${mapa.altura}`); }
  for (let y = 0; y <= mapa.altura; y++) { fixos.add(`0,${y}`); fixos.add(`${mapa.largura},${y}`); }
  const suave =
    fora === "mata" ? { amp: 0.3, iter: 4 }
    : fora === "rocha" ? { amp: 0.16, iter: 3 }
    : fora === "mar" ? { amp: 0, iter: 3, medias: 5 } // casco: curva lisa de madeira, sem tremido
    : { amp: 0.06, iter: 2 };
  const base = { ctx, mapa, t, e, sorte, fora, bordasParede, chao: [] as PtContorno[][], macico: encostaNoMacico(mapa) };
  const chao = lacosContorno(mapa).map((l) => suavizar(l, base, { ...suave, fixos, paredes: semTraco, canal: 11 }));
  const c: Cena = { ...base, chao };
  const dist = distanciaAoChao(mapa, 4);

  ctx.save();
  papel(c);
  if (fora === "rocha") hachura(c, dist);
  else if (fora === "campo") campo(c);
  else if (fora === "mar") mar(c);

  // chão
  caminhoLacos(ctx, chao);
  ctx.fillStyle = e.chao;
  ctx.fill("evenodd");
  ctx.save();
  caminhoLacos(ctx, chao);
  ctx.clip("evenodd");
  texturaPiso(c);
  caminhos(c);
  aguas(c);
  ctx.restore();
  if (opcoes.grade ?? true) grade(c);
  ctx.save();
  caminhoLacos(ctx, chao);
  ctx.clip("evenodd");
  abismos(c);
  ctx.restore();
  dificil(c);
  luzes(c);
  if (fora === "mata") mata(c, dist);
  else contorno(c);

  const objs = [...mapa.objetos].sort((a, b) => camadaDoObjeto(a.tipo) - camadaDoObjeto(b.tipo) || a.pos.y - b.pos.y || a.pos.x - b.pos.x);
  for (const o of objs) desenharObjeto(ctx, o, t, e, sorte, o.tipo === "mastro" ? { alcance: alcanceTransversal(mapa, o.pos) * t } : {});

  const secretas = mapa.portas.filter((p) => p.tipo === "secreta").map((p) => p.borda);
  const muros = [...mapa.paredes.filter((b) => !chavesPorta.has(chaveBorda(b))), ...secretas];
  paredes(c, muros);
  portas(c, mapa.portas, mostrarSecretas);
  if (opcoes.mostrarAreas) rotulosAreas(c);
  veu(c, opcoes.escurecerAreas ?? new Set());
  ctx.restore();
}
