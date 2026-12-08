import { inteiro, pick, seededRandom, shuffle } from "../../rng.js";
import { Construtor, bordaEntre, casasDoRet, construir, dentroRet, espalhar } from "./_construcao.js";
const LADOS_MAPA = { pequeno: [62, 50], medio: [76, 60], grande: [90, 72] };
const CONSTRUCOES = { pequeno: [8, 11], medio: [11, 15], grande: [15, 20] };
export const CONSTRUCOES_MAX_VILA = 24;
/** Primeira e última casa transversais ocupadas pela rua no passo `t`. */
const faixa = (r, t) => {
    const c = r.centro(t);
    const a = c - Math.floor(r.larg / 2);
    return [a, a + r.larg - 1];
};
/** Desvio em degraus suaves (±1 por trecho, no máximo ±2), reto perto dos pontos fixos. */
function desvio(rng, ini, fim, retos) {
    const d = [];
    let atual = 0;
    let falta = inteiro(rng, 5, 10);
    for (let t = ini; t < fim; t++) {
        const reto = retos.some(([a, b]) => t >= a && t <= b);
        if (reto)
            atual = 0;
        else if (--falta <= 0) {
            atual = Math.max(-2, Math.min(2, atual + pick(rng, [-1, 1, 1, -1, 0])));
            falta = inteiro(rng, 5, 11);
        }
        d.push(atual);
    }
    return (t) => d[Math.max(0, Math.min(d.length - 1, t - ini))] ?? 0;
}
const caixaDe = (rets) => {
    const x0 = Math.min(...rets.map(r => r.x)), y0 = Math.min(...rets.map(r => r.y));
    const x1 = Math.max(...rets.map(r => r.x + r.w)), y1 = Math.max(...rets.map(r => r.y + r.h));
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
};
/** Vila: estradas de terra com leve desvio, praça com poço, casas de tamanhos variados agrupadas ao longo das ruas, hortas, cercados e bosques. */
export function gerarVila(op) {
    const rng = seededRandom(`vila:${op.semente}`);
    const tamanho = op.tamanho ?? "medio";
    const [largura, altura] = LADOS_MAPA[tamanho];
    const c = new Construtor(largura, altura, ".", rng);
    const cercada = rng() < 0.55;
    const borda = cercada ? 3 : 0;
    const dentroCerca = cercada ? { x: borda, y: borda, w: largura - 2 * borda, h: altura - 2 * borda } : { x: 0, y: 0, w: largura, h: altura };
    // estradas: principal horizontal, transversal vertical, e às vezes uma secundária
    const ry = Math.floor(altura / 2) + inteiro(rng, -4, 4);
    const rx = Math.floor(largura / 2) + inteiro(rng, -6, 6);
    const temVertical = tamanho !== "pequeno" || rng() < 0.7;
    const lp = tamanho === "pequeno" ? 7 : 9;
    const cx = temVertical ? rx : Math.floor(largura / 2);
    const praca = { x: cx - Math.floor(lp / 2), y: ry - Math.floor(lp / 2), w: lp, h: lp };
    const pontas = (n) => [[-1, borda + 3], [n - borda - 4, n + 1]];
    const ruas = [];
    const retosH = [...pontas(largura), [praca.x - 3, praca.x + praca.w + 2]];
    ruas.push({ horizontal: true, ini: 0, fim: largura, larg: 3, centro: (() => { const d = desvio(rng, 0, largura, retosH); return (x) => ry + d(x); })() });
    if (temVertical) {
        const retosV = [...pontas(altura), [praca.y - 3, praca.y + praca.h + 2]];
        ruas.push({ horizontal: false, ini: 0, fim: altura, larg: 3, centro: (() => { const d = desvio(rng, 0, altura, retosV); return (y) => rx + d(y); })() });
    }
    if (tamanho === "grande" || rng() < 0.35) {
        const emCima = rng() < 0.5;
        const y2 = emCima ? inteiro(rng, Math.floor(altura * 0.2), Math.floor(altura * 0.3)) : inteiro(rng, Math.floor(altura * 0.7), Math.floor(altura * 0.8));
        const paraDireita = rng() < 0.5;
        const x0 = temVertical ? (paraDireita ? rx : 0) : Math.floor(largura * 0.2);
        const x1 = temVertical ? (paraDireita ? largura : rx + 2) : Math.floor(largura * 0.8);
        const retos2 = [...pontas(largura), [rx - 4, rx + 4]];
        const d2 = desvio(rng, x0, x1, retos2);
        ruas.push({ horizontal: true, ini: x0, fim: x1, larg: 2, centro: (x) => y2 + d2(x) });
    }
    c.pintarRet(praca, "=");
    c.novaArea("praca", "Praça", casasDoRet(praca), { prefixo: "praca" });
    ruas.forEach((r, i) => {
        const casas = [];
        for (let t = r.ini; t < r.fim; t++) {
            const [a, b] = faixa(r, t);
            for (let s = a; s <= b; s++)
                casas.push(r.horizontal ? { x: t, y: s } : { x: s, y: t });
        }
        const validas = casas.filter(p => c.dentro(p.x, p.y));
        for (const p of validas)
            c.pintar(p.x, p.y, "=");
        c.novaArea("rua", `Rua ${i + 1}`, validas.filter(p => dentroRet(dentroCerca, p.x, p.y)), { prefixo: "rua" });
    });
    // cerca: paredes no contorno, portões onde as ruas saem
    if (cercada) {
        const contorno = [];
        const r = dentroCerca;
        for (let x = r.x; x < r.x + r.w; x++)
            contorno.push({ de: { x, y: r.y }, para: { x, y: r.y - 1 } }, { de: { x, y: r.y + r.h - 1 }, para: { x, y: r.y + r.h } });
        for (let y = r.y; y < r.y + r.h; y++)
            contorno.push({ de: { x: r.x, y }, para: { x: r.x - 1, y } }, { de: { x: r.x + r.w - 1, y }, para: { x: r.x + r.w, y } });
        for (const e of contorno) {
            const b = bordaEntre(e.de, e.para);
            if (c.terreno(e.de.x, e.de.y) === "=" && c.terreno(e.para.x, e.para.y) === "=")
                c.porta(b, "portao");
            else
                c.parede(b);
        }
    }
    // construções: casas agrupadas ao longo das ruas, a partir da praça para fora, com vielas de 1–2 casas
    const [nMin, nMax] = CONSTRUCOES[tamanho];
    const alvo = Math.max(1, Math.min(CONSTRUCOES_MAX_VILA, op.quantidade ?? inteiro(rng, nMin, nMax)));
    const lotes = [];
    const miolo = { x: dentroCerca.x + 1, y: dentroCerca.y + 1, w: dentroCerca.w - 2, h: dentroCerca.h - 2 };
    const bloqueado = (rets) => {
        for (const r of rets) {
            for (let y = r.y - 1; y < r.y + r.h + 1; y++)
                for (let x = r.x - 1; x < r.x + r.w + 1; x++) {
                    if (!c.dentro(x, y) || c.terreno(x, y) !== ".")
                        return true;
                }
            if (!dentroRet(miolo, r.x, r.y) || !dentroRet(miolo, r.x + r.w - 1, r.y + r.h - 1))
                return true;
            for (const l of lotes)
                for (const o of l.rets) {
                    if (r.x - 1 < o.x + o.w && o.x - 1 < r.x + r.w && r.y - 1 < o.y + o.h && o.y - 1 < r.y + r.h)
                        return true;
                }
        }
        return false;
    };
    /** Planta em coordenadas da rua (ao longo `a`, profundidade `p` a partir da frente) → retângulos do mapa. */
    const planta = () => {
        const tipo = rng();
        if (tipo < 0.3) {
            const s = inteiro(rng, 4, 5);
            return { comp: s, partes: [{ a: 0, p: 0, ca: s, cp: inteiro(rng, 4, 5) }] };
        }
        if (tipo < 0.55) {
            const ca = inteiro(rng, 6, 9);
            return { comp: ca, partes: [{ a: 0, p: 0, ca, cp: inteiro(rng, 5, 7) }] };
        }
        if (tipo < 0.72) {
            // casa comprida, de frente larga e rasa
            const ca = inteiro(rng, 8, 11);
            return { comp: ca, partes: [{ a: 0, p: 0, ca, cp: inteiro(rng, 4, 5) }] };
        }
        // em L: corpo na frente e uma ala para os fundos numa das pontas
        const ca = inteiro(rng, 6, 9);
        const cp = inteiro(rng, 4, 5);
        const aa = inteiro(rng, 3, Math.max(3, Math.floor(ca / 2)));
        const ap = inteiro(rng, 3, 4);
        return { comp: ca, partes: [{ a: 0, p: 0, ca, cp }, { a: rng() < 0.5 ? 0 : ca - aa, p: cp, ca: aa, cp: ap }] };
    };
    const marchas = [];
    for (const rua of ruas) {
        const meio = rua.horizontal ? cx : ry;
        const partida = Math.max(rua.ini, Math.min(rua.fim - 1, meio));
        for (const lado of [-1, 1])
            for (const dir of [-1, 1]) {
                // começa encostado na praça (se a rua passa por ela) ou no meio da rua
                const pracaA = rua.horizontal ? [praca.x, praca.x + praca.w] : [praca.y, praca.y + praca.h];
                const pos = dir > 0 ? Math.max(partida, (pracaA[1] ?? 0) + inteiro(rng, 0, 2)) : Math.min(partida, (pracaA[0] ?? 0) - inteiro(rng, 0, 2));
                marchas.push({ rua, lado, dir, pos, fim: false, dist0: pos });
            }
    }
    const tentar = (m) => {
        const { rua, lado, dir } = m;
        const pl = planta();
        const a0 = dir > 0 ? m.pos : m.pos - pl.comp + 1;
        if (a0 < rua.ini || a0 + pl.comp > rua.fim) {
            m.fim = true;
            return false;
        }
        // beira da rua no trecho da casa
        let beira = lado < 0 ? Infinity : -Infinity;
        for (let t = a0; t < a0 + pl.comp; t++) {
            const [a, b] = faixa(rua, t);
            beira = lado < 0 ? Math.min(beira, a) : Math.max(beira, b);
        }
        const recuo = inteiro(rng, 1, 2);
        const frente = rua.horizontal ? (lado < 0 ? "s" : "n") : lado < 0 ? "l" : "o";
        const rets = pl.partes.map(pt => {
            const al = a0 + pt.a;
            const p0 = lado < 0 ? beira - recuo - pt.p - pt.cp : beira + recuo + 1 + pt.p;
            return rua.horizontal ? { x: al, y: p0, w: pt.ca, h: pt.cp } : { x: p0, y: al, w: pt.cp, h: pt.ca };
        });
        if (bloqueado(rets)) {
            m.pos += dir * 2;
            return false;
        }
        lotes.push({ rets, frente, caixa: caixaDe(rets) });
        // viela de 1–2 casas; mais longe da praça, às vezes um vão maior (hortas, quintais)
        const longe = Math.abs(m.pos - m.dist0) / Math.max(10, (rua.fim - rua.ini) / 2);
        const vao = rng() < 0.2 + longe * 0.4 ? inteiro(rng, 4, 8) : inteiro(rng, 1, 3);
        m.pos += dir * (pl.comp + vao);
        return true;
    };
    for (let rodada = 0; rodada < 200 && lotes.length < alvo; rodada++) {
        const vivas = marchas.filter(m => !m.fim);
        if (vivas.length === 0)
            break;
        for (const m of shuffle(rng, vivas)) {
            if (lotes.length >= alvo)
                break;
            for (let k = 0; k < 4 && !m.fim; k++)
                if (tentar(m))
                    break;
        }
    }
    // sobra: tenta em qualquer ponto das ruas
    for (let t = 0; t < 400 && lotes.length < alvo; t++) {
        const rua = pick(rng, ruas);
        tentar({ rua, lado: rng() < 0.5 ? -1 : 1, dir: 1, pos: inteiro(rng, rua.ini, rua.fim - 1), fim: false, dist0: 0 });
    }
    // funções: a maior é a taverna, depois ferreiro, capela (vila grande), armazém; o resto são casas
    const areaDe = (l) => l.rets.reduce((s, r) => s + r.w * r.h, 0);
    const porTamanho = lotes.map((l, i) => ({ l, i })).sort((a, b) => areaDe(b.l) - areaDe(a.l) || a.i - b.i);
    const especiais = ["taverna", "ferreiro", ...(lotes.length >= 10 ? ["templo"] : []), ...(lotes.length >= 6 ? ["armazem"] : [])];
    const funcaoDe = new Map();
    porTamanho.forEach(({ i }, n) => funcaoDe.set(i, especiais[n] ?? "casa"));
    const NOME = { taverna: "Taverna", ferreiro: "Ferreiro", templo: "Capela", armazem: "Armazém" };
    let nCasa = 0;
    lotes.forEach((l, i) => {
        const funcao = funcaoDe.get(i) ?? "casa";
        const area = areaDe(l);
        const comodos = Math.max(l.rets.length, funcao === "casa" ? (area < 30 ? 1 : inteiro(rng, 1, area >= 50 ? 3 : 2)) : area >= 44 ? 2 : 1);
        const nome = funcao === "casa" ? `Casa ${++nCasa}` : (NOME[funcao] ?? "Construção");
        const entrada = [l.frente, ...shuffle(rng, ["n", "s", "l", "o"].filter(x => x !== l.frente))];
        construir(c, l.rets, { nome, funcao, comodos, entrada, tema: op.tema, laco: 0 });
    });
    // praça: poço ou fonte no meio, árvores
    const pc = { x: praca.x + Math.floor(praca.w / 2) - 1, y: praca.y + Math.floor(praca.h / 2) - 1 };
    const pracaId = c.folha(pc.x, pc.y);
    c.objeto(rng() < 0.6 ? "poco" : "fonte", { x: pc.x, y: pc.y, w: 2, h: 2 }, { tam: { w: 1.8, h: 1.8 }, area: pracaId });
    espalhar(c, "arvore", 2, 1, 1, { regiao: praca, folga: 0, area: pracaId, tam: { w: 1, h: 1 }, aceita: r => !dentroRet({ x: praca.x + 1, y: praca.y + 1, w: praca.w - 2, h: praca.h - 2 }, r.x, r.y) });
    // quintais: hortas (plantação cercada) e cercados atrás ou ao lado das casas, a uma casa de distância
    const fundos = (l) => ({ n: "s", s: "n", l: "o", o: "l" }[l.frente]);
    for (const l of shuffle(rng, lotes)) {
        if (rng() > 0.6)
            continue;
        const cercado = rng() < 0.3;
        const lados = [fundos(l), ...shuffle(rng, ["n", "s", "l", "o"].filter(x => x !== fundos(l) && x !== l.frente))];
        for (const lado of lados) {
            const w = inteiro(rng, 3, cercado ? 5 : 4), h = inteiro(rng, 3, cercado ? 5 : 4);
            const b = l.caixa;
            const r = lado === "n" ? { x: inteiro(rng, b.x, b.x + Math.max(0, b.w - w)), y: b.y - 1 - h, w, h }
                : lado === "s" ? { x: inteiro(rng, b.x, b.x + Math.max(0, b.w - w)), y: b.y + b.h + 1, w, h }
                    : lado === "o" ? { x: b.x - 1 - w, y: inteiro(rng, b.y, b.y + Math.max(0, b.h - h)), w, h }
                        : { x: b.x + b.w + 1, y: inteiro(rng, b.y, b.y + Math.max(0, b.h - h)), w, h };
            const folgado = { x: r.x - 1, y: r.y - 1, w: r.w + 2, h: r.h + 2 };
            if (!dentroRet(miolo, folgado.x, folgado.y) || !dentroRet(miolo, folgado.x + folgado.w - 1, folgado.y + folgado.h - 1))
                continue;
            if (!c.livre(folgado, null))
                continue;
            quintal(c, r, cercado, lado);
            break;
        }
    }
    // roças: plantações maiores nos arredores, longe das ruas, às vezes cercadas
    const area = (Math.min(largura, altura) / 50) * (largura * altura) / 100;
    let rocas = 0;
    for (let t = 0; t < 120 && rocas < Math.round(area / 10); t++) {
        const w = inteiro(rng, 4, 7), h = inteiro(rng, 4, 6);
        const r = { x: inteiro(rng, miolo.x + 1, miolo.x + miolo.w - w - 1), y: inteiro(rng, miolo.y + 1, miolo.y + miolo.h - h - 1), w, h };
        if (perto(c, r, "=", 2) || !c.livre({ x: r.x - 1, y: r.y - 1, w: r.w + 2, h: r.h + 2 }, null))
            continue;
        if (lotes.some(l => r.x - 2 < l.caixa.x + l.caixa.w && l.caixa.x - 2 < r.x + r.w && r.y - 2 < l.caixa.y + l.caixa.h && l.caixa.y - 2 < r.y + r.h))
            continue;
        c.objeto("plantacao", r, { tam: { w: r.w, h: r.h }, area: null, cobertura: null });
        if (rng() < 0.5)
            quintal(c, r, false, pick(rng, ["n", "s", "l", "o"]), false);
        rocas++;
    }
    // bosques: árvores em grupos longe das ruas; arbustos soltos; carroças e lenha perto das ruas
    const nBosques = Math.max(3, Math.round(area / 6));
    for (let b = 0; b < nBosques; b++) {
        const centro = { x: inteiro(rng, miolo.x + 2, miolo.x + miolo.w - 3), y: inteiro(rng, miolo.y + 2, miolo.y + miolo.h - 3) };
        if (perto(c, { ...centro, w: 1, h: 1 }, "=", 2))
            continue;
        const raio = inteiro(rng, 3, 4);
        const reg = { x: centro.x - raio, y: centro.y - raio, w: 2 * raio + 1, h: 2 * raio + 1 };
        espalhar(c, "arvore", inteiro(rng, 3, 6), 2, 2, { regiao: reg, folga: 0, tam: { w: 1.9, h: 1.9 }, aceita: r => !perto(c, r, "=", 1) });
        espalhar(c, "arbusto", inteiro(rng, 1, 3), 1, 1, { regiao: reg, folga: 0, tam: { w: 0.8, h: 0.8 } });
    }
    espalhar(c, "arvore", Math.round(area * 0.08), 2, 2, { regiao: dentroCerca, tam: { w: 1.9, h: 1.9 } });
    espalhar(c, "arbusto", Math.round(area * 0.25), 1, 1, { regiao: dentroCerca, tam: { w: 0.8, h: 0.8 } });
    espalhar(c, "carroca", inteiro(rng, 1, 3), 2, 3, { regiao: dentroCerca, tam: { w: 1.6, h: 2.8 }, aceita: r => perto(c, r, "=", 2) });
    espalhar(c, "lenha", inteiro(rng, 1, 4), 2, 1, { regiao: dentroCerca, tam: { w: 1.8, h: 0.7 }, aceita: r => perto(c, r, "=", 4) });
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
/**
 * Quintal no retângulo `r`: horta (plantação com cerca em três lados, aberta para a casa) ou cercado de bichos
 * (cerca em volta com uma porteira). A cerca fica na beira do retângulo, sem ocupar casa.
 */
function quintal(c, r, cercado, ladoDaCasa, plantar = true) {
    const aberto = { n: "s", s: "n", l: "o", o: "l" }[ladoDaCasa];
    if (!cercado && plantar)
        c.objeto("plantacao", r, { tam: { w: r.w, h: r.h }, area: null, cobertura: null });
    else
        for (const p of casasDoRet(r))
            c.reservar(p.x, p.y); // o pasto do cercado fica livre de árvores
    const lados = cercado ? ["n", "s", "l", "o"] : ["n", "s", "l", "o"].filter(l => l !== aberto);
    for (const l of lados) {
        const horizontal = l === "n" || l === "s";
        const comp = horizontal ? r.w : r.h;
        // porteira de uma casa no meio do lado que dá para a casa (cercado)
        const trechos = cercado && l === aberto ? [[0, Math.floor(comp / 2)], [Math.floor(comp / 2) + 1, comp]] : [[0, comp]];
        for (const [a, b] of trechos) {
            if (b - a <= 0)
                continue;
            const seg = horizontal
                ? { x: r.x + a, y: l === "n" ? r.y : r.y + r.h, w: b - a, h: 0 }
                : { x: l === "o" ? r.x : r.x + r.w, y: r.y + a, w: 0, h: b - a };
            c.objeto("cerca", seg, { tam: { w: b - a, h: 0.25 }, rot: horizontal ? 0 : 90, area: null, cobertura: null, marcar: false });
        }
    }
}
function perto(c, r, t, d) {
    for (let y = r.y - d; y < r.y + r.h + d; y++)
        for (let x = r.x - d; x < r.x + r.w + d; x++)
            if (c.terreno(x, y) === t)
                return true;
    return false;
}
