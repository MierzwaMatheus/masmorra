import { inteiro, pick, seededRandom } from "../../rng.js";
import { Construtor, bordaEntre, casasDoRet, construir, espalhar, noMiolo } from "./_construcao.js";
const LADOS_MAPA = { pequeno: [40, 34], medio: [52, 42], grande: [64, 52] };
const MAUSOLEUS = { pequeno: [1, 2], medio: [2, 3], grande: [3, 5] };
const FAIXAS = { pequeno: 2, medio: 2, grande: 3 };
export const MAUSOLEUS_MAX = 7;
function escolherPlanta(rng, tema) {
    const t = (tema ?? "").toLowerCase();
    if (t.includes("cruz") || t.includes("praca") || t.includes("praça"))
        return "cruz";
    if (t.includes("vila") || t.includes("velho") || t.includes("abandon"))
        return "vila";
    if (t.includes("necropole") || t.includes("necrópole") || t.includes("mausoleu"))
        return "necropole";
    if (t.includes("alameda"))
        return "alameda";
    return pick(rng, ["alameda", "cruz", "vila", "necropole"]);
}
/**
 * Cemitério murado com 4 plantas estruturais distintas pela semente (alameda, cruz com praça central,
 * cemitério de vila assimétrico com lagoa/árvore, e necrópole de mausoléus), variando portão,
 * distribuição de mausoléus, quadras de túmulos, covas abertas e elementos de destaque.
 */
export function gerarCemiterio(op) {
    const rng = seededRandom(`cemiterio:${op.semente}`);
    const tamanho = op.tamanho ?? "medio";
    const [largura, altura] = LADOS_MAPA[tamanho];
    const planta = escolherPlanta(rng, op.tema);
    const c = new Construtor(largura, altura, ".", rng);
    const borda = 3;
    const muro = { x: borda, y: borda, w: largura - 2 * borda, h: altura - 2 * borda };
    const yBase = muro.y + muro.h - 1;
    const xDir = muro.x + muro.w - 1;
    // Deslocamento do eixo central para quebrar simetria rígida
    const deslocX = planta === "vila" ? inteiro(rng, -5, 5) : inteiro(rng, -2, 2);
    const cx = Math.max(muro.x + 9, Math.min(xDir - 9, Math.floor(largura / 2) + deslocX));
    const cy = Math.floor(altura / 2) + inteiro(rng, -1, 1);
    const [mMin, mMax] = MAUSOLEUS[tamanho];
    const alvoBase = planta === "necropole" ? Math.min(MAUSOLEUS_MAX, mMax + 1) : inteiro(rng, mMin, mMax);
    const alvo = Math.max(1, Math.min(MAUSOLEUS_MAX, op.quantidade ?? alvoBase));
    const topo = muro.y + 2;
    const wp = tamanho === "pequeno" ? 7 : 8;
    const hp = 6;
    // Posição dos mausoléus varia conforme a planta
    const rets = [];
    if (planta === "vila") {
        // Capela/mausoléu principal deslocado para um dos cantos superiores
        const noLeste = rng() < 0.5;
        const px = noLeste ? xDir - wp - 2 : muro.x + 2;
        rets.push({ r: { x: px, y: topo, w: wp, h: hp }, entrada: ["s"] });
        let cursor = noLeste ? px - 2 : px + wp + 2;
        for (let i = 1; rets.length < alvo && i < 12; i++) {
            const w = inteiro(rng, 4, 6), h = inteiro(rng, 4, 5);
            const rx = noLeste ? cursor - w : cursor;
            if (rx < muro.x + 2 || rx + w > xDir - 2)
                break;
            rets.push({ r: { x: rx, y: topo + inteiro(rng, 0, 1), w, h }, entrada: ["s"] });
            cursor = noLeste ? rx - 2 : rx + w + 2;
        }
    }
    else if (planta === "necropole") {
        // Mausoléu principal ao norte + mausoléus distribuídos nas laterais e cantos
        const principal = { x: cx - Math.floor(wp / 2), y: topo, w: wp, h: hp };
        rets.push({ r: principal, entrada: ["s"] });
        const candidatos = [
            { r: { x: muro.x + 2, y: topo + 1, w: 5, h: 5 }, entrada: ["s", "l"] },
            { r: { x: xDir - 7, y: topo + 1, w: 5, h: 5 }, entrada: ["s", "o"] },
            { r: { x: muro.x + 2, y: cy - 2, w: 5, h: 5 }, entrada: ["l"] },
            { r: { x: xDir - 7, y: cy - 2, w: 5, h: 5 }, entrada: ["o"] },
            { r: { x: muro.x + 2, y: yBase - 6, w: 5, h: 4 }, entrada: ["n", "l"] },
            { r: { x: xDir - 7, y: yBase - 6, w: 5, h: 4 }, entrada: ["n", "o"] },
        ];
        for (const cand of candidatos) {
            if (rets.length >= alvo)
                break;
            const bate = rets.some(e => !(cand.r.x + cand.r.w + 2 <= e.r.x || e.r.x + e.r.w + 2 <= cand.r.x || cand.r.y + cand.r.h + 2 <= e.r.y || e.r.y + e.r.h + 2 <= cand.r.y));
            if (!bate && cand.r.x >= muro.x + 2 && cand.r.x + cand.r.w <= xDir - 1 && cand.r.y + cand.r.h <= yBase - 1) {
                rets.push(cand);
            }
        }
    }
    else {
        // Alameda ou Cruz: principal no eixo superior, secundários alternando para os lados
        const principal = { x: cx - Math.floor(wp / 2), y: topo, w: wp, h: hp };
        rets.push({ r: principal, entrada: ["s"] });
        let esq = principal.x - 2, dir = principal.x + principal.w + 2;
        for (let i = 1; rets.length < alvo && i < 20; i++) {
            const w = inteiro(rng, 4, 6), h = inteiro(rng, 4, 5);
            const naEsquerda = i % 2 === 1;
            const r = naEsquerda ? { x: esq - w, y: topo, w, h } : { x: dir, y: topo, w, h };
            if (r.x < muro.x + 2 || r.x + r.w > xDir - 1) {
                if (esq - 4 < muro.x + 2 && dir + 4 > xDir - 1)
                    break;
                continue;
            }
            rets.push({ r, entrada: ["s"] });
            if (naEsquerda)
                esq = r.x - 2;
            else
                dir = r.x + r.w + 2;
        }
    }
    const principal = rets[0].r;
    const yIni = principal.y + principal.h;
    const eixoX = planta === "vila" ? Math.floor(principal.x + principal.w / 2) : cx;
    const dentroDeMausoleu = (x, y) => rets.some(({ r }) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
    // Caminhos
    const caminhoSet = new Set();
    const caminho = [];
    const addCaminho = (x, y) => {
        const ch = `${x},${y}`;
        if (caminhoSet.has(ch))
            return;
        if (x < muro.x || x > xDir || y < muro.y || y > yBase)
            return;
        if (dentroDeMausoleu(x, y))
            return;
        caminhoSet.add(ch);
        caminho.push({ x, y });
    };
    // Portão principal (sul sempre; em cruz/vila pode ter segundo portão lateral)
    for (let y = yIni; y <= yBase; y++)
        for (let x = cx - 1; x <= cx + 1; x++)
            addCaminho(x, y);
    for (let y = yBase + 1; y < altura; y++)
        for (let x = cx - 1; x <= cx + 1; x++)
            c.pintar(x, y, "=");
    // Alameda em frente aos mausoléus
    for (let y = yIni; y < yIni + 2; y++)
        for (let x = muro.x + 2; x < xDir - 1; x++)
            addCaminho(x, y);
    // Conexão vertical caso o mausoléu principal esteja deslocado (vila)
    if (eixoX !== cx) {
        for (let y = yIni; y < yIni + 2; y++)
            for (let x = Math.min(cx, eixoX); x <= Math.max(cx, eixoX); x++)
                addCaminho(x, y);
    }
    const zona = { x: muro.x + 2, y: yIni + 2, w: muro.w - 4, h: yBase - 1 - (yIni + 2) };
    const faixas = FAIXAS[tamanho];
    const altFaixa = Math.floor((zona.h - (faixas - 1) * 2) / faixas);
    const transversais = [];
    for (let f = 1; f < faixas; f++)
        transversais.push(zona.y + f * altFaixa + (f - 1) * 2);
    if (planta === "cruz") {
        // Praça central com fonte ou estátua + portão lateral extra
        const pr = 3;
        const py = transversais[0] ?? cy;
        for (let y = py - pr + 1; y <= py + pr; y++) {
            for (let x = cx - pr; x <= cx + pr; x++)
                addCaminho(x, y);
        }
        for (let y = py; y < py + 2; y++)
            for (let x = muro.x; x <= xDir; x++)
                addCaminho(x, y);
        // Saída do portão lateral (oeste ou leste)
        const portaoOeste = rng() < 0.5;
        if (portaoOeste) {
            for (let y = py; y < py + 2; y++)
                for (let x = 0; x < muro.x; x++)
                    c.pintar(x, y, "=");
        }
        else {
            for (let y = py; y < py + 2; y++)
                for (let x = xDir + 1; x < largura; x++)
                    c.pintar(x, y, "=");
        }
    }
    else {
        for (const y0 of transversais) {
            for (let y = y0; y < y0 + 2; y++)
                for (let x = zona.x; x < zona.x + zona.w; x++)
                    addCaminho(x, y);
        }
    }
    for (const p of caminho)
        c.pintar(p.x, p.y, "=");
    c.novaArea("rua", "Caminho", caminho, { prefixo: "caminho" });
    // Quadras de túmulos (pulando casas já ocupadas por mausoléus ou caminho)
    const emMausoleu = (x, y) => rets.some(({ r }) => x >= r.x - 1 && x <= r.x + r.w && y >= r.y - 1 && y <= r.y + r.h);
    const quadras = [];
    for (let f = 0; f < faixas; f++) {
        const y = zona.y + f * (altFaixa + 2);
        const h = f === faixas - 1 ? zona.y + zona.h - y : altFaixa;
        for (const lado of [0, 1]) {
            const r = lado === 0
                ? { x: zona.x, y, w: cx - 2 - zona.x, h }
                : { x: cx + 2, y, w: zona.x + zona.w - (cx + 2), h };
            if (r.w < 3 || r.h < 3)
                continue;
            const casas = casasDoRet(r).filter(p => !caminhoSet.has(`${p.x},${p.y}`) && !emMausoleu(p.x, p.y));
            if (casas.length < 6)
                continue;
            const a = c.novaArea("patio", `Quadra ${quadras.length + 1}`, casas, { prefixo: "quadra" });
            quadras.push({ id: a.id, r });
        }
    }
    // Muro com portão onde o caminho sai (em vila, algumas brechas/entulho decorativo)
    const contorno = [];
    for (let x = muro.x; x < muro.x + muro.w; x++) {
        contorno.push({ de: { x, y: muro.y }, para: { x, y: muro.y - 1 } }, { de: { x, y: yBase }, para: { x, y: yBase + 1 } });
    }
    for (let y = muro.y; y < muro.y + muro.h; y++) {
        contorno.push({ de: { x: muro.x, y }, para: { x: muro.x - 1, y } }, { de: { x: xDir, y }, para: { x: xDir + 1, y } });
    }
    for (const e of contorno) {
        const b = bordaEntre(e.de, e.para);
        if (c.terreno(e.de.x, e.de.y) === "=" && c.terreno(e.para.x, e.para.y) === "=")
            c.porta(b, "portao");
        else
            c.parede(b);
    }
    // Construir mausoléus
    rets.forEach(({ r, entrada }, i) => {
        const feito = construir(c, [r], { nome: `Mausoléu ${i + 1}`, funcao: "mausoleu", comodos: 1, entrada, laco: 0 });
        const camara = feito.comodos[0];
        if (i === 0 && camara) {
            const desce = noMiolo(c, camara, "escada", 1, 2, { margem: 1, tam: { w: 0.9, h: 1.8 } }) ??
                noMiolo(c, camara, "escada", 1, 2, { margem: 0, tam: { w: 0.9, h: 1.8 } });
            if (!desce)
                noMiolo(c, camara, "escada", 1, 1, { margem: 0, tam: { w: 0.9, h: 0.9 } });
        }
    });
    // Destaque da planta: fonte/estátua na praça (cruz) ou lagoa pequena (vila)
    if (planta === "cruz") {
        const py = transversais[0] ?? cy;
        const destaque = { x: cx - 1, y: py, w: 2, h: 2 };
        const areaCaminho = c.areas.find(a => a.nome === "Caminho");
        if (areaCaminho && c.livre(destaque, areaCaminho.id)) {
            c.objeto(rng() < 0.6 ? "fonte" : "estatua", destaque, { tam: { w: 1.7, h: 1.7 }, area: areaCaminho.id });
        }
    }
    else if (planta === "vila" && quadras.length >= 2) {
        // Pequeno lago/poça numa das quadras
        const qLago = quadras[quadras.length - 1];
        const lx = qLago.r.x + Math.floor(qLago.r.w / 2);
        const ly = qLago.r.y + Math.floor(qLago.r.h / 2);
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -2; dx <= 2; dx++) {
                if (dx * dx / 4 + dy * dy <= 1 && c.folha(lx + dx, ly + dy) === qLago.id) {
                    c.pintar(lx + dx, ly + dy, "~");
                }
            }
        }
    }
    // Ciprestes ladeando o caminho central e estátuas em algumas quadras
    for (const q of quadras) {
        const beira = q.r.x + q.r.w === cx - 2 ? q.r.x + q.r.w - 1 : q.r.x === cx + 2 ? q.r.x : null;
        if (beira !== null) {
            for (let y = q.r.y + 1; y < q.r.y + q.r.h - 1; y += 3) {
                if (c.livre({ x: beira, y, w: 1, h: 1 }, q.id)) {
                    c.objeto("arvore", { x: beira, y, w: 1, h: 1 }, { tam: { w: 0.95, h: 0.95 }, area: q.id });
                }
            }
        }
        if (q.r.w >= 7 && rng() < 0.65) {
            const p = { x: inteiro(rng, q.r.x + 2, q.r.x + q.r.w - 3), y: inteiro(rng, q.r.y + 1, q.r.y + q.r.h - 2) };
            if (c.livre({ ...p, w: 1, h: 1 }, q.id)) {
                c.objeto(rng() < 0.7 ? "estatua" : "poco", { ...p, w: 1, h: 1 }, { tam: { w: 0.85, h: 0.85 }, area: q.id });
            }
        }
    }
    // Túmulos em fileiras (passo e densidade variam pela planta)
    const covas = [];
    for (const q of quadras) {
        const fileiras = Math.max(1, Math.floor((q.r.h + 1) / 3));
        const y0 = q.r.y + Math.max(0, Math.floor((q.r.h - (fileiras * 3 - 1)) / 2));
        for (let f = 0; f < fileiras; f++) {
            const y = y0 + f * 3;
            if (y + 2 > q.r.y + q.r.h)
                break;
            const desloc = rng() < 0.5 ? 0 : 1;
            for (let x = q.r.x + desloc; x + 1 <= q.r.x + q.r.w; x += 2) {
                const vaga = { x, y, w: 1, h: 2 };
                if (!c.livre(vaga, q.id) || c.terreno(x, y) !== "." || c.terreno(x, y + 1) !== ".")
                    continue;
                const s = rng();
                if (s < (planta === "vila" ? 0.22 : 0.14))
                    continue;
                if (s < 0.22) {
                    covas.push(c.objeto("cova", vaga, { tam: { w: 0.85, h: 1.7 }, area: q.id, cobertura: null }).id);
                    c.pintar(x, y + 1, "D");
                }
                else if (s < 0.58) {
                    c.objeto("tumulo", vaga, { tam: { w: 0.85, h: 1.8 }, area: q.id, rot: rng() < 0.15 ? 180 : 0 });
                }
                else {
                    const lap = c.objeto("lapide", { x, y, w: 1, h: 1 }, { tam: { w: 0.75, h: 0.45 }, area: q.id });
                    lap.rotacao = Math.round((rng() - 0.5) * 24);
                }
            }
        }
    }
    if (covas.length < 2) {
        for (const o of c.objetos) {
            if (covas.length >= 2)
                break;
            if (o.tipo !== "tumulo")
                continue;
            o.tipo = "cova";
            o.tamanho = { w: 0.85, h: 1.7 };
            o.rotacao = 0;
            delete o.cobertura;
            covas.push(o.id);
        }
    }
    for (const q of quadras)
        espalhar(c, "arvore", 1, 1, 1, { regiao: q.r, folga: 0, area: q.id, tam: { w: 1, h: 1 } });
    espalhar(c, "arvore", rets.length < 3 ? 6 : 3, 1, 1, { regiao: { x: muro.x + 1, y: muro.y + 1, w: muro.w - 2, h: yIni - muro.y - 1 }, folga: 0, tam: { w: 1, h: 1 } });
    espalhar(c, "arbusto", 4, 1, 1, { regiao: { x: muro.x + 1, y: muro.y + 1, w: muro.w - 2, h: yIni - muro.y - 1 }, folga: 0, tam: { w: 0.8, h: 0.8 } });
    const anel = [
        { x: muro.x, y: muro.y, w: muro.w, h: 1 },
        { x: muro.x, y: muro.y, w: 1, h: muro.h },
        { x: xDir, y: muro.y, w: 1, h: muro.h },
    ];
    for (const r of anel)
        espalhar(c, "arvore", Math.max(2, Math.round((r.w * r.h) / 9)), 1, 1, { regiao: r, folga: 0, tam: { w: 1, h: 1 } });
    for (const faixa of [
        { x: 0, y: 0, w: largura, h: muro.y - 1 },
        { x: 0, y: yBase + 2, w: largura, h: Math.max(1, altura - yBase - 2) },
        { x: 0, y: muro.y, w: muro.x - 1, h: muro.h },
        { x: xDir + 2, y: muro.y, w: Math.max(1, largura - xDir - 2), h: muro.h },
    ]) {
        espalhar(c, "arvore", Math.max(2, Math.round((faixa.w * faixa.h) / 14)), 1, 1, { regiao: faixa, folga: 0, tam: { w: 0.95, h: 0.95 } });
    }
    return c.finalizar("cemiterio", op.semente);
}
