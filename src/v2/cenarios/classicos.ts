import { inteiro, pick, seededRandom } from "../../rng.js";
import { rotuloNivel, type AndarMapa, type Mapa, type OpcoesMapa, type Pos, type Tamanho } from "../tipos.js";
import { Construtor, bordaEntre, casasDoRet, construir, espalhar, noMiolo, type Ret } from "./_construcao.js";

const LADOS_EXT: Record<Tamanho, [number, number]> = { pequeno: [36, 26], medio: [46, 32], grande: [58, 40] };
const LADOS_INT: Record<Tamanho, [number, number]> = { pequeno: [32, 26], medio: [42, 32], grande: [52, 40] };

/** 1. Estrada / Ponte: estrada sinuosa ou bifurcada, com rio + ponte, emboscada de rochas/árvores ou carroça. */
export function gerarEstrada(op: OpcoesMapa): Mapa {
  const rng = seededRandom(`estrada:${op.semente}`);
  const tamanho = op.tamanho ?? "medio";
  const [largura, altura] = LADOS_EXT[tamanho];
  const c = new Construtor(largura, altura, ".", rng);

  const variante = pick(rng, ["ponte", "encruzilhada", "emboscada"] as const);
  const estradaSet = new Set<string>();
  const estrada: Pos[] = [];
  const addEstrada = (x: number, y: number) => {
    if (!c.dentro(x, y)) return;
    const ch = `${x},${y}`;
    if (estradaSet.has(ch)) return;
    estradaSet.add(ch);
    estrada.push({ x, y });
    c.pintar(x, y, "=");
  };

  // Estrada principal horizontal sinuosa
  const yBase = Math.floor(altura / 2) + inteiro(rng, -2, 2);
  const amp = inteiro(rng, 2, 4);
  const freq = (Math.PI * (1 + rng())) / largura;
  const fase = rng() * Math.PI * 2;
  for (let x = 0; x < largura; x++) {
    const yc = Math.max(4, Math.min(altura - 5, Math.round(yBase + Math.sin(x * freq + fase) * amp)));
    for (let dy = -1; dy <= 1; dy++) addEstrada(x, yc + dy);
  }

  if (variante === "encruzilhada") {
    const xCruz = Math.floor(largura / 2) + inteiro(rng, -5, 5);
    for (let y = 0; y < altura; y++) {
      const xc = Math.max(4, Math.min(largura - 5, xCruz + Math.round(Math.sin(y * 0.15) * 1.5)));
      for (let dx = -1; dx <= 1; dx++) addEstrada(xc + dx, y);
    }
  } else if (variante === "ponte") {
    const xRio = Math.floor(largura / 2) + inteiro(rng, -6, 6);
    for (let y = 0; y < altura; y++) {
      const xr = xRio + Math.round(Math.sin(y * 0.18 + fase) * 2);
      for (let dx = -2; dx <= 2; dx++) {
        const px = xr + dx;
        if (!c.dentro(px, y) || estradaSet.has(`${px},${y}`)) continue;
        c.pintar(px, y, Math.abs(dx) <= 1 ? "W" : "~");
      }
    }
  }

  const areaEstrada = c.novaArea("rua", "Estrada", estrada, { prefixo: "estrada" });
  const margens: Pos[] = [];
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      if (!estradaSet.has(`${x},${y}`) && c.andavel(x, y)) margens.push({ x, y });
    }
  }
  const margem = c.novaArea("clareira", "Margens", margens, { prefixo: "margem" });

  // Carroça na estrada ou acampamento rápido à beira
  const cx = Math.floor(largura / 2) + inteiro(rng, -4, 4);
  const pCarroca = estrada.find(p => p.x === cx);
  if (pCarroca && c.livre({ x: pCarroca.x, y: pCarroca.y, w: 2, h: 1 }, areaEstrada.id)) {
    c.objeto("carroca", { x: pCarroca.x, y: pCarroca.y, w: 2, h: 1 }, { area: areaEstrada.id, tam: { w: 1.8, h: 0.9 } });
  }

  espalhar(c, "arvore", inteiro(rng, 14, 24), 1, 1, { area: margem.id, folga: 1, tam: { w: 1.15, h: 1.15 } });
  espalhar(c, "arbusto", inteiro(rng, 8, 14), 1, 1, { area: margem.id, folga: 0, tam: { w: 0.85, h: 0.85 } });
  espalhar(c, "rocha", variante === "emboscada" ? 10 : 5, 1, 1, { area: margem.id, folga: 1, tam: { w: 1, h: 0.9 } });
  espalhar(c, "tronco", 3, 2, 1, { area: margem.id, folga: 1, tam: { w: 1.7, h: 0.6 } });
  return c.finalizar("estrada", op.semente);
}

/** 2. Acampamento: clareira com fogueira central, tendas em arco/círculo, carroças e trilhas. */
export function gerarAcampamento(op: OpcoesMapa): Mapa {
  const rng = seededRandom(`acampamento:${op.semente}`);
  const tamanho = op.tamanho ?? "medio";
  const [largura, altura] = LADOS_EXT[tamanho];
  const c = new Construtor(largura, altura, "#", rng);

  const cx = Math.floor(largura / 2) + inteiro(rng, -2, 2);
  const cy = Math.floor(altura / 2) + inteiro(rng, -2, 2);
  const rx = Math.floor(largura * (0.34 + rng() * 0.06));
  const ry = Math.floor(altura * (0.34 + rng() * 0.06));

  const clareiraCasas: Pos[] = [];
  for (let y = 2; y < altura - 2; y++) {
    for (let x = 2; x < largura - 2; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      const ruido = Math.sin(x * 0.45 + cy) * 0.08 + Math.cos(y * 0.45 + cx) * 0.08;
      if (dx * dx + dy * dy <= 1 + ruido) {
        c.pintar(x, y, ".");
        clareiraCasas.push({ x, y });
      }
    }
  }

  // Trilhas de entrada (1 a 2)
  const lados = pick(rng, [["o", "l"], ["s", "n"], ["s", "l"], ["o"]] as const);
  const trilhaCasas: Pos[] = [];
  for (const lado of lados) {
    if (lado === "o" || lado === "l") {
      const ini = lado === "o" ? 0 : cx;
      const fim = lado === "o" ? cx : largura - 1;
      for (let x = ini; x <= fim; x++) {
        for (let dy = -1; dy <= 0; dy++) {
          const y = cy + dy;
          if (c.dentro(x, y) && c.terreno(x, y) === "#") {
            c.pintar(x, y, "=");
            trilhaCasas.push({ x, y });
          }
        }
      }
    } else {
      const ini = lado === "n" ? 0 : cy;
      const fim = lado === "n" ? cy : altura - 1;
      for (let y = ini; y <= fim; y++) {
        for (let dx = -1; dx <= 0; dx++) {
          const x = cx + dx;
          if (c.dentro(x, y) && c.terreno(x, y) === "#") {
            c.pintar(x, y, "=");
            trilhaCasas.push({ x, y });
          }
        }
      }
    }
  }

  const clareira = c.novaArea("clareira", "Acampamento", clareiraCasas, { funcao: "acampamento", prefixo: "acampamento" });
  if (trilhaCasas.length > 0) c.novaArea("trilha", "Trilha", trilhaCasas, { prefixo: "trilha" });

  // Fogueira central + luz
  if (c.livre({ x: cx, y: cy, w: 1, h: 1 }, clareira.id)) {
    c.objeto("fogueira", { x: cx, y: cy, w: 1, h: 1 }, { area: clareira.id, tam: { w: 0.9, h: 0.9 }, cobertura: null });
    c.luz({ x: cx + 0.5, y: cy + 0.5 }, 5.5, "fogo");
  }

  // Tendas em anel ao redor da fogueira
  const nTendas = op.quantidade ? Math.min(12, Math.max(2, op.quantidade)) : tamanho === "pequeno" ? inteiro(rng, 3, 5) : tamanho === "medio" ? inteiro(rng, 5, 7) : inteiro(rng, 7, 10);
  const raioT = Math.min(rx, ry) * 0.58;
  const angBase = rng() * Math.PI * 2;
  for (let i = 0; i < nTendas; i++) {
    const ang = angBase + (i * Math.PI * 2) / nTendas + (rng() - 0.5) * 0.25;
    const tx = Math.round(cx + Math.cos(ang) * raioT) - 1;
    const ty = Math.round(cy + Math.sin(ang) * raioT) - 1;
    const r: Ret = { x: tx, y: ty, w: 2, h: 2 };
    if (c.livre(r, clareira.id)) {
      c.objeto("barraca", r, { area: clareira.id, rot: 90 * inteiro(rng, 0, 3), tam: { w: 1.85, h: 1.6 } });
    }
  }

  espalhar(c, "carroca", tamanho === "pequeno" ? 1 : 2, 2, 1, { area: clareira.id, folga: 1, tam: { w: 1.8, h: 0.95 } });
  espalhar(c, "tronco", 3, 2, 1, { area: clareira.id, folga: 1, tam: { w: 1.6, h: 0.55 } });
  espalhar(c, "barril", inteiro(rng, 4, 8), 1, 1, { area: clareira.id, folga: 0, tam: { w: 0.7, h: 0.7 } });
  espalhar(c, "caixote", inteiro(rng, 3, 6), 1, 1, { area: clareira.id, folga: 0, tam: { w: 0.8, h: 0.8 } });
  espalhar(c, "arvore", 8, 1, 1, { area: clareira.id, folga: 1, tam: { w: 1.1, h: 1.1 } });
  return c.finalizar("acampamento", op.semente);
}

/** 3. Ruínas: muralhas e salões antigos parcialmente desmoronados, brechas com entulho e mata invadindo. */
export function gerarRuinas(op: OpcoesMapa): Mapa {
  const rng = seededRandom(`ruinas:${op.semente}`);
  const tamanho = op.tamanho ?? "medio";
  const [largura, altura] = LADOS_EXT[tamanho];
  const c = new Construtor(largura, altura, ".", rng);

  const nBlocos = op.quantidade ? Math.min(8, Math.max(2, op.quantidade)) : tamanho === "pequeno" ? 3 : tamanho === "medio" ? 5 : 7;
  const rets: Ret[] = [];
  for (let t = 0; t < nBlocos * 25 && rets.length < nBlocos; t++) {
    const w = inteiro(rng, 6, 12);
    const h = inteiro(rng, 6, 10);
    const x = inteiro(rng, 3, largura - w - 4);
    const y = inteiro(rng, 3, altura - h - 4);
    const r: Ret = { x, y, w, h };
    if (rets.some(o => !(r.x + r.w + 2 <= o.x || o.x + o.w + 2 <= r.x || r.y + r.h + 2 <= o.y || o.y + o.h + 2 <= r.y))) continue;
    rets.push(r);
  }

  // Cada ruína ganha área própria com muros quebrados (lacunas = brechas de entulho)
  const salas: { id: string; r: Ret }[] = [];
  rets.forEach((r, idx) => {
    const area = c.novaArea("sala", `Ruína ${idx + 1}`, casasDoRet(r), { prefixo: "ruina" });
    salas.push({ id: area.id, r });
    // Paredes com brechas aleatórias (40% das bordas desmoronaram)
    const bordas: { de: Pos; para: Pos }[] = [];
    for (let x = r.x; x < r.x + r.w; x++) {
      bordas.push({ de: { x, y: r.y }, para: { x, y: r.y - 1 } });
      bordas.push({ de: { x, y: r.y + r.h - 1 }, para: { x, y: r.y + r.h } });
    }
    for (let y = r.y; y < r.y + r.h; y++) {
      bordas.push({ de: { x: r.x, y }, para: { x: r.x - 1, y } });
      bordas.push({ de: { x: r.x + r.w - 1, y }, para: { x: r.x + r.w, y } });
    }
    for (const e of bordas) {
      if (rng() < 0.62) {
        c.parede(bordaEntre(e.de, e.para));
      } else {
        c.pintar(e.de.x, e.de.y, "D");
      }
    }
  });

  // Pátio externo
  const foraCasas: Pos[] = [];
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      if (!c.folha(x, y)) foraCasas.push({ x, y });
    }
  }
  const patio = c.novaArea("patio", "Terreno das Ruínas", foraCasas, { prefixo: "patio" });

  for (const s of salas) {
    espalhar(c, "pilar", inteiro(rng, 2, 4), 1, 1, { regiao: s.r, area: s.id, folga: 1, tam: { w: 0.8, h: 0.8 } });
    espalhar(c, "entulho", inteiro(rng, 3, 6), 1, 1, { regiao: s.r, area: s.id, folga: 0, tam: { w: 0.9, h: 0.9 } });
    if (rng() < 0.5) espalhar(c, "altar", 1, 2, 1, { regiao: s.r, area: s.id, folga: 1, tam: { w: 1.7, h: 0.85 } });
    if (rng() < 0.5) espalhar(c, "estatua", 1, 1, 1, { regiao: s.r, area: s.id, folga: 1, tam: { w: 0.85, h: 0.85 } });
  }

  espalhar(c, "arvore", inteiro(rng, 10, 18), 1, 1, { area: patio.id, folga: 1, tam: { w: 1.1, h: 1.1 } });
  espalhar(c, "arbusto", inteiro(rng, 8, 14), 1, 1, { area: patio.id, folga: 0, tam: { w: 0.8, h: 0.8 } });
  espalhar(c, "rocha", inteiro(rng, 5, 10), 1, 1, { area: patio.id, folga: 1, tam: { w: 0.95, h: 0.85 } });
  return c.finalizar("ruinas", op.semente);
}

/** 4. Templo: nave central com fileiras de colunas, altar/santuário ao fundo, câmaras laterais e átrio. */
export function gerarTemplo(op: OpcoesMapa): Mapa {
  const rng = seededRandom(`templo:${op.semente}`);
  const tamanho = op.tamanho ?? "medio";
  const [largura, altura] = LADOS_INT[tamanho];
  const c = new Construtor(largura, altura, ".", rng);

  const m = 4;
  const naveW = Math.max(10, Math.floor((largura - 2 * m) * 0.52));
  const naveH = altura - 2 * m - 2;
  const naveX = Math.floor((largura - naveW) / 2);
  const naveY = m + 1;
  const naveRet: Ret = { x: naveX, y: naveY, w: naveW, h: naveH };

  const latW = Math.max(4, naveX - m);
  const camH = Math.max(5, Math.floor(naveH / 2) - 1);
  const esq1: Ret = { x: naveX - latW, y: naveY, w: latW, h: camH };
  const dir1: Ret = { x: naveX + naveW, y: naveY, w: latW, h: camH };
  const rets: { r: Ret; nome: string; funcao: string }[] = [
    { r: naveRet, nome: "Nave Principal", funcao: "templo" },
    { r: esq1, nome: "Sacristia Oeste", funcao: "templo" },
    { r: dir1, nome: "Câmara Leste", funcao: "biblioteca" },
  ];
  if (tamanho !== "pequeno") {
    rets.push(
      { r: { x: naveX - latW, y: naveY + camH + 1, w: latW, h: naveH - camH - 1 }, nome: "Claustro Oeste", funcao: "templo" },
      { r: { x: naveX + naveW, y: naveY + camH + 1, w: latW, h: naveH - camH - 1 }, nome: "Claustro Leste", funcao: "templo" },
    );
  }

  const areas = rets.map((item, i) => ({
    ...item,
    area: c.novaArea(i === 0 ? "sala" : "comodo", item.nome, casasDoRet(item.r), { funcao: item.funcao, prefixo: "templo" }),
  }));

  // Paredes externas e divisórias
  for (const { r } of areas) {
    for (let x = r.x; x < r.x + r.w; x++) {
      c.parede(bordaEntre({ x, y: r.y }, { x, y: r.y - 1 }));
      c.parede(bordaEntre({ x, y: r.y + r.h - 1 }, { x, y: r.y + r.h }));
    }
    for (let y = r.y; y < r.y + r.h; y++) {
      c.parede(bordaEntre({ x: r.x, y }, { x: r.x - 1, y }));
      c.parede(bordaEntre({ x: r.x + r.w - 1, y }, { x: r.x + r.w, y }));
    }
  }

  // Portão principal ao sul + caminho de entrada
  const cx = naveX + Math.floor(naveW / 2);
  c.porta(bordaEntre({ x: cx, y: naveY + naveH - 1 }, { x: cx, y: naveY + naveH }), "portao");
  for (let y = naveY + naveH; y < altura; y++) for (let x = cx - 1; x <= cx + 1; x++) c.pintar(x, y, "=");

  // Portas da nave para cada câmara lateral
  for (let i = 1; i < areas.length; i++) {
    const r = areas[i]!.r;
    const py = r.y + Math.floor(r.h / 2);
    if (r.x < naveX) c.porta(bordaEntre({ x: r.x + r.w - 1, y: py }, { x: naveX, y: py }), "arco");
    else c.porta(bordaEntre({ x: naveX + naveW - 1, y: py }, { x: r.x, y: py }), "arco");
  }

  // Tapete central, altar ao norte, colunas e luzes na nave
  const nave = areas[0]!;
  c.objeto("altar", { x: cx - 1, y: naveY + 2, w: 2, h: 1 }, { area: nave.area.id, tam: { w: 1.9, h: 0.9 } });
  c.luz({ x: cx, y: naveY + 2.5 }, 4.5, "fogo");
  if (naveH >= 12) {
    c.objeto("tapete", { x: cx - 1, y: naveY + 5, w: 2, h: Math.min(6, naveH - 9) }, { area: nave.area.id, tam: { w: 1.8, h: Math.min(5.5, naveH - 9.5) }, cobertura: null });
  }
  for (let y = naveY + 3; y < naveY + naveH - 2; y += 3) {
    for (const px of [naveX + 2, naveX + naveW - 3]) {
      if (c.livre({ x: px, y, w: 1, h: 1 }, nave.area.id)) {
        c.objeto("pilar", { x: px, y, w: 1, h: 1 }, { area: nave.area.id, tam: { w: 0.85, h: 0.85 } });
      }
    }
  }
  if (c.livre({ x: cx, y: naveY + naveH - 4, w: 1, h: 1 }, nave.area.id)) {
    c.objeto("fonte", { x: cx, y: naveY + naveH - 4, w: 1, h: 1 }, { area: nave.area.id, tam: { w: 0.95, h: 0.95 } });
  }

  for (let i = 1; i < areas.length; i++) {
    const a = areas[i]!;
    espalhar(c, i === 2 ? "estante" : "estatua", 2, 1, 1, { regiao: a.r, area: a.area.id, folga: 1, tam: { w: 0.85, h: 0.85 } });
    espalhar(c, "bau", 1, 1, 1, { regiao: a.r, area: a.area.id, folga: 1, tam: { w: 0.8, h: 0.6 } });
  }
  return c.finalizar("templo", op.semente);
}

/** 5. Taverna & Estalagem multi-andar: T (salão, balcão, cozinha, despensa), 1+ (quartos compactos), -1 (adega). */
export function gerarTaverna(op: OpcoesMapa): Mapa {
  const rng = seededRandom(`taverna:${op.semente}`);
  const tamanho = op.tamanho ?? "medio";
  const nAndares = Math.max(1, Math.min(6, Math.round(op.andares ?? 2)));
  const [largura, altura] = tamanho === "pequeno" ? [32, 24] : tamanho === "medio" ? [40, 28] : [48, 34];

  const m = 4;
  const predio: Ret = { x: m, y: m, w: largura - 2 * m, h: altura - 2 * m - 2 };
  const cozinhaH = Math.max(5, Math.min(7, Math.floor(predio.h * 0.28)));
  const salaoRet: Ret = { x: predio.x, y: predio.y + cozinhaH, w: predio.w, h: predio.h - cozinhaH };
  const despW = Math.max(5, Math.floor(predio.w * 0.34));
  const cozinhaRet: Ret = { x: predio.x, y: predio.y, w: predio.w - despW, h: cozinhaH };
  const despRet: Ret = { x: predio.x + predio.w - despW, y: predio.y, w: despW, h: cozinhaH };

  // Escada fixa na mesma coordenada (x, y) em todos os andares (no corredor central dos quartos)
  const corrY = predio.y + Math.floor((predio.h - 2) / 2);
  const escX = predio.x + predio.w - 3;
  const escY = Math.max(salaoRet.y + 1, Math.min(salaoRet.y + salaoRet.h - 3, corrY));
  const escRet: Ret = { x: escX, y: escY, w: 2, h: 1 };

  const construirTerreo = (): Mapa => {
    const c = new Construtor(largura, altura, ".", seededRandom(`taverna:${op.semente}:0`));
    const pai = c.novaArea("construcao", "Taverna", [], { funcao: "taverna", prefixo: "taverna" });
    const salao = c.novaArea("comodo", "Salão da Taverna", casasDoRet(salaoRet), { funcao: "taverna", pai: pai.id, prefixo: "salao" });
    const cozinha = c.novaArea("comodo", "Cozinha", casasDoRet(cozinhaRet), { funcao: "cozinha", pai: pai.id, prefixo: "cozinha" });
    const despensa = c.novaArea("comodo", "Despensa", casasDoRet(despRet), { funcao: "deposito", pai: pai.id, prefixo: "despensa" });

    for (const r of [salaoRet, cozinhaRet, despRet]) {
      for (let x = r.x; x < r.x + r.w; x++) {
        c.parede(bordaEntre({ x, y: r.y }, { x, y: r.y - 1 }));
        c.parede(bordaEntre({ x, y: r.y + r.h - 1 }, { x, y: r.y + r.h }));
      }
      for (let y = r.y; y < r.y + r.h; y++) {
        c.parede(bordaEntre({ x: r.x, y }, { x: r.x - 1, y }));
        c.parede(bordaEntre({ x: r.x + r.w - 1, y }, { x: r.x + r.w, y }));
      }
    }

    const xEntrada = salaoRet.x + Math.floor(salaoRet.w / 2);
    c.porta(bordaEntre({ x: xEntrada, y: salaoRet.y + salaoRet.h - 1 }, { x: xEntrada, y: salaoRet.y + salaoRet.h }), "porta");
    for (let y = salaoRet.y + salaoRet.h; y < altura; y++) c.pintar(xEntrada, y, "=");

    c.porta(bordaEntre({ x: cozinhaRet.x + Math.floor(cozinhaRet.w / 2), y: cozinhaRet.y + cozinhaRet.h - 1 }, { x: cozinhaRet.x + Math.floor(cozinhaRet.w / 2), y: salaoRet.y }));
    c.porta(bordaEntre({ x: cozinhaRet.x + cozinhaRet.w - 1, y: cozinhaRet.y + Math.floor(cozinhaRet.h / 2) }, { x: despRet.x, y: cozinhaRet.y + Math.floor(cozinhaRet.h / 2) }));

    // Escada alinhada para os demais andares
    if (nAndares > 1 && c.livre(escRet, salao.id)) {
      c.objeto("escada", escRet, { area: salao.id, tam: { w: 1.8, h: 0.9 }, cobertura: null });
    }

    // Balcão e tonéis
    const bx = salaoRet.x + 2;
    const by = salaoRet.y + 2;
    const balcaoW = Math.min(8, Math.max(4, salaoRet.w - 9));
    for (let x = bx; x < bx + balcaoW; x += 2) {
      const w = Math.min(2, bx + balcaoW - x);
      if (c.livre({ x, y: by, w, h: 1 }, salao.id)) {
        c.objeto("balcao", { x, y: by, w, h: 1 }, { area: salao.id, tam: { w: w - 0.1, h: 0.75 } });
      }
    }
    for (let x = bx; x < bx + balcaoW; x += 2) {
      if (c.livre({ x, y: salaoRet.y, w: 1, h: 1 }, salao.id)) {
        c.objeto("tonel", { x, y: salaoRet.y, w: 1, h: 1 }, { area: salao.id, tam: { w: 0.85, h: 0.7 } });
      }
    }

    const ly = salaoRet.y + Math.floor(salaoRet.h / 2);
    if (c.livre({ x: salaoRet.x, y: ly, w: 1, h: 2 }, salao.id)) {
      c.objeto("lareira", { x: salaoRet.x, y: ly, w: 1, h: 2 }, { area: salao.id, rot: 90, tam: { w: 1.7, h: 0.85 } });
      c.luz({ x: salaoRet.x + 1.5, y: ly + 1 }, 5, "fogo");
    }

    for (let y = salaoRet.y + 4; y <= salaoRet.y + salaoRet.h - 3; y += 3) {
      for (let x = salaoRet.x + 2; x <= salaoRet.x + salaoRet.w - 5; x += 4) {
        if (!c.livre({ x, y, w: 2, h: 1 }, salao.id)) continue;
        c.objeto("mesa", { x, y, w: 2, h: 1 }, { area: salao.id, tam: { w: 1.7, h: 0.85 } });
        if (c.livre({ x, y: y - 1, w: 2, h: 1 }, salao.id)) {
          c.objeto("banco", { x, y: y - 1, w: 2, h: 1 }, { area: salao.id, tam: { w: 1.5, h: 0.45 } });
        }
      }
    }
    c.luz({ x: salaoRet.x + salaoRet.w / 2, y: salaoRet.y + salaoRet.h / 2 }, 5, "fogo");

    const cozMiolo: Ret = { x: cozinhaRet.x + 1, y: cozinhaRet.y + 1, w: Math.max(1, cozinhaRet.w - 3), h: Math.max(1, cozinhaRet.h - 3) };
    espalhar(c, "fogao", 1, 1, 1, { regiao: cozMiolo, area: cozinha.id, folga: 0, tam: { w: 0.9, h: 0.85 } });
    espalhar(c, "mesa", 1, 1, 1, { regiao: cozMiolo, area: cozinha.id, folga: 0, tam: { w: 0.9, h: 0.8 } });
    espalhar(c, "barril", 2, 1, 1, { regiao: cozMiolo, area: cozinha.id, folga: 0, tam: { w: 0.7, h: 0.7 } });
    espalhar(c, "tonel", 2, 1, 1, { regiao: despRet, area: despensa.id, folga: 0, tam: { w: 0.8, h: 0.7 } });
    espalhar(c, "saco", 3, 1, 1, { regiao: despRet, area: despensa.id, folga: 0, tam: { w: 0.75, h: 0.75 } });
    espalhar(c, "caixote", 2, 1, 1, { regiao: despRet, area: despensa.id, folga: 0, tam: { w: 0.75, h: 0.75 } });

    for (let x = 0; x < largura; x++) {
      c.pintar(x, altura - 2, "=");
      c.pintar(x, altura - 1, "=");
    }
    espalhar(c, "arvore", 6, 1, 1, { regiao: { x: 0, y: 0, w: largura, h: m - 1 }, folga: 0, tam: { w: 0.9, h: 0.9 } });
    return c.finalizar("taverna", `${op.semente}:0`);
  };

  const construirAndarQuartos = (nivel: number): Mapa => {
    const rNivel = seededRandom(`taverna:${op.semente}:${nivel}`);
    const c = new Construtor(largura, altura, "#", rNivel);
    c.pintarRet(predio, ".");

    const corrH = 2;
    const cy = Math.max(predio.y + 4, Math.min(predio.y + predio.h - 6, escY));
    const corrRet: Ret = { x: predio.x, y: cy, w: predio.w, h: corrH };
    const qAltSup = cy - predio.y;
    const qAltInf = predio.y + predio.h - (cy + corrH);

    const dividirQuartos = (y: number, h: number): Ret[] => {
      const out: Ret[] = [];
      let x = predio.x;
      const fim = predio.x + predio.w;
      while (x < fim) {
        const rest = fim - x;
        const w = rest <= 6 ? rest : rest <= 9 ? Math.floor(rest / 2) : inteiro(rNivel, 4, 5);
        out.push({ x, y, w, h });
        x += w;
      }
      return out;
    };
    const sup = qAltSup >= 4 ? dividirQuartos(predio.y, qAltSup) : [];
    const inf = qAltInf >= 4 ? dividirQuartos(cy + corrH, qAltInf) : [];

    const pai = c.novaArea("construcao", `${nivel}º Andar — Quartos`, [], { funcao: "taverna", prefixo: "andar" });
    const corredor = c.novaArea("corredor", "Corredor", casasDoRet(corrRet), { pai: pai.id, prefixo: "corredor" });
    let nQ = 0;
    const quartos = [...sup, ...inf].map((r) => ({
      r,
      sup: r.y < cy,
      area: c.novaArea("comodo", `Quarto ${nivel}0${++nQ}`, casasDoRet(r), { funcao: "quarto", pai: pai.id, prefixo: "quarto" }),
    }));

    for (const r of [corrRet, ...quartos.map(q => q.r)]) {
      for (let x = r.x; x < r.x + r.w; x++) {
        c.parede(bordaEntre({ x, y: r.y }, { x, y: r.y - 1 }));
        c.parede(bordaEntre({ x, y: r.y + r.h - 1 }, { x, y: r.y + r.h }));
      }
      for (let y = r.y; y < r.y + r.h; y++) {
        c.parede(bordaEntre({ x: r.x, y }, { x: r.x - 1, y }));
        c.parede(bordaEntre({ x: r.x + r.w - 1, y }, { x: r.x + r.w, y }));
      }
    }

    for (const q of quartos) {
      let px = q.r.x + Math.floor(q.r.w / 2);
      // Evita abrir a porta exatamente encostada na escada do corredor
      if (px >= escRet.x && px < escRet.x + escRet.w && q.r.x < escRet.x) px = q.r.x;
      if (q.sup) c.porta(bordaEntre({ x: px, y: q.r.y + q.r.h - 1 }, { x: px, y: cy }));
      else c.porta(bordaEntre({ x: px, y: q.r.y }, { x: px, y: cy + corrH - 1 }));
    }

    // Mesma escada no corredor, alinhada com o térreo
    c.objeto("escada", escRet, { area: corredor.id, tam: { w: 1.8, h: 0.9 }, cobertura: null });
    c.luz({ x: predio.x + predio.w / 2, y: cy + 1 }, 5, "fogo");

    for (const q of quartos) {
      const camaY = q.sup ? q.r.y : q.r.y + q.r.h - 2;
      const camaX = rNivel() < 0.5 ? q.r.x : q.r.x + q.r.w - 1;
      if (c.livre({ x: camaX, y: camaY, w: 1, h: 2 }, q.area.id)) {
        c.objeto("cama", { x: camaX, y: camaY, w: 1, h: 2 }, { area: q.area.id, tam: { w: 0.85, h: 1.75 } });
      }
      const outroX = camaX === q.r.x ? q.r.x + q.r.w - 1 : q.r.x;
      const outroY = q.sup ? q.r.y : q.r.y + q.r.h - 1;
      if (c.livre({ x: outroX, y: outroY, w: 1, h: 1 }, q.area.id)) {
        c.objeto(rNivel() < 0.6 ? "bau" : "cadeira", { x: outroX, y: outroY, w: 1, h: 1 }, { area: q.area.id, tam: { w: 0.75, h: 0.65 } });
      }
    }
    return c.finalizar("taverna", `${op.semente}:${nivel}`);
  };

  const construirAdega = (): Mapa => {
    const rAdega = seededRandom(`taverna:${op.semente}:-1`);
    const c = new Construtor(largura, altura, "#", rAdega);
    c.pintarRet(predio, ".");
    const adega = c.novaArea("sala", "Adega e Porão", casasDoRet(predio), { funcao: "deposito", prefixo: "adega" });
    if (c.livre(escRet, adega.id)) {
      c.objeto("escada", escRet, { area: adega.id, tam: { w: 1.8, h: 0.9 }, cobertura: null });
    }
    espalhar(c, "tonel", 10, 1, 1, { regiao: predio, area: adega.id, folga: 1, tam: { w: 0.85, h: 0.7 } });
    espalhar(c, "barril", 10, 1, 1, { regiao: predio, area: adega.id, folga: 0, tam: { w: 0.7, h: 0.7 } });
    espalhar(c, "caixote", 8, 1, 1, { regiao: predio, area: adega.id, folga: 0, tam: { w: 0.75, h: 0.75 } });
    espalhar(c, "saco", 8, 1, 1, { regiao: predio, area: adega.id, folga: 0, tam: { w: 0.7, h: 0.7 } });
    espalhar(c, "pilar", 4, 1, 1, { regiao: predio, area: adega.id, folga: 2, tam: { w: 0.8, h: 0.8 } });
    c.luz({ x: escRet.x + 1, y: escRet.y + 0.5 }, 4.5, "fogo");
    return c.finalizar("taverna", `${op.semente}:-1`);
  };

  // Montar lista de níveis conforme nAndares (mínimo 1)
  const niveis: number[] = [0];
  if (nAndares >= 2) niveis.push(1);
  if (nAndares >= 3) niveis.push(-1);
  for (let n = 2; niveis.length < nAndares; n++) niveis.push(n);
  niveis.sort((a, b) => b - a);

  const andares: AndarMapa[] = niveis.map((nivel) => ({
    nivel,
    rotulo: rotuloNivel(nivel),
    nome: nivel === 0 ? "Térreo — Salão" : nivel < 0 ? "Adega / Porão" : `${nivel}º Andar — Quartos`,
    mapa: nivel === 0 ? construirTerreo() : nivel < 0 ? construirAdega() : construirAndarQuartos(nivel),
  }));

  const terreo = andares.find(a => a.nivel === 0)!.mapa;
  void rng;
  void noMiolo;
  return nAndares > 1 ? { ...terreo, andares } : terreo;
}

/** 6. Torre (Camadas de Andares): T, 1, 2, 3… sobre o mesmo círculo com escada alinhada na mesma coordenada (x, y). */
export function gerarTorre(op: OpcoesMapa): Mapa {
  const rng = seededRandom(`torre:${op.semente}`);
  const tamanho = op.tamanho ?? "medio";
  const nAndares = Math.max(1, Math.min(8, Math.round(op.andares ?? 3)));
  const [largura, altura] = tamanho === "pequeno" ? [24, 24] : tamanho === "medio" ? [30, 30] : [36, 36];

  const cx = Math.floor(largura / 2);
  const cy = Math.floor(altura / 2);
  const raio = Math.min(cx, cy) - 4;
  const arcano = (op.tema ?? "").toLowerCase().includes("mago") || rng() < 0.6;

  // Coordenada fixa da escada espiral em todos os andares
  const escDX = pick(rng, [-2, 1] as const);
  const escDY = pick(rng, [-2, 1] as const);
  const ex = cx + escDX;
  const ey = cy + escDY;

  const dentroTorre = (x: number, y: number) => (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= raio * raio;

  const construirAndar = (nivel: number): Mapa => {
    const rNivel = seededRandom(`torre:${op.semente}:${nivel}`);
    const ehTerreo = nivel === 0;
    const ehTopo = nivel === nAndares - 1 && nAndares > 1;
    const c = new Construtor(largura, altura, ehTerreo ? "." : "#", rNivel);

    const torreCasas: Pos[] = [];
    for (let y = 0; y < altura; y++) {
      for (let x = 0; x < largura; x++) {
        if (dentroTorre(x, y)) {
          c.pintar(x, y, ".");
          torreCasas.push({ x, y });
        }
      }
    }

    const nomeAndar = ehTerreo
      ? "Térreo — Entrada"
      : ehTopo
        ? arcano
          ? `${nivel}º Andar — Câmara Arcana`
          : `${nivel}º Andar — Terraço`
        : nivel === 1
          ? "1º Andar — Aposentos"
          : `${nivel}º Andar — Biblioteca`;

    const andar = c.novaArea(ehTopo && !arcano ? "patio" : "sala", nomeAndar, torreCasas, {
      funcao: "torre",
      prefixo: `andar${nivel}`,
    });

    let patioId: string | null = null;
    if (ehTerreo) {
      const fora: Pos[] = [];
      for (let y = 0; y < altura; y++) for (let x = 0; x < largura; x++) if (!dentroTorre(x, y)) fora.push({ x, y });
      patioId = c.novaArea("patio", "Arredores da Torre", fora, { prefixo: "arredores" }).id;

      let portaColocada = false;
      for (const p of torreCasas) {
        for (const v of [{ x: p.x + 1, y: p.y }, { x: p.x - 1, y: p.y }, { x: p.x, y: p.y + 1 }, { x: p.x, y: p.y - 1 }]) {
          if (!dentroTorre(v.x, v.y)) {
            if (!portaColocada && v.y > p.y && p.x === cx) {
              c.porta(bordaEntre(p, v), "portao");
              portaColocada = true;
              for (let y = v.y; y < altura; y++) c.pintar(p.x, y, "=");
            } else {
              c.parede(bordaEntre(p, v));
            }
          }
        }
      }
    }

    // Escada alinhada na mesma coordenada (ex, ey) em todos os pavimentos
    if (nAndares > 1 && c.livre({ x: ex, y: ey, w: 2, h: 2 }, andar.id)) {
      c.objeto("escada", { x: ex, y: ey, w: 2, h: 2 }, { area: andar.id, tam: { w: 1.65, h: 1.65 }, cobertura: null });
    }

    const reg: Ret = { x: cx - raio, y: cy - raio, w: raio * 2, h: raio * 2 };
    if (ehTerreo) {
      espalhar(c, "armadura", 2, 1, 1, { regiao: reg, area: andar.id, folga: 1, tam: { w: 0.85, h: 0.85 } });
      espalhar(c, "barril", 4, 1, 1, { regiao: reg, area: andar.id, folga: 0, tam: { w: 0.7, h: 0.7 } });
      espalhar(c, "caixote", 3, 1, 1, { regiao: reg, area: andar.id, folga: 0, tam: { w: 0.75, h: 0.75 } });
      espalhar(c, "pilar", 4, 1, 1, { regiao: reg, area: andar.id, folga: 1, tam: { w: 0.8, h: 0.8 } });
      c.luz({ x: cx, y: cy }, 4.5, "fogo");
      if (patioId) {
        espalhar(c, "arvore", 8, 1, 1, { area: patioId, folga: 1, tam: { w: 0.95, h: 0.95 } });
        espalhar(c, "rocha", 4, 1, 1, { area: patioId, folga: 1, tam: { w: 0.9, h: 0.85 } });
      }
    } else if (ehTopo) {
      if (arcano) {
        if (c.livre({ x: cx - 1, y: cy - 1, w: 2, h: 2 }, andar.id)) {
          c.objeto("circulo_magico", { x: cx - 1, y: cy - 1, w: 2, h: 2 }, { area: andar.id, tam: { w: 1.9, h: 1.9 }, cobertura: null });
        }
        espalhar(c, "caldeirao", 1, 1, 1, { regiao: reg, area: andar.id, folga: 1, tam: { w: 0.85, h: 0.85 } });
        espalhar(c, "estante", 4, 1, 1, { regiao: reg, area: andar.id, folga: 1, tam: { w: 0.85, h: 0.7 } });
        espalhar(c, "vela", 4, 1, 1, { regiao: reg, area: andar.id, folga: 0, tam: { w: 0.55, h: 0.55 } });
        c.luz({ x: cx, y: cy }, 5, "magia");
      } else {
        espalhar(c, "fogueira", 1, 1, 1, { regiao: reg, area: andar.id, folga: 1, tam: { w: 0.9, h: 0.9 } });
        espalhar(c, "canhao", 3, 1, 1, { regiao: reg, area: andar.id, folga: 1, tam: { w: 0.75, h: 0.95 } });
        espalhar(c, "barril", 3, 1, 1, { regiao: reg, area: andar.id, folga: 0, tam: { w: 0.7, h: 0.7 } });
        c.luz({ x: cx, y: cy }, 5, "fogo");
      }
    } else if (nivel % 2 === 1) {
      espalhar(c, "cama", 2, 1, 2, { regiao: reg, area: andar.id, folga: 1, tam: { w: 0.85, h: 1.75 } });
      espalhar(c, "mesa", 1, 2, 1, { regiao: reg, area: andar.id, folga: 1, tam: { w: 1.6, h: 0.85 } });
      espalhar(c, "bau", 2, 1, 1, { regiao: reg, area: andar.id, folga: 0, tam: { w: 0.8, h: 0.6 } });
      espalhar(c, "estante", 2, 1, 1, { regiao: reg, area: andar.id, folga: 1, tam: { w: 0.85, h: 0.7 } });
      c.luz({ x: cx, y: cy }, 4.5, "fogo");
    } else {
      espalhar(c, "estante", 5, 1, 1, { regiao: reg, area: andar.id, folga: 1, tam: { w: 0.85, h: 0.7 } });
      espalhar(c, "altar", 1, 2, 1, { regiao: reg, area: andar.id, folga: 1, tam: { w: 1.6, h: 0.8 } });
      espalhar(c, "caldeirao", 1, 1, 1, { regiao: reg, area: andar.id, folga: 1, tam: { w: 0.85, h: 0.85 } });
      c.luz({ x: cx, y: cy }, 4.5, "magia");
    }

    return c.finalizar("torre", `${op.semente}:${nivel}`);
  };

  const andares: AndarMapa[] = [];
  for (let nivel = nAndares - 1; nivel >= 0; nivel--) {
    const mapa = construirAndar(nivel);
    andares.push({
      nivel,
      rotulo: rotuloNivel(nivel),
      nome: mapa.areas[0]?.nome ?? `${nivel}º Andar`,
      mapa,
    });
  }
  const terreo = andares.find(a => a.nivel === 0)!.mapa;
  return nAndares > 1 ? { ...terreo, andares } : terreo;
}
