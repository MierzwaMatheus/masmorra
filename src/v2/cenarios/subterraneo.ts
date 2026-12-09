import { inteiro, seededRandom } from "../../rng.js";
import type { Mapa, OpcoesMapa, Pos, Tamanho } from "../tipos.js";
import { Construtor, bordaEntre, casasDoRet, construir, espalhar, type Ret } from "./_construcao.js";

const LADOS: Record<Tamanho, [number, number]> = { pequeno: [38, 30], medio: [48, 38], grande: [60, 46] };

/** 11. Mina: galerias escavadas na rocha, câmaras de extração, trilhos de vagoneta, pilares e carroças. */
export function gerarMina(op: OpcoesMapa): Mapa {
  const rng = seededRandom(`mina:${op.semente}`);
  const tamanho = op.tamanho ?? "medio";
  const [largura, altura] = LADOS[tamanho];
  const c = new Construtor(largura, altura, "#", rng);

  const nCamaras = op.quantidade ? Math.min(12, Math.max(3, op.quantidade)) : tamanho === "pequeno" ? 4 : tamanho === "medio" ? 6 : 8;
  const salas: { r: Ret; cx: number; cy: number }[] = [];
  for (let t = 0; t < nCamaras * 30 && salas.length < nCamaras; t++) {
    const w = inteiro(rng, 6, 11);
    const h = inteiro(rng, 5, 9);
    const x = inteiro(rng, 3, largura - w - 4);
    const y = inteiro(rng, 3, altura - h - 4);
    const r: Ret = { x, y, w, h };
    if (salas.some(s => !(r.x + r.w + 3 <= s.r.x || s.r.x + s.r.w + 3 <= r.x || r.y + r.h + 3 <= s.r.y || s.r.y + s.r.h + 3 <= r.y))) continue;
    salas.push({ r, cx: x + Math.floor(w / 2), cy: y + Math.floor(h / 2) });
  }
  salas.sort((a, b) => a.cx - b.cx);

  // Escavar câmaras
  const areasSalas = salas.map((s, i) => {
    const casas: Pos[] = [];
    for (let y = s.r.y; y < s.r.y + s.r.h; y++) {
      for (let x = s.r.x; x < s.r.x + s.r.w; x++) {
        // Cantos arredondados para aspecto escavado
        const canto = (x === s.r.x || x === s.r.x + s.r.w - 1) && (y === s.r.y || y === s.r.y + s.r.h - 1);
        if (canto && rng() < 0.7) continue;
        c.pintar(x, y, ".");
        casas.push({ x, y });
      }
    }
    return { s, area: c.novaArea("gruta", `Câmara ${i + 1}`, casas, { prefixo: "camara" }) };
  });

  // Galerias com trilhos (`=`) ligando câmaras consecutivas
  const trilhoCasas: Pos[] = [];
  for (let i = 1; i < salas.length; i++) {
    let x = salas[i - 1]!.cx;
    let y = salas[i - 1]!.cy;
    const tx = salas[i]!.cx;
    const ty = salas[i]!.cy;
    while (x !== tx || y !== ty) {
      for (const p of [{ x, y }, { x, y: y + 1 }]) {
        if (!c.dentro(p.x, p.y)) continue;
        if (c.terreno(p.x, p.y) === "#") {
          c.pintar(p.x, p.y, p.y === y ? "=" : ".");
          if (!c.folha(p.x, p.y)) trilhoCasas.push(p);
        } else if (p.y === y) {
          c.pintar(p.x, p.y, "=");
        }
      }
      if (x !== tx) x += Math.sign(tx - x);
      else if (y !== ty) y += Math.sign(ty - y);
    }
  }
  if (trilhoCasas.length > 0) c.novaArea("corredor", "Galeria de Trilhos", trilhoCasas, { prefixo: "galeria" });

  for (const { s, area } of areasSalas) {
    espalhar(c, "pilar", inteiro(rng, 2, 3), 1, 1, { regiao: s.r, area: area.id, folga: 1, tam: { w: 0.75, h: 0.75 } });
    espalhar(c, "vagoneta", 1, 1, 1, { regiao: s.r, area: area.id, folga: 0, tam: { w: 0.9, h: 0.75 } });
    espalhar(c, "picareta", inteiro(rng, 1, 2), 1, 1, { regiao: s.r, area: area.id, folga: 0, tam: { w: 0.75, h: 0.75 } });
    espalhar(c, "cristal", inteiro(rng, 1, 3), 1, 1, { regiao: s.r, area: area.id, folga: 0, tam: { w: 0.85, h: 0.85 } });
    espalhar(c, "saco", inteiro(rng, 1, 2), 1, 1, { regiao: s.r, area: area.id, folga: 0, tam: { w: 0.7, h: 0.7 } });
    espalhar(c, "caixote", inteiro(rng, 1, 2), 1, 1, { regiao: s.r, area: area.id, folga: 0, tam: { w: 0.75, h: 0.75 } });
    espalhar(c, "entulho", inteiro(rng, 1, 3), 1, 1, { regiao: s.r, area: area.id, folga: 0, tam: { w: 0.85, h: 0.85 } });
    if (rng() < 0.35) espalhar(c, "forja", 1, 1, 1, { regiao: s.r, area: area.id, folga: 1, tam: { w: 0.9, h: 0.9 } });
    if (rng() < 0.35) espalhar(c, "bigorna", 1, 1, 1, { regiao: s.r, area: area.id, folga: 0, tam: { w: 0.8, h: 0.65 } });
    c.luz({ x: s.cx + 0.5, y: s.cy + 0.5 }, 3.5, rng() < 0.3 ? "magia" : "fogo");
  }
  return c.finalizar("mina", op.semente);
}

/** 12. Esgoto: canais de água/esgoto cruzados por passarelas de pedra, pontes e câmaras subterrâneas. */
export function gerarEsgoto(op: OpcoesMapa): Mapa {
  const rng = seededRandom(`esgoto:${op.semente}`);
  const tamanho = op.tamanho ?? "medio";
  const [largura, altura] = LADOS[tamanho];
  const c = new Construtor(largura, altura, "#", rng);

  const cy = Math.floor(altura / 2) + inteiro(rng, -2, 2);
  const cx = Math.floor(largura / 2) + inteiro(rng, -3, 3);

  // Canal principal horizontal (2 casas de água + 2 de passarela de cada lado)
  for (let x = 2; x < largura - 2; x++) {
    for (let dy = -3; dy <= 3; dy++) {
      const y = cy + dy;
      if (!c.dentro(x, y)) continue;
      c.pintar(x, y, Math.abs(dy) <= 1 ? "~" : ".");
    }
  }
  // Canal transversal vertical
  for (let y = 2; y < altura - 2; y++) {
    for (let dx = -3; dx <= 3; dx++) {
      const x = cx + dx;
      if (!c.dentro(x, y)) continue;
      if (Math.abs(dx) <= 1) c.pintar(x, y, "~");
      else if (c.terreno(x, y) === "#") c.pintar(x, y, ".");
    }
  }

  // Pontes atravessando os canais
  for (const bx of [cx - 8, cx + 8]) {
    if (bx > 4 && bx < largura - 5) {
      for (let dy = -1; dy <= 1; dy++) {
        c.pintar(bx, cy + dy, "=");
        c.pintar(bx + 1, cy + dy, "=");
      }
    }
  }
  for (const by of [cy - 7, cy + 7]) {
    if (by > 4 && by < altura - 5) {
      for (let dx = -1; dx <= 1; dx++) {
        c.pintar(cx + dx, by, "=");
        c.pintar(cx + dx, by + 1, "=");
      }
    }
  }

  // Câmaras laterais conectadas às passarelas
  const camaras: Ret[] = [
    { x: 4, y: 3, w: 8, h: Math.max(5, cy - 8) },
    { x: largura - 12, y: 3, w: 8, h: Math.max(5, cy - 8) },
    { x: 4, y: cy + 5, w: 8, h: Math.max(5, altura - cy - 8) },
    { x: largura - 12, y: cy + 5, w: 8, h: Math.max(5, altura - cy - 8) },
  ];
  camaras.forEach((r, idx) => {
    if (r.h < 5) return;
    c.pintarRet(r, ".");
    const a = c.novaArea("sala", `Cisterna ${idx + 1}`, casasDoRet(r), { prefixo: "cisterna" });
    // Passagem até o canal horizontal
    const px = r.x + Math.floor(r.w / 2);
    const pyIni = r.y < cy ? r.y + r.h : cy + 4;
    const pyFim = r.y < cy ? cy - 3 : r.y;
    for (let y = Math.min(pyIni, pyFim); y <= Math.max(pyIni, pyFim); y++) {
      c.pintar(px, y, ".");
      c.pintar(px + 1, y, ".");
    }
    espalhar(c, "barril", 3, 1, 1, { regiao: r, area: a.id, folga: 0, tam: { w: 0.7, h: 0.7 } });
    espalhar(c, "entulho", 2, 1, 1, { regiao: r, area: a.id, folga: 0, tam: { w: 0.8, h: 0.8 } });
  });

  // Área dos canais e passarelas
  const canais: Pos[] = [];
  for (let y = 0; y < altura; y++) for (let x = 0; x < largura; x++) if (!c.folha(x, y) && c.andavel(x, y)) canais.push({ x, y });
  const galeria = c.novaArea("corredor", "Canais do Esgoto", canais, { prefixo: "esgoto" });
  espalhar(c, "pilar", 6, 1, 1, { area: galeria.id, folga: 1, tam: { w: 0.75, h: 0.75 } });
  return c.finalizar("esgoto", op.semente);
}

/** 13. Forte / Castelo: muralha quadrada/retangular com 4 torres de canto, portão principal, pátio e torre de menagem. */
export function gerarForte(op: OpcoesMapa): Mapa {
  const rng = seededRandom(`forte:${op.semente}`);
  const tamanho = op.tamanho ?? "medio";
  const [largura, altura] = LADOS[tamanho];
  const c = new Construtor(largura, altura, ".", rng);

  const m = 4;
  const muro: Ret = { x: m, y: m, w: largura - 2 * m, h: altura - 2 * m };
  const tL = tamanho === "pequeno" ? 5 : 6;

  // 4 torres de canto
  const torres: { r: Ret; nome: string; entrada: ("n" | "s" | "l" | "o")[] }[] = [
    { r: { x: muro.x, y: muro.y, w: tL, h: tL }, nome: "Torre Noroeste", entrada: ["s", "l"] },
    { r: { x: muro.x + muro.w - tL, y: muro.y, w: tL, h: tL }, nome: "Torre Nordeste", entrada: ["s", "o"] },
    { r: { x: muro.x, y: muro.y + muro.h - tL, w: tL, h: tL }, nome: "Torre Sudoeste", entrada: ["n", "l"] },
    { r: { x: muro.x + muro.w - tL, y: muro.y + muro.h - tL, w: tL, h: tL }, nome: "Torre Sudeste", entrada: ["n", "o"] },
  ];

  // Torre de menagem / quartel no centro-norte do pátio
  const kw = Math.max(8, Math.floor(muro.w * 0.42));
  const kh = Math.max(7, Math.floor(muro.h * 0.36));
  const keep: Ret = { x: muro.x + Math.floor((muro.w - kw) / 2), y: muro.y + 3, w: kw, h: kh };

  // Portão sul e estrada
  const cx = muro.x + Math.floor(muro.w / 2);
  const yBase = muro.y + muro.h - 1;
  for (let y = keep.y + keep.h; y < altura; y++) for (let x = cx - 1; x <= cx + 1; x++) c.pintar(x, y, "=");

  // Pátio interno criado antes das portas para registrar as áreas ligadas
  const emTorre = (x: number, y: number) => torres.some(t => x >= t.r.x && x < t.r.x + t.r.w && y >= t.r.y && y < t.r.y + t.r.h);
  const emKeep = (x: number, y: number) => x >= keep.x && x < keep.x + keep.w && y >= keep.y && y < keep.y + keep.h;
  const patioCasas = casasDoRet(muro).filter(p => !emTorre(p.x, p.y) && !emKeep(p.x, p.y));
  const patio = c.novaArea("patio", "Pátio de Armas", patioCasas, { prefixo: "patio" });

  // Muralha externa (pulando os trechos que já serão paredes das torres)
  for (let x = muro.x; x < muro.x + muro.w; x++) {
    if (!emTorre(x, muro.y)) c.parede(bordaEntre({ x, y: muro.y }, { x, y: muro.y - 1 }));
    if (!emTorre(x, yBase)) {
      if (Math.abs(x - cx) <= 1) c.porta(bordaEntre({ x, y: yBase }, { x, y: yBase + 1 }), "portao");
      else c.parede(bordaEntre({ x, y: yBase }, { x, y: yBase + 1 }));
    }
  }
  for (let y = muro.y; y < muro.y + muro.h; y++) {
    if (!emTorre(muro.x, y)) c.parede(bordaEntre({ x: muro.x, y }, { x: muro.x - 1, y }));
    if (!emTorre(muro.x + muro.w - 1, y)) c.parede(bordaEntre({ x: muro.x + muro.w - 1, y }, { x: muro.x + muro.w, y }));
  }

  for (const t of torres) {
    construir(c, [t.r], { nome: t.nome, funcao: "guarda", comodos: 1, entrada: t.entrada, laco: 0 });
  }
  construir(c, [keep], { nome: "Torre de Menagem", funcao: "forte", comodos: tamanho === "pequeno" ? 2 : 4, entrada: ["s"], laco: 1 });

  espalhar(c, "poco", 1, 1, 1, { regiao: muro, area: patio.id, folga: 2, tam: { w: 1, h: 1 } });
  espalhar(c, "carroca", 2, 2, 1, { regiao: muro, area: patio.id, folga: 1, tam: { w: 1.8, h: 0.9 } });
  espalhar(c, "barril", 6, 1, 1, { regiao: muro, area: patio.id, folga: 0, tam: { w: 0.7, h: 0.7 } });
  espalhar(c, "fogueira", 1, 1, 1, { regiao: muro, area: patio.id, folga: 2, tam: { w: 0.9, h: 0.9 } });
  return c.finalizar("forte", op.semente);
}

/** 14. Arena / Coliseu: arena oval de combate com portões opostos, obstáculos/pilares na areia e celas de preparação. */
export function gerarArena(op: OpcoesMapa): Mapa {
  const rng = seededRandom(`arena:${op.semente}`);
  const tamanho = op.tamanho ?? "medio";
  const [largura, altura] = LADOS[tamanho];
  const c = new Construtor(largura, altura, "#", rng);

  const cx = Math.floor(largura / 2);
  const cy = Math.floor(altura / 2);
  const rx = Math.floor(largura * 0.36);
  const ry = Math.floor(altura * 0.36);

  const arenaCasas: Pos[] = [];
  const naArena = (x: number, y: number) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
  for (let y = 2; y < altura - 2; y++) {
    for (let x = 2; x < largura - 2; x++) {
      if (naArena(x, y)) {
        c.pintar(x, y, ".");
        arenaCasas.push({ x, y });
      }
    }
  }

  // Câmaras de preparação (oeste e leste)
  const celaW = 4;
  const celaH = 6;
  const celaO: Ret = { x: Math.max(1, cx - rx - celaW), y: cy - Math.floor(celaH / 2), w: celaW, h: celaH };
  const celaL: Ret = { x: Math.min(largura - celaW - 1, cx + rx), y: cy - Math.floor(celaH / 2), w: celaW, h: celaH };
  c.pintarRet(celaO, ".");
  c.pintarRet(celaL, ".");

  const arena = c.novaArea("patio", "Arena", arenaCasas, { prefixo: "arena" });
  const areaO = c.novaArea("sala", "Câmara Oeste", casasDoRet(celaO).filter(p => !c.folha(p.x, p.y)), { prefixo: "camara" });
  const areaL = c.novaArea("sala", "Câmara Leste", casasDoRet(celaL).filter(p => !c.folha(p.x, p.y)), { prefixo: "camara" });

  // Portões entre câmaras e arena
  for (let y = cy - 1; y <= cy; y++) {
    const xO = celaO.x + celaO.w - 1;
    if (c.folha(xO, y) === areaO.id && c.folha(xO + 1, y) === arena.id) {
      c.porta(bordaEntre({ x: xO, y }, { x: xO + 1, y }), "portao");
    }
    const xL = celaL.x;
    if (c.folha(xL - 1, y) === arena.id && c.folha(xL, y) === areaL.id) {
      c.porta(bordaEntre({ x: xL - 1, y }, { x: xL, y }), "portao");
    }
  }

  // Obstáculos táticos na arena (variados pela semente: pilares, covas, rochas ou água)
  const estilo = inteiro(rng, 0, 2);
  if (estilo === 0) {
    // 4 pilares simétricos + estátua ou fogueira no centro
    const dx = Math.max(3, Math.floor(rx * 0.45));
    const dy = Math.max(2, Math.floor(ry * 0.45));
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const px = cx + sx * dx, py = cy + sy * dy;
      if (c.livre({ x: px, y: py, w: 1, h: 1 }, arena.id)) {
        c.objeto("pilar", { x: px, y: py, w: 1, h: 1 }, { area: arena.id, tam: { w: 0.9, h: 0.9 } });
      }
    }
  } else if (estilo === 1) {
    // Poça rasa ou terreno difícil no centro + rochas
    for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 3; x <= cx + 3; x++) {
      if (((x - cx) / 3) ** 2 + ((y - cy) / 2) ** 2 <= 1 && c.folha(x, y) === arena.id) {
        c.pintar(x, y, "~");
      }
    }
    espalhar(c, "rocha", 6, 1, 1, { area: arena.id, folga: 2, tam: { w: 1, h: 0.9 } });
  } else {
    espalhar(c, "entulho", 6, 1, 1, { area: arena.id, folga: 2, tam: { w: 0.9, h: 0.9 } });
    espalhar(c, "pilar", 4, 1, 1, { area: arena.id, folga: 2, tam: { w: 0.85, h: 0.85 } });
  }

  espalhar(c, "ossos", 4, 1, 1, { area: arena.id, folga: 1, tam: { w: 0.85, h: 0.85 } });
  espalhar(c, "barril", 2, 1, 1, { regiao: celaO, area: areaO.id, folga: 0, tam: { w: 0.7, h: 0.7 } });
  espalhar(c, "barril", 2, 1, 1, { regiao: celaL, area: areaL.id, folga: 0, tam: { w: 0.7, h: 0.7 } });
  return c.finalizar("arena", op.semente);
}
