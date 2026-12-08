import { inteiro, pick, seededRandom, shuffle } from "../../rng.js";
import type { Mapa, OpcoesMapa, Pos, Tamanho } from "../tipos.js";
import { Construtor, bordaEntre, casasDoRet, construir, dentroRet, espalhar, type Lado, type Ret } from "./_construcao.js";

const LADOS_MAPA: Record<Tamanho, [number, number]> = { pequeno: [62, 50], medio: [76, 60], grande: [90, 72] };
const CONSTRUCOES: Record<Tamanho, [number, number]> = { pequeno: [8, 11], medio: [11, 15], grande: [15, 20] };
export const CONSTRUCOES_MAX_VILA = 24;

type Rua = { ret: Ret; horizontal: boolean };

/** Vila: estradas de terra que se cruzam, praça com poço, casinhas viradas para a rua, cerca opcional. */
export function gerarVila(op: OpcoesMapa): Mapa {
  const rng = seededRandom(`vila:${op.semente}`);
  const tamanho = op.tamanho ?? "medio";
  const [largura, altura] = LADOS_MAPA[tamanho];
  const c = new Construtor(largura, altura, ".", rng);
  const cercada = rng() < 0.55;
  const borda = cercada ? 3 : 0;
  const dentroCerca: Ret = cercada ? { x: borda, y: borda, w: largura - 2 * borda, h: altura - 2 * borda } : { x: 0, y: 0, w: largura, h: altura };

  // estradas: principal horizontal, transversal vertical, e às vezes uma secundária
  const ry = Math.floor(altura / 2) + inteiro(rng, -4, 4);
  const rx = Math.floor(largura / 2) + inteiro(rng, -6, 6);
  const ruas: Rua[] = [{ ret: { x: 0, y: ry - 1, w: largura, h: 3 }, horizontal: true }];
  if (tamanho !== "pequeno" || rng() < 0.7) ruas.push({ ret: { x: rx - 1, y: 0, w: 3, h: altura }, horizontal: false });
  if (tamanho === "grande" || rng() < 0.35) {
    const emCima = rng() < 0.5;
    const y2 = emCima ? inteiro(rng, Math.floor(altura * 0.2), Math.floor(altura * 0.3)) : inteiro(rng, Math.floor(altura * 0.7), Math.floor(altura * 0.8));
    const paraDireita = rng() < 0.5;
    const x0 = ruas.length > 1 ? (paraDireita ? rx : 0) : Math.floor(largura * 0.2);
    const x1 = ruas.length > 1 ? (paraDireita ? largura : rx + 2) : Math.floor(largura * 0.8);
    ruas.push({ ret: { x: x0, y: y2, w: x1 - x0, h: 2 }, horizontal: true });
  }
  const lp = tamanho === "pequeno" ? 7 : 9;
  const cx = ruas.length > 1 ? rx : Math.floor(largura / 2);
  const praca: Ret = { x: cx - Math.floor(lp / 2), y: ry - Math.floor(lp / 2), w: lp, h: lp };
  c.pintarRet(praca, "=");
  c.novaArea("praca", "Praça", casasDoRet(praca), { prefixo: "praca" });
  ruas.forEach((r, i) => {
    c.pintarRet(r.ret, "=");
    const casas = casasDoRet(r.ret).filter(p => dentroRet(dentroCerca, p.x, p.y));
    c.novaArea("rua", `Rua ${i + 1}`, casas, { prefixo: "rua" });
  });

  // cerca: paredes no contorno, portões onde as ruas saem
  if (cercada) {
    const contorno: { de: Pos; para: Pos }[] = [];
    const r = dentroCerca;
    for (let x = r.x; x < r.x + r.w; x++) contorno.push({ de: { x, y: r.y }, para: { x, y: r.y - 1 } }, { de: { x, y: r.y + r.h - 1 }, para: { x, y: r.y + r.h } });
    for (let y = r.y; y < r.y + r.h; y++) contorno.push({ de: { x: r.x, y }, para: { x: r.x - 1, y } }, { de: { x: r.x + r.w - 1, y }, para: { x: r.x + r.w, y } });
    for (const e of contorno) {
      const b = bordaEntre(e.de, e.para);
      if (c.terreno(e.de.x, e.de.y) === "=" && c.terreno(e.para.x, e.para.y) === "=") c.porta(b, "portao");
      else c.parede(b);
    }
  }

  // construções: lotes encostados nas ruas, porta virada para a rua
  const [nMin, nMax] = CONSTRUCOES[tamanho];
  const alvo = Math.max(1, Math.min(CONSTRUCOES_MAX_VILA, op.quantidade ?? inteiro(rng, nMin, nMax)));
  const lotes: { ret: Ret; frente: Lado }[] = [];
  const bloqueado = (r: Ret, folga: number) => {
    for (let y = r.y - folga; y < r.y + r.h + folga; y++) for (let x = r.x - folga; x < r.x + r.w + folga; x++) {
      if (!c.dentro(x, y)) return true;
      if (c.terreno(x, y) !== ".") return true;
    }
    if (!dentroRet({ x: dentroCerca.x + 1, y: dentroCerca.y + 1, w: dentroCerca.w - 2, h: dentroCerca.h - 2 }, r.x, r.y)) return true;
    if (!dentroRet({ x: dentroCerca.x + 1, y: dentroCerca.y + 1, w: dentroCerca.w - 2, h: dentroCerca.h - 2 }, r.x + r.w - 1, r.y + r.h - 1)) return true;
    return lotes.some(l => r.x - 2 < l.ret.x + l.ret.w && l.ret.x - 2 < r.x + r.w && r.y - 2 < l.ret.y + l.ret.h && l.ret.y - 2 < r.y + r.h);
  };
  const pesos = ruas.flatMap((r, i) => Array.from({ length: Math.ceil((r.horizontal ? r.ret.w : r.ret.h) / 10) }, () => i));
  for (let t = 0; t < 600 && lotes.length < alvo; t++) {
    const rua = ruas[pick(rng, pesos)];
    if (!rua) continue;
    const pequena = rng() < 0.35;
    const w = pequena ? inteiro(rng, 5, 6) : inteiro(rng, 6, 10);
    const h = pequena ? inteiro(rng, 5, 6) : inteiro(rng, 5, 8);
    const recuo = inteiro(rng, 1, 3);
    const lado = rng() < 0.5 ? -1 : 1;
    let ret: Ret, frente: Lado;
    if (rua.horizontal) {
      const x = inteiro(rng, rua.ret.x, rua.ret.x + rua.ret.w - w);
      ret = lado < 0 ? { x, y: rua.ret.y - recuo - h, w, h } : { x, y: rua.ret.y + rua.ret.h + recuo, w, h };
      frente = lado < 0 ? "s" : "n";
    } else {
      const y = inteiro(rng, rua.ret.y, rua.ret.y + rua.ret.h - h);
      ret = lado < 0 ? { x: rua.ret.x - recuo - w, y, w, h } : { x: rua.ret.x + rua.ret.w + recuo, y, w, h };
      frente = lado < 0 ? "l" : "o";
    }
    if (bloqueado(ret, 1)) continue;
    lotes.push({ ret, frente });
  }

  // funções: a maior é a taverna, depois ferreiro, capela (vila grande), armazém; o resto são casas
  const porTamanho = lotes.map((l, i) => ({ l, i })).sort((a, b) => b.l.ret.w * b.l.ret.h - a.l.ret.w * a.l.ret.h || a.i - b.i);
  const especiais = ["taverna", "ferreiro", ...(lotes.length >= 10 ? ["templo"] : []), ...(lotes.length >= 6 ? ["armazem"] : [])];
  const funcaoDe = new Map<number, string>();
  porTamanho.forEach(({ i }, n) => funcaoDe.set(i, especiais[n] ?? "casa"));
  const NOME: Record<string, string> = { taverna: "Taverna", ferreiro: "Ferreiro", templo: "Capela", armazem: "Armazém" };
  let nCasa = 0;
  lotes.forEach((l, i) => {
    const funcao = funcaoDe.get(i) ?? "casa";
    const area = l.ret.w * l.ret.h;
    const comodos = funcao === "casa" ? (area < 36 ? 1 : inteiro(rng, 1, area >= 56 ? 3 : 2)) : area >= 48 ? 2 : 1;
    const nome = funcao === "casa" ? `Casa ${++nCasa}` : (NOME[funcao] ?? "Construção");
    const entrada = [l.frente, ...shuffle(rng, (["n", "s", "l", "o"] as Lado[]).filter(x => x !== l.frente))];
    construir(c, [l.ret], { nome, funcao, comodos, entrada, tema: op.tema, laco: 0 });
  });

  // praça: poço ou fonte no meio, bancos; arredores: árvores, arbustos, carroças, lenha
  const pc = { x: praca.x + Math.floor(praca.w / 2) - 1, y: praca.y + Math.floor(praca.h / 2) - 1 };
  const pracaId = c.folha(pc.x, pc.y);
  c.objeto(rng() < 0.6 ? "poco" : "fonte", { x: pc.x, y: pc.y, w: 2, h: 2 }, { tam: { w: 1.8, h: 1.8 }, area: pracaId });
  espalhar(c, "arvore", 2, 1, 1, { regiao: praca, folga: 0, area: pracaId, tam: { w: 1, h: 1 }, aceita: r => !dentroRet({ x: praca.x + 1, y: praca.y + 1, w: praca.w - 2, h: praca.h - 2 }, r.x, r.y) });
  const area = (Math.min(largura, altura) / 50) * (largura * altura) / 100;
  espalhar(c, "arvore", Math.round(area * 0.3), 2, 2, { regiao: dentroCerca, tam: { w: 1.9, h: 1.9 } });
  espalhar(c, "arbusto", Math.round(area * 0.35), 1, 1, { regiao: dentroCerca, tam: { w: 0.8, h: 0.8 } });
  espalhar(c, "carroca", inteiro(rng, 1, 3), 2, 3, { regiao: dentroCerca, tam: { w: 1.6, h: 2.8 }, aceita: r => perto(c, r, "=", 2) });
  espalhar(c, "lenha", inteiro(rng, 1, 4), 2, 1, { regiao: dentroCerca, tam: { w: 1.8, h: 0.7 } });
  if (cercada) {
    // mata em volta da cerca
    for (const faixa of [
      { x: 0, y: 0, w: largura, h: borda }, { x: 0, y: altura - borda, w: largura, h: borda },
      { x: 0, y: 0, w: borda, h: altura }, { x: largura - borda, y: 0, w: borda, h: altura },
    ]) {
      espalhar(c, "arvore", Math.round((faixa.w * faixa.h) / 14), 2, 2, { regiao: faixa, folga: 0, tam: { w: 1.9, h: 1.9 } });
      espalhar(c, "arbusto", Math.round((faixa.w * faixa.h) / 12), 1, 1, { regiao: faixa, folga: 0, tam: { w: 0.9, h: 0.9 } });
    }
  }
  return c.finalizar("vila", op.semente);
}

function perto(c: Construtor, r: Ret, t: string, d: number): boolean {
  for (let y = r.y - d; y < r.y + r.h + d; y++) for (let x = r.x - d; x < r.x + r.w + d; x++) if (c.terreno(x, y) === t) return true;
  return false;
}
