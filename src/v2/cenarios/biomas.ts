import { inteiro, pick, seededRandom } from "../../rng.js";
import type { Mapa, OpcoesMapa, Pos, Tamanho } from "../tipos.js";
import { Construtor, casasDoRet, construir, espalhar, type Ret } from "./_construcao.js";

const LADOS: Record<Tamanho, [number, number]> = { pequeno: [38, 28], medio: [48, 34], grande: [60, 42] };

/** 7. Pântano: ilhas de lama/terra firme cercadas de água rasa e funda, passarelas/troncos e árvores retorcidas. */
export function gerarPantano(op: OpcoesMapa): Mapa {
  const rng = seededRandom(`pantano:${op.semente}`);
  const tamanho = op.tamanho ?? "medio";
  const [largura, altura] = LADOS[tamanho];
  const c = new Construtor(largura, altura, "~", rng);

  // Poços de água funda longe do centro
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      const n = Math.sin(x * 0.23 + y * 0.17) + Math.cos(x * 0.13 - y * 0.29);
      if (n < -0.75) c.pintar(x, y, "W");
    }
  }

  // Ilhas de terra firme conectadas por trilhas de lama/passarelas
  const nIlhas = op.quantidade ? Math.min(10, Math.max(3, op.quantidade)) : tamanho === "pequeno" ? 4 : tamanho === "medio" ? 6 : 8;
  const centros: Pos[] = [];
  for (let i = 0; i < nIlhas; i++) {
    const cx = inteiro(rng, 5, largura - 6);
    const cy = inteiro(rng, 5, altura - 6);
    centros.push({ x: cx, y: cy });
    const rx = inteiro(rng, 3, 6);
    const ry = inteiro(rng, 3, 5);
    const casas: Pos[] = [];
    for (let y = Math.max(1, cy - ry); y <= Math.min(altura - 2, cy + ry); y++) {
      for (let x = Math.max(1, cx - rx); x <= Math.min(largura - 2, cx + rx); x++) {
        const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
        if (d <= 1) {
          c.pintar(x, y, d > 0.72 ? "D" : ".");
          casas.push({ x, y });
        }
      }
    }
    if (casas.length >= 6) {
      const ilha = c.novaArea("clareira", `Ilha ${i + 1}`, casas, { prefixo: "ilha" });
      espalhar(c, "arvore", inteiro(rng, 2, 4), 1, 1, { area: ilha.id, folga: 1, tam: { w: 1.1, h: 1.1 } });
      if (i === 0 && c.livre({ x: cx, y: cy, w: 1, h: 1 }, ilha.id)) {
        c.objeto(rng() < 0.5 ? "fogueira" : "altar", { x: cx, y: cy, w: 1, h: 1 }, { area: ilha.id, tam: { w: 0.9, h: 0.9 } });
        c.luz({ x: cx + 0.5, y: cy + 0.5 }, 4, "fogo");
      }
    }
  }

  // Passarelas conectando ilhas vizinhas
  const trilha: Pos[] = [];
  for (let i = 1; i < centros.length; i++) {
    let x = centros[i - 1]!.x;
    let y = centros[i - 1]!.y;
    const tx = centros[i]!.x;
    const ty = centros[i]!.y;
    while (x !== tx || y !== ty) {
      if (!c.folha(x, y)) {
        c.pintar(x, y, "=");
        trilha.push({ x, y });
      }
      if (x !== tx && (y === ty || rng() < 0.5)) x += Math.sign(tx - x);
      else if (y !== ty) y += Math.sign(ty - y);
    }
  }
  if (trilha.length > 0) c.novaArea("trilha", "Passarela", trilha, { prefixo: "passarela" });

  // Águas rasas navegáveis como área de brejo
  const brejo: Pos[] = [];
  for (let y = 0; y < altura; y++) for (let x = 0; x < largura; x++) if (!c.folha(x, y) && c.andavel(x, y)) brejo.push({ x, y });
  if (brejo.length > 0) {
    const areaBrejo = c.novaArea("patio", "Brejo", brejo, { prefixo: "brejo" });
    espalhar(c, "tronco", 5, 2, 1, { area: areaBrejo.id, folga: 1, tam: { w: 1.6, h: 0.5 } });
    espalhar(c, "arbusto", 10, 1, 1, { area: areaBrejo.id, folga: 0, tam: { w: 0.8, h: 0.8 } });
  }
  return c.finalizar("pantano", op.semente);
}

/** 8. Costa / Docas: 3 variantes pela semente — praia selvagem, píer de pesca (sem casa) ou porto com armazém. */
export function gerarCosta(op: OpcoesMapa): Mapa {
  const rng = seededRandom(`costa:${op.semente}`);
  const tamanho = op.tamanho ?? "medio";
  const [largura, altura] = LADOS[tamanho];
  const c = new Construtor(largura, altura, ".", rng);

  const t = (op.tema ?? "").toLowerCase();
  const variante =
    t.includes("porto") || t.includes("armazem") || t.includes("doca")
      ? "porto"
      : t.includes("pier") || t.includes("píer")
        ? "pier"
        : t.includes("praia") || t.includes("selvagem")
          ? "praia"
          : pick(rng, ["praia", "pier", "porto"] as const);

  const linhaBase = Math.floor(largura * (0.5 + rng() * 0.12));
  const fase = rng() * Math.PI * 2;
  const praiaCasas: Pos[] = [];

  for (let y = 0; y < altura; y++) {
    const xCosta = Math.round(linhaBase + Math.sin(y * 0.22 + fase) * 2.5);
    for (let x = 0; x < largura; x++) {
      if (x >= xCosta + 2) c.pintar(x, y, "W");
      else if (x >= xCosta) c.pintar(x, y, "~");
      else if (x >= xCosta - 2) c.pintar(x, y, "D");
      else c.pintar(x, y, ".");
    }
  }

  let pierRet: Ret | null = null;
  let pierId: string | null = null;
  const pierY = Math.floor(altura / 2) + inteiro(rng, -4, 4);
  if (variante === "pier" || variante === "porto") {
    const pierW = Math.min(largura - linhaBase - 2, inteiro(rng, 10, 16));
    const pierX = linhaBase - 4;
    pierRet = { x: pierX, y: pierY - 1, w: pierW, h: 3 };
    c.pintarRet(pierRet, "=");
    pierId = c.novaArea("rua", "Píer", casasDoRet(pierRet), { prefixo: "pier" }).id;
  }

  // Armazém só na variante "porto"
  let armRet: Ret | null = null;
  if (variante === "porto") {
    const armW = inteiro(rng, 7, 10);
    const armH = inteiro(rng, 6, 8);
    const armY = pierY > altura / 2 ? 3 : altura - armH - 3;
    armRet = { x: 3, y: armY, w: armW, h: armH };
  }
  const emArm = (x: number, y: number) =>
    armRet !== null && x >= armRet.x && x < armRet.x + armRet.w && y >= armRet.y && y < armRet.y + armRet.h;

  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      if (!c.folha(x, y) && !emArm(x, y) && c.andavel(x, y)) praiaCasas.push({ x, y });
    }
  }
  const praia = c.novaArea("patio", variante === "praia" ? "Praia" : "Praia e Cais", praiaCasas, { prefixo: "praia" });
  if (armRet) {
    construir(c, [armRet], { nome: "Armazém do Porto", funcao: "deposito", comodos: tamanho === "pequeno" ? 1 : 2, entrada: ["l", "s"], laco: 0 });
  }

  // Botes/balsas encalhados na areia ou junto ao píer
  espalhar(c, "balsa", inteiro(rng, 1, 2), 2, 1, { regiao: { x: Math.max(2, linhaBase - 6), y: 2, w: 6, h: altura - 4 }, area: praia.id, folga: 1, tam: { w: 1.8, h: 0.9 } });

  if (pierRet && pierId) {
    espalhar(c, "caixote", inteiro(rng, 3, 6), 1, 1, { regiao: pierRet, area: pierId, folga: 0, tam: { w: 0.75, h: 0.75 } });
    espalhar(c, "corda", 3, 1, 1, { regiao: pierRet, area: pierId, folga: 0, tam: { w: 0.65, h: 0.65 } });
  }
  if (variante === "praia") {
    espalhar(c, "fogueira", 1, 1, 1, { regiao: { x: 4, y: 4, w: Math.max(4, linhaBase - 8), h: altura - 8 }, area: praia.id, folga: 2, tam: { w: 0.9, h: 0.9 } });
    espalhar(c, "tronco", 3, 2, 1, { area: praia.id, folga: 1, tam: { w: 1.6, h: 0.55 } });
  } else {
    espalhar(c, "barril", inteiro(rng, 4, 7), 1, 1, { area: praia.id, folga: 1, tam: { w: 0.7, h: 0.7 } });
  }

  espalhar(c, "rocha", inteiro(rng, 6, 12), 1, 1, { area: praia.id, folga: 1, tam: { w: 1, h: 0.9 } });
  espalhar(c, "arvore", inteiro(rng, 5, 9), 1, 1, { regiao: { x: 1, y: 1, w: Math.max(4, linhaBase - 8), h: altura - 2 }, area: praia.id, folga: 1, tam: { w: 0.9, h: 0.9 } });
  return c.finalizar("costa", op.semente);
}

/** 9. Deserto: dunas de areia, formações rochosas, caravana/acampamento ou ruínas soterradas (sem lagoa). */
export function gerarDeserto(op: OpcoesMapa): Mapa {
  const rng = seededRandom(`deserto:${op.semente}`);
  const tamanho = op.tamanho ?? "medio";
  const [largura, altura] = LADOS[tamanho];
  const c = new Construtor(largura, altura, ".", rng);

  const variante = pick(rng, ["dunas", "caravana", "ruina_areia"] as const);
  const fase = rng() * Math.PI * 2;

  // Dunas sinuosas em terreno difícil
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      const onda = Math.sin((x + y * 0.55) * 0.24 + fase);
      if (onda > 0.42) c.pintar(x, y, "D");
    }
  }

  if (variante === "caravana") {
    // Trilha de caravana atravessando as dunas
    const yc = Math.floor(altura / 2) + inteiro(rng, -3, 3);
    for (let x = 0; x < largura; x++) {
      const y = Math.max(3, Math.min(altura - 4, yc + Math.round(Math.sin(x * 0.14 + fase) * 2.5)));
      c.pintar(x, y, "=");
      c.pintar(x, y + 1, "=");
    }
  }

  const dunasCasas: Pos[] = [];
  for (let y = 0; y < altura; y++) for (let x = 0; x < largura; x++) if (c.andavel(x, y)) dunasCasas.push({ x, y });
  const dunas = c.novaArea("patio", "Deserto", dunasCasas, { prefixo: "deserto" });

  if (variante === "caravana") {
    espalhar(c, "barraca", inteiro(rng, 3, 5), 2, 2, { area: dunas.id, folga: 1, tam: { w: 1.8, h: 1.55 } });
    espalhar(c, "carroca", inteiro(rng, 2, 3), 2, 1, { area: dunas.id, folga: 1, tam: { w: 1.8, h: 0.9 } });
    espalhar(c, "fogueira", 1, 1, 1, { area: dunas.id, folga: 2, tam: { w: 0.9, h: 0.9 } });
    espalhar(c, "saco", 5, 1, 1, { area: dunas.id, folga: 0, tam: { w: 0.75, h: 0.75 } });
  } else if (variante === "ruina_areia") {
    espalhar(c, "pilar", inteiro(rng, 6, 10), 1, 1, { area: dunas.id, folga: 2, tam: { w: 0.85, h: 0.85 } });
    espalhar(c, "estatua", 2, 1, 1, { area: dunas.id, folga: 2, tam: { w: 0.9, h: 0.9 } });
    espalhar(c, "altar", 1, 2, 1, { area: dunas.id, folga: 2, tam: { w: 1.7, h: 0.85 } });
    espalhar(c, "entulho", 8, 1, 1, { area: dunas.id, folga: 0, tam: { w: 0.9, h: 0.9 } });
  }

  espalhar(c, "rocha", inteiro(rng, 10, 18), 1, 1, { area: dunas.id, folga: 1, tam: { w: 1.15, h: 0.95 } });
  espalhar(c, "pedra", inteiro(rng, 8, 14), 1, 1, { area: dunas.id, folga: 0, tam: { w: 0.75, h: 0.7 } });
  espalhar(c, "ossos", inteiro(rng, 3, 6), 1, 1, { area: dunas.id, folga: 1, tam: { w: 0.85, h: 0.85 } });
  return c.finalizar("deserto", op.semente);
}

/** 9b. Oásis / Vila no Deserto: lagoa central cercada de palmeiras, casas de adobe, tendas e mercado. */
export function gerarOasis(op: OpcoesMapa): Mapa {
  const rng = seededRandom(`oasis:${op.semente}`);
  const tamanho = op.tamanho ?? "medio";
  const [largura, altura] = LADOS[tamanho];
  const c = new Construtor(largura, altura, ".", rng);

  const cx = Math.floor(largura / 2) + inteiro(rng, -3, 3);
  const cy = Math.floor(altura / 2) + inteiro(rng, -2, 2);
  const rx = inteiro(rng, 4, 5);
  const ry = inteiro(rng, 3, 4);

  // Dunas nas bordas externas
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      const dist = Math.hypot((x - cx) / (largura * 0.45), (y - cy) / (altura * 0.45));
      if (dist > 0.88 && Math.sin((x + y) * 0.3) > 0.1) c.pintar(x, y, "D");
    }
  }

  // Lagoa do oásis
  const oasisMargem: Pos[] = [];
  for (let y = 1; y < altura - 1; y++) {
    for (let x = 1; x < largura - 1; x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (d <= 0.45) c.pintar(x, y, "W");
      else if (d <= 1.0) {
        c.pintar(x, y, "~");
        oasisMargem.push({ x, y });
      }
    }
  }

  // Escolher posições para casas de adobe ao redor da lagoa
  const nCasas = op.quantidade ? Math.min(6, Math.max(1, op.quantidade)) : tamanho === "pequeno" ? 2 : tamanho === "medio" ? 3 : 5;
  const casasRets: Ret[] = [];
  for (let t = 0; t < nCasas * 40 && casasRets.length < nCasas; t++) {
    const w = inteiro(rng, 6, 8);
    const h = inteiro(rng, 5, 7);
    const x = inteiro(rng, 3, largura - w - 3);
    const y = inteiro(rng, 3, altura - h - 3);
    const r: Ret = { x, y, w, h };
    // Não sobrepor a lagoa (com folga de 2 casas) nem outras casas
    const pegaAgua = casasDoRet({ x: x - 1, y: y - 1, w: w + 2, h: h + 2 }).some(p => {
      const ter = c.terreno(p.x, p.y);
      return ter === "W" || ter === "~";
    });
    if (pegaAgua) continue;
    const bate = casasRets.some(o => !(r.x + r.w + 2 <= o.x || o.x + o.w + 2 <= r.x || r.y + r.h + 2 <= o.y || o.y + o.h + 2 <= r.y));
    if (bate) continue;
    casasRets.push(r);
  }

  const emCasa = (x: number, y: number) => casasRets.some(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);

  // Área externa criada antes de construir casas (para portas registrarem corretamente)
  const patioCasas: Pos[] = [];
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      if (!emCasa(x, y) && c.andavel(x, y)) patioCasas.push({ x, y });
    }
  }
  const vila = c.novaArea("patio", "Oásis e Vila", patioCasas, { prefixo: "oasis" });

  casasRets.forEach((r, idx) => {
    const entrada = r.y + r.h < cy ? (["s"] as const) : r.y > cy ? (["n"] as const) : r.x < cx ? (["l"] as const) : (["o"] as const);
    construir(c, [r], { nome: `Casa de Adobe ${idx + 1}`, funcao: idx === 0 ? "taverna" : "casa", comodos: tamanho === "pequeno" ? 1 : 2, entrada: [...entrada], laco: 0 });
  });

  // Palmeiras, tendas, fogueira e sacos ao redor da água
  espalhar(c, "arvore", inteiro(rng, 8, 14), 1, 1, { regiao: { x: Math.max(1, cx - rx - 4), y: Math.max(1, cy - ry - 4), w: (rx + 4) * 2, h: (ry + 4) * 2 }, area: vila.id, folga: 1, tam: { w: 0.9, h: 0.9 } });
  espalhar(c, "barraca", inteiro(rng, 2, 4), 2, 2, { area: vila.id, folga: 1, tam: { w: 1.75, h: 1.5 } });
  espalhar(c, "saco", 5, 1, 1, { area: vila.id, folga: 0, tam: { w: 0.75, h: 0.75 } });
  espalhar(c, "fogueira", 1, 1, 1, { area: vila.id, folga: 2, tam: { w: 0.9, h: 0.9 } });
  espalhar(c, "rocha", 5, 1, 1, { area: vila.id, folga: 1, tam: { w: 1, h: 0.9 } });
  void oasisMargem;
  return c.finalizar("oasis", op.semente);
}

/** 10. Desfiladeiro / Montanha: 3 variantes — garganta de rochas, riacho de montanha com vau ou abismo com ponte. */
export function gerarDesfiladeiro(op: OpcoesMapa): Mapa {
  const rng = seededRandom(`desfiladeiro:${op.semente}`);
  const tamanho = op.tamanho ?? "medio";
  const [largura, altura] = LADOS[tamanho];
  const c = new Construtor(largura, altura, "#", rng);

  const variante = pick(rng, ["garganta", "riacho", "abismo"] as const);
  const fase = rng() * Math.PI * 2;
  const passo: Pos[] = [];
  const meiaLarg = tamanho === "pequeno" ? 4 : tamanho === "medio" ? 5 : 7;

  // Garganta sinuosa de oeste a leste
  for (let x = 0; x < largura; x++) {
    const yc = Math.round(altura / 2 + Math.sin(x * 0.16 + fase) * (altura * 0.16));
    const wAtual = meiaLarg + Math.round(Math.cos(x * 0.25 + fase) * 1.5);
    for (let y = Math.max(2, yc - wAtual); y <= Math.min(altura - 3, yc + wAtual); y++) {
      const borda = Math.abs(y - yc) >= wAtual - 1;
      c.pintar(x, y, borda ? "D" : ".");
    }
  }

  // Variante riacho ou abismo (garganta pura não tem corte preto no meio!)
  const xCorte = Math.floor(largura / 2) + inteiro(rng, -5, 5);
  const yPonte = Math.round(altura / 2 + Math.sin(xCorte * 0.16 + fase) * (altura * 0.16));
  const ponteCasas: Pos[] = [];
  if (variante === "abismo" || variante === "riacho") {
    for (let y = 2; y < altura - 2; y++) {
      for (let dx = -2; dx <= 2; dx++) {
        const px = xCorte + dx;
        if (!c.dentro(px, y) || c.terreno(px, y) === "#") continue;
        if (Math.abs(y - yPonte) <= 1) {
          c.pintar(px, y, "=");
          ponteCasas.push({ x: px, y });
        } else {
          c.pintar(px, y, variante === "abismo" ? "C" : Math.abs(dx) <= 1 ? "W" : "~");
        }
      }
    }
  }

  if (ponteCasas.length > 0) c.novaArea("rua", "Ponte do Desfiladeiro", ponteCasas, { prefixo: "ponte" });
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      if (!c.folha(x, y) && c.andavel(x, y)) passo.push({ x, y });
    }
  }
  const garganta = c.novaArea("trilha", "Desfiladeiro", passo, { prefixo: "desfiladeiro" });

  espalhar(c, "rocha", inteiro(rng, 10, 18), 1, 1, { area: garganta.id, folga: 1, tam: { w: 1.05, h: 0.95 } });
  espalhar(c, "pedra", inteiro(rng, 8, 14), 1, 1, { area: garganta.id, folga: 0, tam: { w: 0.75, h: 0.7 } });
  espalhar(c, "entulho", 6, 1, 1, { area: garganta.id, folga: 0, tam: { w: 0.85, h: 0.85 } });
  if (variante === "garganta") {
    espalhar(c, "fogueira", 1, 1, 1, { area: garganta.id, folga: 2, tam: { w: 0.9, h: 0.9 } });
    espalhar(c, "carroca", 1, 2, 1, { area: garganta.id, folga: 1, tam: { w: 1.7, h: 0.9 } });
  }
  return c.finalizar("desfiladeiro", op.semente);
}
