import { inteiro, seededRandom, shuffle, type Aleatorio } from "../../rng.js";
import type { Mapa, OpcoesMapa, Tamanho } from "../tipos.js";
import { Construtor, bordaEntre, casasDoRet, construir, espalhar, type Lado, type Ret } from "./_construcao.js";

const LADOS_MAPA: Record<Tamanho, [number, number]> = { pequeno: [72, 58], medio: [90, 72], grande: [110, 88] };
/** Faixa de "#" fora da muralha. */
const FORA = 2;
const RUA = 2;

type Faixa = { ini: number; len: number; rua: boolean };

/** Divide um comprimento em rua, quarteirão, rua, …, rua; a rua do meio fica mais larga (avenida). */
export function particionar(rng: Aleatorio, total: number, min: number, max: number): Faixa[] {
  let n = Math.max(1, Math.round((total - RUA) / ((min + max) / 2 + RUA)));
  while (n > 1 && (total - (n + 1) * RUA) / n < min) n--;
  const livres = total - (n + 1) * RUA;
  const blocos = Array.from({ length: n }, (_, i) => Math.floor(livres / n) + (i < livres % n ? 1 : 0));
  for (let i = 0; i + 1 < n; i++) {
    const d = inteiro(rng, -2, 2);
    const a = blocos[i] ?? 0, b = blocos[i + 1] ?? 0;
    if (a + d >= min && b - d >= min) {
      blocos[i] = a + d;
      blocos[i + 1] = b - d;
    }
  }
  const larguras = Array.from({ length: n + 1 }, () => RUA);
  const meio = Math.floor(n / 2) + (n % 2 === 0 ? 0 : rng() < 0.5 ? 0 : 1);
  if (n >= 2) {
    const viz = Math.min(meio, n - 1);
    if ((blocos[viz] ?? 0) - 1 >= min) {
      larguras[meio] = RUA + 1;
      blocos[viz] = (blocos[viz] ?? 0) - 1;
    }
  }
  const out: Faixa[] = [];
  let p = 0;
  for (let i = 0; i <= n; i++) {
    const l = larguras[i] ?? RUA;
    out.push({ ini: p, len: l, rua: true });
    p += l;
    const b = blocos[i];
    if (b !== undefined) {
      out.push({ ini: p, len: b, rua: false });
      p += b;
    }
  }
  return out;
}

/** Cidade murada: muralha com torres e portões, grade de ruas, praça central, quarteirões de construções geminadas. */
export function gerarCidade(op: OpcoesMapa): Mapa {
  const rng = seededRandom(`cidade:${op.semente}`);
  const tamanho = op.tamanho ?? "medio";
  const [largura, altura] = LADOS_MAPA[tamanho];
  const c = new Construtor(largura, altura, "#", rng);
  const dentro: Ret = { x: FORA, y: FORA, w: largura - 2 * FORA, h: altura - 2 * FORA };
  c.pintarRet(dentro, ".");

  const colunas = particionar(rng, dentro.w, 14, 24).map(f => ({ ...f, ini: f.ini + dentro.x }));
  const linhas = particionar(rng, dentro.h, 10, 15).map(f => ({ ...f, ini: f.ini + dentro.y }));
  const ruasH = linhas.filter(f => f.rua), ruasV = colunas.filter(f => f.rua);
  const blocosX = colunas.filter(f => !f.rua), blocosY = linhas.filter(f => !f.rua);

  // praça: o quarteirão mais perto do centro
  const cx = largura / 2, cy = altura / 2;
  let praca: Ret = { x: 0, y: 0, w: 0, h: 0 };
  let melhor = Infinity;
  for (const bx of blocosX) for (const by of blocosY) {
    const d = Math.hypot(bx.ini + bx.len / 2 - cx, by.ini + by.len / 2 - cy);
    if (d < melhor) {
      melhor = d;
      praca = { x: bx.ini, y: by.ini, w: bx.len, h: by.len };
    }
  }
  c.pintarRet(praca, "=");
  const pracaArea = c.novaArea("praca", "Praça", casasDoRet(praca), { prefixo: "praca" });

  // ruas: horizontais primeiro (atravessam tudo), depois as verticais com o que sobrou
  let nRua = 0;
  for (const f of [...ruasH.map(f => ({ f, h: true })), ...ruasV.map(f => ({ f, h: false }))]) {
    const r: Ret = f.h ? { x: dentro.x, y: f.f.ini, w: dentro.w, h: f.f.len } : { x: f.f.ini, y: dentro.y, w: f.f.len, h: dentro.h };
    c.pintarRet(r, "=");
    c.novaArea("rua", `Rua ${++nRua}`, casasDoRet(r), { prefixo: "rua" });
  }

  // muralha: paredes no contorno de dentro; portões nas avenidas (ruas largas) ou nas do meio
  const avH = ruasH.reduce((a, b) => (b.len > a.len ? b : a), ruasH[Math.floor(ruasH.length / 2)] ?? ruasH[0] ?? { ini: 0, len: 0, rua: true });
  const avV = ruasV.reduce((a, b) => (b.len > a.len ? b : a), ruasV[Math.floor(ruasV.length / 2)] ?? ruasV[0] ?? { ini: 0, len: 0, rua: true });
  const portoes: Ret[] = [
    { x: 0, y: avH.ini, w: FORA, h: avH.len },
    { x: largura - FORA, y: avH.ini, w: FORA, h: avH.len },
    { x: avV.ini, y: 0, w: avV.len, h: FORA },
    { x: avV.ini, y: altura - FORA, w: avV.len, h: FORA },
  ];
  const quantos = tamanho === "pequeno" ? inteiro(rng, 2, 3) : inteiro(rng, 3, 4);
  const abertos = shuffle(rng, portoes).slice(0, quantos);
  for (const p of abertos) c.pintarRet(p, "=");
  const r = dentro;
  const contorno: { de: { x: number; y: number }; para: { x: number; y: number } }[] = [];
  for (let x = r.x; x < r.x + r.w; x++) contorno.push({ de: { x, y: r.y }, para: { x, y: r.y - 1 } }, { de: { x, y: r.y + r.h - 1 }, para: { x, y: r.y + r.h } });
  for (let y = r.y; y < r.y + r.h; y++) contorno.push({ de: { x: r.x, y }, para: { x: r.x - 1, y } }, { de: { x: r.x + r.w - 1, y }, para: { x: r.x + r.w, y } });
  for (const e of contorno) {
    const b = bordaEntre(e.de, e.para);
    if (c.terreno(e.para.x, e.para.y) === "=") c.porta(b, "portao");
    else c.parede(b);
  }

  // torres nos cantos e a cada ~12 casas, longe dos portões
  const pertoDePortao = (x: number, y: number) => abertos.some(p => x >= p.x - 3 && x <= p.x + p.w + 2 && y >= p.y - 3 && y <= p.y + p.h + 2);
  const torre = (x: number, y: number) => {
    if (pertoDePortao(x, y)) return;
    c.objeto("torre", { x: x - 1, y: y - 1, w: 2, h: 2 }, { tam: { w: 2, h: 2 }, area: null });
  };
  const x0 = r.x, x1 = r.x + r.w, y0 = r.y, y1 = r.y + r.h;
  const passo = 12;
  for (let i = 0; i <= Math.round(r.w / passo); i++) {
    const x = Math.round(x0 + (i * r.w) / Math.round(r.w / passo));
    torre(x, y0);
    torre(x, y1);
  }
  for (let i = 1; i < Math.round(r.h / passo); i++) {
    const y = Math.round(y0 + (i * r.h) / Math.round(r.h / passo));
    torre(x0, y);
    torre(x1, y);
  }

  // lotes: cada quarteirão em duas fileiras (frente para a rua de cima e a de baixo), fatiadas em lotes geminados
  const lotes: { ret: Ret; frente: Lado }[] = [];
  for (const by of blocosY) for (const bx of blocosX) {
    if (bx.ini === praca.x && by.ini === praca.y) continue;
    const h1 = Math.floor(by.len / 2);
    const fileiras = [
      { y: by.ini, h: h1, frente: "n" as Lado },
      { y: by.ini + h1, h: by.len - h1, frente: "s" as Lado },
    ];
    for (const f of fileiras) {
      let x = bx.ini;
      while (x < bx.ini + bx.len) {
        const resto = bx.ini + bx.len - x;
        const w = resto <= 8 ? resto : inteiro(rng, 4, Math.min(8, resto - 4));
        lotes.push({ ret: { x, y: f.y, w, h: f.h }, frente: f.frente });
        x += w;
      }
    }
  }

  // pátios (quando a quantidade pede menos construções) e funções das construções
  const alvo = op.quantidade !== undefined ? Math.max(1, Math.min(lotes.length, op.quantidade)) : lotes.length;
  const patios = new Set(shuffle(rng, lotes.map((_, i) => i)).slice(0, lotes.length - alvo));
  const construidos = lotes.map((l, i) => ({ l, i })).filter(({ i }) => !patios.has(i));
  const porTamanho = [...construidos].sort((a, b) => b.l.ret.w * b.l.ret.h - a.l.ret.w * a.l.ret.h || a.i - b.i);
  const funcaoDe = new Map<number, string>();
  const templo = porTamanho[0];
  if (templo && construidos.length >= 6) funcaoDe.set(templo.i, "templo");
  const n = construidos.length;
  const especiais = [
    ...Array(Math.max(1, Math.round(n / 25))).fill("taverna"),
    ...Array(Math.max(1, Math.round(n / 30))).fill("ferreiro"),
    ...Array(Math.max(1, Math.round(n / 12))).fill("loja"),
    ...Array(Math.max(1, Math.round(n / 30))).fill("armazem"),
  ] as string[];
  const restantes = shuffle(rng, construidos.filter(({ i }) => !funcaoDe.has(i)));
  especiais.forEach((f, k) => {
    const e = restantes[k];
    if (e && n >= 3) funcaoDe.set(e.i, f);
  });
  const NOME: Record<string, string> = { taverna: "Taverna", ferreiro: "Ferreiro", templo: "Templo", loja: "Loja", armazem: "Armazém" };
  const conta = new Map<string, number>();
  const total = new Map<string, number>();
  for (const { i } of construidos) {
    const f = funcaoDe.get(i) ?? "casa";
    total.set(f, (total.get(f) ?? 0) + 1);
  }
  let nPatio = 0;
  lotes.forEach((l, i) => {
    if (patios.has(i)) {
      const p = c.novaArea("patio", `Pátio ${++nPatio}`, casasDoRet(l.ret), { prefixo: "patio" });
      espalhar(c, "arvore", 1, 2, 2, { regiao: l.ret, folga: 0, area: p.id, tam: { w: 1.9, h: 1.9 } });
      espalhar(c, "arbusto", inteiro(rng, 1, 3), 1, 1, { regiao: l.ret, folga: 0, area: p.id, tam: { w: 0.8, h: 0.8 } });
      if (rng() < 0.4) espalhar(c, "poco", 1, 2, 2, { regiao: l.ret, folga: 0, area: p.id, tam: { w: 1.6, h: 1.6 } });
      return;
    }
    const funcao = funcaoDe.get(i) ?? "casa";
    const k = (conta.get(funcao) ?? 0) + 1;
    conta.set(funcao, k);
    const base = funcao === "casa" ? "Casa" : (NOME[funcao] ?? "Construção");
    const nome = funcao === "casa" || (total.get(funcao) ?? 0) > 1 ? `${base} ${k}` : base;
    const area = l.ret.w * l.ret.h;
    const comodos = funcao === "casa" ? (area < 30 ? 1 : area < 48 ? inteiro(rng, 1, 2) : inteiro(rng, 2, 3)) : area >= 40 ? 2 : 1;
    const lados: Lado[] = [l.frente, "l", "o", l.frente === "n" ? "s" : "n"];
    construir(c, [l.ret], { nome, funcao, comodos, entrada: lados, tema: op.tema, laco: 0 });
  });

  // praça: fonte no meio, bancas de mercado, árvores
  const fc = { x: praca.x + Math.floor(praca.w / 2) - 1, y: praca.y + Math.floor(praca.h / 2) - 1 };
  c.objeto("fonte", { x: fc.x, y: fc.y, w: 3, h: 3 }, { tam: { w: 2.6, h: 2.6 }, area: pracaArea.id });
  c.luz({ x: fc.x + 1.5, y: fc.y + 1.5 }, 4, "dia");
  const miolo: Ret = { x: praca.x + 1, y: praca.y + 1, w: praca.w - 2, h: praca.h - 2 };
  espalhar(c, "barraca", inteiro(rng, 3, 6), 2, 2, { regiao: miolo, folga: 1, area: pracaArea.id, tam: { w: 1.8, h: 1.8 } });
  espalhar(c, "caixote", inteiro(rng, 2, 5), 1, 1, { regiao: miolo, folga: 0, area: pracaArea.id, tam: { w: 0.8, h: 0.8 } });
  espalhar(c, "arvore", inteiro(rng, 2, 4), 1, 1, { regiao: praca, folga: 0, area: pracaArea.id, tam: { w: 1, h: 1 } });
  // ruas: carroças e barris soltos
  for (const rua of c.areas.filter(a => a.tipo === "rua").slice(0, 6)) {
    if (rng() < 0.5) {
      const xs = rua.casas.map(p => p.x), ys = rua.casas.map(p => p.y);
      const reg = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs) + 1, h: Math.max(...ys) - Math.min(...ys) + 1 };
      espalhar(c, "barril", inteiro(rng, 1, 2), 1, 1, { regiao: reg, folga: 0, area: rua.id, tam: { w: 0.7, h: 0.7 } });
    }
  }
  return c.finalizar("cidade", op.semente);
}
