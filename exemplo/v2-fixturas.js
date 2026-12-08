// Fixturas de Mapa v2 montadas à mão para o laboratório do desenho a traço (fora do build).
// Não usam os geradores: servem para ver o desenho de cada cenário isoladamente.
import { seededRandom } from "../dist/rng.js";

/** @typedef {import("../dist/v2/tipos.js").Mapa} Mapa */

function grade(w, h, letra) {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => letra));
}
const linhas = (g) => g.map((l) => l.join(""));

function retangulo(g, x0, y0, x1, y1, letra) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (g[y] && g[y][x] !== undefined) g[y][x] = letra;
}
function casasRet(x0, y0, x1, y1) {
  const c = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) c.push({ x, y });
  return c;
}

/** Paredes em toda borda entre áreas diferentes (ou área e maciço), menos onde há porta. A borda da grade não vira parede. */
function paredesPorArea(g, areas, portas) {
  const h = g.length, w = g[0].length;
  const id = new Map();
  for (const a of areas) for (const p of a.casas) {
    const k = p.y * w + p.x;
    if (!id.has(k) || a.pai) id.set(k, a.id);
  }
  const areaDe = (x, y) => (x < 0 || y < 0 || x >= w || y >= h || g[y][x] === "#" ? null : id.get(y * w + x) ?? null);
  const anda = (x, y) => !(x < 0 || y < 0 || x >= w || y >= h || g[y][x] === "#");
  const comPorta = new Set(portas.map((p) => `${p.borda.lado}${p.borda.x},${p.borda.y}`));
  const out = [];
  for (let y = 1; y < h; y++) for (let x = 0; x < w; x++) {
    if ((anda(x, y - 1) || anda(x, y)) && areaDe(x, y - 1) !== areaDe(x, y) && !comPorta.has(`n${x},${y}`)) out.push({ x, y, lado: "n" });
  }
  for (let y = 0; y < h; y++) for (let x = 1; x < w; x++) {
    if ((anda(x - 1, y) || anda(x, y)) && areaDe(x - 1, y) !== areaDe(x, y) && !comPorta.has(`o${x},${y}`)) out.push({ x, y, lado: "o" });
  }
  return out;
}

function fabrica(semente) {
  const rnd = seededRandom(`fixtura|${semente}`);
  let n = 0;
  const obj = (tipo, x, y, area, w = 1, h = 1, rotacao = 0, extra = {}) => ({
    id: `o${++n}`, tipo, pos: { x, y }, tamanho: { w, h }, rotacao, area, variacao: rnd(), ...extra,
  });
  return { rnd, obj };
}

/** Ruído de valor simples (grade grossa + interpolação suave), só para as fixturas. */
function ruidoValor(semente, passo) {
  const r = seededRandom(semente);
  const cache = new Map();
  const v = (i, j) => {
    const k = `${i},${j}`;
    if (!cache.has(k)) cache.set(k, r());
    return cache.get(k);
  };
  const s = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const gx = x / passo, gy = y / passo;
    const i = Math.floor(gx), j = Math.floor(gy);
    const fx = s(gx - i), fy = s(gy - j);
    const a = v(i, j) + (v(i + 1, j) - v(i, j)) * fx;
    const b = v(i, j + 1) + (v(i + 1, j + 1) - v(i, j + 1)) * fx;
    return a + (b - a) * fy;
  };
}

function maiorComponente(g) {
  const h = g.length, w = g[0].length;
  const vis = new Int32Array(w * h).fill(-1);
  let melhor = -1, tam = 0, comp = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (g[y][x] === "#" || vis[y * w + x] >= 0) continue;
    const pilha = [[x, y]];
    vis[y * w + x] = comp;
    let n = 0;
    while (pilha.length) {
      const [cx, cy] = pilha.pop();
      n++;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || g[ny][nx] === "#" || vis[ny * w + nx] >= 0) continue;
        vis[ny * w + nx] = comp;
        pilha.push([nx, ny]);
      }
    }
    if (n > tam) { tam = n; melhor = comp; }
    comp++;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (g[y][x] !== "#" && vis[y * w + x] !== melhor) g[y][x] = "#";
}

// ——— masmorra ———————————————————————————————————————————————————————————————

/** @returns {Mapa} */
export function fixturaMasmorra() {
  const W = 30, H = 23;
  const g = grade(W, H, "#");
  const { obj } = fabrica("masmorra");
  const areas = [
    { id: "s1", nome: "Entrada", tipo: "sala", casas: casasRet(2, 2, 8, 7) },
    { id: "s2", nome: "Capela", tipo: "sala", funcao: "templo", casas: casasRet(13, 1, 21, 8) },
    { id: "s5", nome: "Tesouro", tipo: "sala", casas: casasRet(22, 3, 25, 6) },
    { id: "s3", nome: "Cripta", tipo: "sala", casas: casasRet(2, 12, 9, 20) },
    { id: "s4", nome: "Armazém", tipo: "sala", casas: casasRet(15, 13, 26, 20) },
    { id: "c1", nome: "Corredor", tipo: "corredor", casas: casasRet(9, 4, 12, 4) },
    { id: "c2", nome: "Corredor", tipo: "corredor", casas: casasRet(5, 8, 5, 11) },
    { id: "c3", nome: "Corredor", tipo: "corredor", casas: casasRet(10, 16, 14, 16) },
    { id: "c4", nome: "Corredor", tipo: "corredor", casas: casasRet(17, 9, 18, 12) },
  ];
  for (const a of areas) for (const p of a.casas) g[p.y][p.x] = ".";
  // terrenos especiais
  retangulo(g, 8, 18, 9, 20, "C");
  g[17][9] = "C";
  retangulo(g, 23, 18, 26, 20, "~");
  g[19][25] = "W"; g[20][25] = "W"; g[20][26] = "W"; g[19][26] = "W";
  for (const [x, y] of [[16, 13], [17, 13], [15, 14], [16, 14], [15, 15]]) g[y][x] = "D";
  const portas = [
    { id: "p1", borda: { x: 9, y: 4, lado: "o" }, areas: ["s1", "c1"], tipo: "porta" },
    { id: "p2", borda: { x: 13, y: 4, lado: "o" }, areas: ["c1", "s2"], tipo: "arco" },
    { id: "p3", borda: { x: 5, y: 8, lado: "n" }, areas: ["s1", "c2"], tipo: "porta" },
    { id: "p4", borda: { x: 5, y: 12, lado: "n" }, areas: ["c2", "s3"], tipo: "portao" },
    { id: "p5", borda: { x: 10, y: 16, lado: "o" }, areas: ["s3", "c3"], tipo: "porta" },
    { id: "p6", borda: { x: 15, y: 16, lado: "o" }, areas: ["c3", "s4"], tipo: "porta" },
    { id: "p7", borda: { x: 17, y: 9, lado: "n" }, areas: ["s2", "c4"], tipo: "porta" },
    { id: "p8", borda: { x: 18, y: 13, lado: "n" }, areas: ["c4", "s4"], tipo: "porta" },
    { id: "p9", borda: { x: 22, y: 5, lado: "o" }, areas: ["s2", "s5"], tipo: "secreta" },
  ];
  // a borda n(17,13) e n(18,13): c4 tem 2 de largura, uma porta e uma parede
  const objetos = [
    obj("escada", 2.5, 3, "s1", 1, 2),
    obj("pilar", 3.5, 6.5, "s1"), obj("pilar", 7.5, 2.5, "s1"), obj("pilar", 7.5, 6.5, "s1"),
    obj("fogueira", 5.5, 4.5, "s1"),
    obj("caixote", 8.5, 5.5, "s1"),
    obj("altar", 17.5, 2, "s2", 2, 1),
    obj("estatua", 14, 2, "s2", 1.4, 1.4), obj("estatua", 21, 2, "s2", 1.4, 1.4),
    obj("pilar", 15.5, 5.5, "s2"), obj("pilar", 19.5, 5.5, "s2"),
    obj("vela", 16.3, 2.6, "s2"), obj("vela", 18.7, 2.6, "s2"),
    obj("tapete", 17.5, 5.5, "s2", 2, 4),
    obj("bau", 24.5, 4, "s5", 1, 1), obj("alcapao", 23.5, 5.5, "s5"), obj("orbe", 24.5, 5.5, "s5"),
    obj("sarcofago", 3.5, 14, "s3", 1, 2), obj("sarcofago", 6, 14, "s3", 1, 2),
    obj("sarcofago", 4.5, 18.5, "s3", 2, 1, 90),
    obj("ossos", 7.5, 13.5, "s3"), obj("ossos", 2.5, 20.5, "s3"),
    obj("barril", 25.5, 13.5, "s4"), obj("barril", 24.5, 13.5, "s4"), obj("barril", 25.5, 14.5, "s4"),
    obj("caixote", 20.5, 13.5, "s4"), obj("caixote", 21.5, 13.5, "s4"), obj("caixote", 20.5, 14.5, "s4", 1, 1, 15),
    obj("bau", 18, 19.5, "s4", 1, 1, -10), obj("estante", 21, 20.5, "s4", 3, 1),
    obj("entulho", 16, 14.5, "s4", 2, 2), obj("ossos", 19.5, 17, "s4"),
    obj("mesa", 19.5, 16.5, "s4", 2, 1),
  ];
  const luzes = [
    { pos: { x: 5.5, y: 4.5 }, raio: 3.5, cor: "fogo" },
    { pos: { x: 17.5, y: 2.5 }, raio: 3.5, cor: "magia" },
    { pos: { x: 22.5, y: 16 }, raio: 3, cor: "fogo" },
  ];
  return {
    versao: 2, cenario: "masmorra", semente: "fixtura-masmorra", largura: W, altura: H,
    terreno: linhas(g), paredes: paredesPorArea(g, areas, portas), portas, areas, objetos, luzes,
  };
}

// ——— caverna ————————————————————————————————————————————————————————————————

/** @returns {Mapa} */
export function fixturaCaverna() {
  const W = 40, H = 28;
  const g = grade(W, H, "#");
  const r1 = ruidoValor("caverna-a", 7);
  const r2 = ruidoValor("caverna-b", 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (x - W / 2) / (W / 2), dy = (y - H / 2) / (H / 2);
    const borda = Math.sqrt(dx * dx + dy * dy);
    const v = r1(x, y) * 0.7 + r2(x, y) * 0.3 - borda * 0.55;
    if (v > 0.12 && x > 1 && y > 1 && x < W - 2 && y < H - 2) g[y][x] = ".";
  }
  maiorComponente(g);
  const agua = ruidoValor("caverna-agua", 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (g[y][x] !== ".") continue;
    const a = agua(x, y);
    if (a > 0.78 && x > W * 0.55) g[y][x] = a > 0.86 ? "W" : "~";
    else if (r2(x + 50, y) > 0.86) g[y][x] = "D";
  }
  const { rnd, obj } = fabrica("caverna");
  const meio = W / 2;
  const casasA = [], casasB = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y][x] !== "#") (x < meio ? casasA : casasB).push({ x, y });
  const areas = [
    { id: "g1", nome: "Gruta oeste", tipo: "gruta", casas: casasA },
    { id: "g2", nome: "Gruta leste", tipo: "gruta", casas: casasB },
  ];
  const livres = [...casasA, ...casasB].filter((p) => g[p.y][p.x] === ".");
  const usados = new Set();
  const sorteia = () => {
    for (let i = 0; i < 50; i++) {
      const p = livres[Math.floor(rnd() * livres.length)];
      const k = `${p.x},${p.y}`;
      if (!usados.has(k)) { usados.add(k); return p; }
    }
    return livres[0];
  };
  const objetos = [];
  const area = (p) => (p.x < meio ? "g1" : "g2");
  const f = sorteia();
  objetos.push(obj("fogueira", f.x + 0.5, f.y + 0.5, area(f)));
  const luzes = [{ pos: { x: f.x + 0.5, y: f.y + 0.5 }, raio: 4, cor: "fogo" }];
  for (const [tipo, n, tam] of [["pedra", 6, 0.8], ["rocha", 3, 1.6], ["entulho", 3, 1.5], ["ossos", 2, 1], ["bau", 1, 1], ["cogumelos", 2, 0.8], ["pilar", 2, 1]]) {
    for (let i = 0; i < n; i++) {
      const p = sorteia();
      objetos.push(obj(tipo, p.x + 0.5, p.y + 0.5, area(p), tam, tam * (tipo === "rocha" ? 0.8 : 1), Math.floor(rnd() * 360)));
    }
  }
  return {
    versao: 2, cenario: "caverna", semente: "fixtura-caverna", largura: W, altura: H,
    terreno: linhas(g), paredes: [], portas: [], areas, objetos, luzes,
  };
}

// ——— floresta ———————————————————————————————————————————————————————————————

/** @returns {Mapa} */
export function fixturaFloresta() {
  const W = 40, H = 28;
  const g = grade(W, H, "#");
  const r = ruidoValor("floresta", 5);
  const lobos = [[15, 12, 10, 7], [27, 16, 8, 6]];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = 0;
    for (const [cx, cy, rx, ry] of lobos) v = Math.max(v, 1 - Math.hypot((x - cx) / rx, (y - cy) / ry));
    if (v + (r(x, y) - 0.5) * 0.5 > 0.12 && x > 2 && y > 2 && x < W - 3 && y < H - 3) g[y][x] = ".";
  }
  maiorComponente(g);
  // trilha da esquerda até a clareira e da clareira até embaixo
  const trilha = [];
  const cavar = (x0, y0, x1, y1, semente) => {
    const rr = seededRandom(semente);
    let x = x0, y = y0;
    while (x !== x1 || y !== y1) {
      if (g[y] && g[y][x] !== undefined) { if (g[y][x] === "#" || g[y][x] === ".") g[y][x] = "="; trilha.push({ x, y }); }
      const ex = Math.sign(x1 - x), ey = Math.sign(y1 - y);
      if (ex && (!ey || rr() < Math.abs(x1 - x) / (Math.abs(x1 - x) + Math.abs(y1 - y)))) x += ex;
      else y += ey;
      if (rr() < 0.25 && g[y] && g[y][x + 1] !== undefined) { const k = g[y][x + 1]; if (k === "#" || k === ".") { g[y][x + 1] = "="; trilha.push({ x: x + 1, y }); } }
    }
  };
  cavar(0, 9, 12, 13, "trilha-a");
  cavar(12, 13, 27, 17, "trilha-b");
  cavar(27, 17, 31, 27, "trilha-c");
  // laguinho e raízes
  for (const [x, y] of [[9, 7], [10, 7], [9, 8], [10, 8], [11, 8], [8, 8]]) if (g[y][x] === ".") g[y][x] = "~";
  if (g[8][10] === "~") g[8][10] = "W";
  for (const [x, y] of [[21, 9], [22, 9], [22, 10], [33, 14], [34, 15]]) if (g[y][x] === ".") g[y][x] = "D";
  const clareira = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y][x] !== "#" && g[y][x] !== "=") clareira.push({ x, y });
  const areas = [
    { id: "cl1", nome: "Clareira", tipo: "clareira", casas: clareira },
    { id: "tr1", nome: "Trilha", tipo: "trilha", casas: trilha.filter((p, i, a) => a.findIndex((q) => q.x === p.x && q.y === p.y) === i) },
  ];
  const { obj } = fabrica("floresta");
  const objetos = [
    obj("arvore", 17, 8, "cl1", 2.6, 2.6), obj("arvore", 19.5, 9.5, "cl1", 2, 2),
    obj("arvore", 22, 19, "cl1", 3, 3), obj("arvore", 24, 21, "cl1", 2.2, 2.2),
    obj("arvore", 9.5, 15, "cl1", 2.4, 2.4), obj("arvore", 30, 12.5, "cl1", 1.8, 1.8),
    obj("arbusto", 14, 17, "cl1", 1.4, 1.4), obj("arbusto", 25, 11, "cl1", 1.2, 1.2), obj("arbusto", 7, 11, "cl1", 1.3, 1.3),
    obj("tronco", 13, 6.5, "cl1", 2.4, 0.6, 12), obj("tronco", 28.5, 21.5, "cl1", 2, 0.5, -30),
    obj("toco", 20.5, 13.5, "cl1", 0.8, 0.8), obj("toco", 11.5, 10.5, "cl1", 0.7, 0.7),
    obj("rocha", 31, 16.5, "cl1", 2, 1.5, 20), obj("pedra", 16.5, 15.5, "cl1", 0.8, 0.8), obj("pedra", 26, 14.2, "cl1", 0.6, 0.6),
    obj("fogueira", 25.5, 16.5, "cl1"),
    obj("barraca", 27.5, 13.5, "cl1", 2, 2, 8), obj("tronco", 24, 17.6, "cl1", 1.6, 0.5, 0),
    obj("carroca", 4, 10.5, "tr1", 3, 1.6, 15),
    obj("bau", 28.9, 16.2, "cl1", 1, 1, 15),
  ];
  const luzes = [{ pos: { x: 25.5, y: 16.5 }, raio: 4.5, cor: "fogo" }];
  return {
    versao: 2, cenario: "floresta", semente: "fixtura-floresta", largura: W, altura: H,
    terreno: linhas(g), paredes: [], portas: [], areas, objetos, luzes,
  };
}

// ——— casa ———————————————————————————————————————————————————————————————————

/** @returns {Mapa} */
export function fixturaCasa() {
  const W = 32, H = 24;
  const g = grade(W, H, ".");
  const { obj } = fabrica("casa");
  const comodos = [
    { id: "c1", nome: "Salão", tipo: "comodo", funcao: "sala", pai: "casa", casas: casasRet(4, 3, 13, 9) },
    { id: "c2", nome: "Cozinha", tipo: "comodo", funcao: "cozinha", pai: "casa", casas: casasRet(14, 3, 19, 9) },
    { id: "c3", nome: "Quarto", tipo: "comodo", funcao: "quarto", pai: "casa", casas: casasRet(20, 3, 26, 9) },
    { id: "c4", nome: "Quarto dos filhos", tipo: "comodo", funcao: "quarto", pai: "casa", casas: casasRet(4, 10, 10, 16) },
    { id: "c5", nome: "Depósito", tipo: "comodo", funcao: "deposito", pai: "casa", casas: casasRet(11, 10, 17, 16) },
    { id: "c6", nome: "Escritório", tipo: "comodo", funcao: "escritorio", pai: "casa", casas: casasRet(18, 10, 26, 16) },
  ];
  const casaToda = { id: "casa", nome: "Casa", tipo: "construcao", casas: casasRet(4, 3, 26, 16) };
  const dentro = new Set(casaToda.casas.map((p) => `${p.x},${p.y}`));
  const fora = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!dentro.has(`${x},${y}`)) fora.push({ x, y });
  // caminho de terra da porta até a borda
  for (let y = 17; y < H; y++) { g[y][14] = "="; g[y][15] = "="; }
  for (let x = 15; x < W; x++) g[21][x] = "=";
  g[20][16] = "="; g[22][17] = "=";
  const quintal = { id: "q", nome: "Quintal", tipo: "patio", casas: fora };
  const areas = [casaToda, ...comodos, quintal];
  const portas = [
    { id: "p1", borda: { x: 14, y: 17, lado: "n" }, areas: ["c5", "q"], tipo: "porta" },
    { id: "p2", borda: { x: 9, y: 10, lado: "n" }, areas: ["c1", "c4"], tipo: "porta" },
    { id: "p3", borda: { x: 14, y: 6, lado: "o" }, areas: ["c1", "c2"], tipo: "porta" },
    { id: "p4", borda: { x: 20, y: 7, lado: "o" }, areas: ["c2", "c3"], tipo: "porta" },
    { id: "p5", borda: { x: 12, y: 10, lado: "n" }, areas: ["c1", "c5"], tipo: "arco" },
    { id: "p6", borda: { x: 18, y: 13, lado: "o" }, areas: ["c5", "c6"], tipo: "porta" },
    { id: "p7", borda: { x: 4, y: 5, lado: "o" }, areas: ["c1", "q"], tipo: "porta" },
    { id: "p8", borda: { x: 23, y: 10, lado: "n" }, areas: ["c3", "c6"], tipo: "porta" },
  ];
  const objetos = [
    // salão
    obj("lareira", 8.5, 3.4, "c1", 2, 0.8), obj("tapete", 8.5, 6, "c1", 3, 2),
    obj("mesa", 9, 8.5, "c1", 3, 1.2), obj("barril", 4.5, 3.5, "c1"), obj("barril", 13.5, 3.5, "c1"),
    obj("cadeira", 6.5, 5, "c1", 1, 1, 45), obj("cadeira", 10.5, 5, "c1", 1, 1, -45), obj("estante", 4.4, 8.2, "c1", 0.8, 2.6),
    // cozinha
    obj("lareira", 16.5, 3.4, "c2", 2, 0.8), obj("mesa", 17, 7, "c2", 2, 1), obj("barril", 19.5, 3.5, "c2"),
    obj("caixote", 19.5, 9.5, "c2"), obj("caixote", 14.5, 9.5, "c2", 1, 1, 10), obj("caixote", 14.5, 3.5, "c2"),
    // quarto
    obj("cama", 25.5, 4, "c3", 1.3, 2), obj("cama", 23.6, 4, "c3", 1.3, 2), obj("bau", 25.5, 6, "c3"),
    obj("estante", 21.6, 9.5, "c3", 2.4, 0.8), obj("tapete", 24, 7.8, "c3", 2.4, 1.6),
    // quarto dos filhos
    obj("cama", 5, 11.5, "c4", 1.2, 2), obj("cama", 7, 11.5, "c4", 1.2, 2), obj("cama", 5, 15.5, "c4", 1.2, 2, 0),
    obj("bau", 9.5, 15.5, "c4"), obj("mesa", 8.5, 13.5, "c4", 1, 1),
    // depósito
    obj("caixote", 11.5, 10.5, "c5"), obj("caixote", 12.5, 10.5, "c5"), obj("caixote", 11.5, 11.5, "c5", 1, 1, 12),
    obj("barril", 17.5, 10.5, "c5"), obj("barril", 16.5, 10.5, "c5"), obj("barril", 17.5, 11.5, "c5"),
    obj("alcapao", 15.5, 13.5, "c5"), obj("corda", 12.5, 15.5, "c5"), obj("entulho", 11.8, 13.5, "c5", 1.3, 1.3),
    // escritório
    obj("mesa", 22.5, 12.5, "c6", 2, 1), obj("estante", 26.6, 13.5, "c6", 0.8, 4), obj("estante", 19.5, 16.6, "c6", 3, 0.8),
    obj("tapete", 22.5, 14.8, "c6", 3, 2), obj("bau", 25.5, 16.4, "c6"),
    // quintal
    obj("poco", 7, 20, "q", 1.6, 1.6), obj("arvore", 2, 2, "q", 3, 3), obj("arvore", 29.5, 4.5, "q", 3.2, 3.2),
    obj("arvore", 28.5, 17.5, "q", 2.6, 2.6), obj("arbusto", 2.5, 13, "q", 1.4, 1.4), obj("arbusto", 21, 19.5, "q", 1.4, 1.4),
    obj("carroca", 24, 22.5, "q", 3, 1.6, 0), obj("barril", 11.5, 18, "q"), obj("toco", 3, 18, "q", 0.8, 0.8),
    obj("pedra", 19, 22.5, "q", 0.7, 0.7), obj("fonte", 2, 9, "q", 1.8, 1.8),
  ];
  const luzes = [
    { pos: { x: 8.5, y: 4 }, raio: 4.5, cor: "fogo" },
    { pos: { x: 16.5, y: 4 }, raio: 3.5, cor: "fogo" },
    { pos: { x: 22.5, y: 12.5 }, raio: 2, cor: "fogo" },
  ];
  return {
    versao: 2, cenario: "casa", semente: "fixtura-casa", largura: W, altura: H,
    terreno: linhas(g), paredes: paredesPorArea(g, areas, portas), portas, areas, objetos, luzes,
  };
}

// ——— navio (extra) ——————————————————————————————————————————————————————————

/** @returns {Mapa} */
export function fixturaNavio() {
  const W = 40, H = 15;
  const g = grade(W, H, "#");
  // casco: retângulo com proa em ponta à direita
  for (let y = 2; y <= 12; y++) for (let x = 2; x <= 37; x++) {
    const meia = 5.5 - Math.abs(y - 7);
    if (x <= 28 || x - 28 <= (meia + 0.5) * 1.7) g[y][x] = ".";
  }
  const casco = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y][x] === ".") casco.push({ x, y });
  const cabine = casasRet(2, 3, 7, 11).filter((p) => g[p.y][p.x] === ".");
  const naCabine = new Set(cabine.map((p) => `${p.x},${p.y}`));
  const areas = [
    { id: "cv", nome: "Convés", tipo: "conves", casas: casco.filter((p) => !naCabine.has(`${p.x},${p.y}`)) },
    { id: "cb", nome: "Cabine do capitão", tipo: "cabine", casas: cabine },
  ];
  const portas = [{ id: "p1", borda: { x: 8, y: 7, lado: "o" }, areas: ["cb", "cv"], tipo: "porta" }];
  const { obj } = fabrica("navio");
  const objetos = [
    obj("mastro", 14.5, 7.5, "cv"), obj("mastro", 25.5, 7.5, "cv"),
    obj("leme", 9.5, 7.5, "cv"), obj("escada", 19.5, 4.5, "cv", 1, 1.4), obj("alcapao", 20, 9.5, "cv"),
    ...[12, 18, 24, 30].flatMap((x) => [obj("canhao", x, 2.6, "cv", 0.8, 1.2), obj("canhao", x, 12.4, "cv", 0.8, 1.2, 180)]),
    obj("corda", 16.5, 10.5, "cv"), obj("corda", 33, 6, "cv"), obj("barril", 28, 4.5, "cv"), obj("barril", 29, 4.5, "cv"),
    obj("caixote", 28.5, 10.5, "cv"),
    obj("cama", 3, 4.5, "cb", 1.2, 2), obj("mesa", 5, 7.5, "cb", 1.6, 1.2), obj("bau", 3, 10.5, "cb"), obj("estante", 6.6, 10.6, "cb", 1.6, 0.7),
  ];
  const luzes = [{ pos: { x: 5, y: 7.5 }, raio: 2.5, cor: "fogo" }];
  return {
    versao: 2, cenario: "navio", semente: "fixtura-navio", largura: W, altura: H,
    terreno: linhas(g), paredes: paredesPorArea(g, areas, portas), portas, areas, objetos, luzes,
  };
}

export const FIXTURAS = {
  masmorra: fixturaMasmorra,
  caverna: fixturaCaverna,
  floresta: fixturaFloresta,
  casa: fixturaCasa,
  navio: fixturaNavio,
};
