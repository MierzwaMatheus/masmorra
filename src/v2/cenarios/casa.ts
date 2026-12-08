import { inteiro, pick, seededRandom, shuffle } from "../../rng.js";
import { LIMITE_LADO_V2, type Mapa, type OpcoesMapa, type Tamanho } from "../tipos.js";
import { Construtor, construir, espalhar, type Lado, type Ret } from "./_construcao.js";

/** Lados da planta (sem quintal) por tamanho: [wMin, wMax, hMin, hMax]. */
const PLANTA: Record<Tamanho, [number, number, number, number]> = {
  pequeno: [12, 16, 9, 12],
  medio: [18, 24, 13, 17],
  grande: [26, 32, 18, 24],
};
const COMODOS: Record<Tamanho, number> = { pequeno: 4, medio: 6, grande: 9 };
export const COMODOS_MAX = 16;

/** Planta retangular, em L ou em T (retângulos vizinhos, sem sobreposição). */
export function plantaDaCasa(rng: () => number, x0: number, y0: number, w: number, h: number, forma: "ret" | "L" | "T"): Ret[] {
  if (forma === "ret") return [{ x: x0, y: y0, w, h }];
  const h1 = Math.max(4, Math.round(h * (0.5 + rng() * 0.1)));
  const h2 = h - h1;
  const w2 = forma === "T" ? Math.max(4, Math.round(w * (0.4 + rng() * 0.1))) : Math.max(4, Math.round(w * (0.45 + rng() * 0.15)));
  const xw = forma === "T" ? x0 + Math.floor((w - w2) / 2) : rng() < 0.5 ? x0 : x0 + w - w2;
  const asaEmCima = rng() < 0.5;
  const corpo: Ret = { x: x0, y: asaEmCima ? y0 + h2 : y0, w, h: h1 };
  const asa: Ret = { x: xw, y: asaEmCima ? y0 : y0 + h1, w: w2, h: h2 };
  return [corpo, asa];
}

/** Casa (ou taverna, com tema "taverna") com quintal em volta. */
export function gerarCasa(op: OpcoesMapa): Mapa {
  const rng = seededRandom(`casa:${op.semente}`);
  const tamanho = op.tamanho ?? "medio";
  const [wMin, wMax, hMin, hMax] = PLANTA[tamanho];
  const margem = inteiro(rng, 3, 4);
  const w = inteiro(rng, wMin, wMax), h = inteiro(rng, hMin, hMax);
  const largura = Math.min(LIMITE_LADO_V2, w + 2 * margem), altura = Math.min(LIMITE_LADO_V2, h + 2 * margem);
  const c = new Construtor(largura, altura, ".", rng);
  const forma = tamanho === "pequeno" ? pick(rng, ["ret", "ret", "L"] as const) : pick(rng, ["ret", "L", "L", "T"] as const);
  const planta = plantaDaCasa(rng, margem, margem, w, h, forma);
  const taverna = op.tema === "taverna";
  const comodos = Math.max(1, Math.min(COMODOS_MAX, op.quantidade ?? COMODOS[tamanho]));
  const frente: Lado = pick(rng, ["s", "s", "n", "l", "o"] as const);
  const entrada = [frente, ...shuffle(rng, (["n", "s", "l", "o"] as Lado[]).filter(l => l !== frente))];
  construir(c, planta, { nome: taverna ? "Taverna" : "Casa", funcao: taverna ? "taverna" : "casa", comodos, entrada, tema: op.tema, principal: taverna ? 0.45 : comodos >= 4 ? 0.3 : undefined, entradaNoPrincipal: true });

  // quintal: poço, árvores, arbustos, lenha, carroça (fora de qualquer área)
  if (rng() < 0.6) espalhar(c, "poco", 1, 2, 2, { tam: { w: 1.6, h: 1.6 } });
  espalhar(c, "arvore", inteiro(rng, 1, tamanho === "grande" ? 6 : 4), 2, 2, { tam: { w: 1.9, h: 1.9 } });
  espalhar(c, "arbusto", inteiro(rng, 2, 6), 1, 1, { tam: { w: 0.8, h: 0.8 } });
  if (rng() < 0.5) espalhar(c, "lenha", 1, 2, 1, { tam: { w: 1.8, h: 0.7 } });
  if (taverna || rng() < 0.35) espalhar(c, "carroca", 1, 2, 3, { tam: { w: 1.6, h: 2.8 } });
  return c.finalizar("casa", op.semente);
}
