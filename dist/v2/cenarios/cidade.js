import { inteiro, pick, seededRandom, shuffle } from "../../rng.js";
import { Construtor, bordaEntre, casasDoRet, construir, dentroRet, espalhar } from "./_construcao.js";
const LADOS_MAPA = { pequeno: [72, 58], medio: [90, 72], grande: [110, 88] };
/** Faixa de "#" fora da muralha. */
const FORA = 2;
const RUA = 2;
/** Divide um comprimento em rua, quarteirão, rua, …, rua; a rua do meio fica mais larga (avenida). */
export function particionar(rng, total, min, max) {
    let n = Math.max(1, Math.round((total - RUA) / ((min + max) / 2 + RUA)));
    while (n > 1 && (total - (n + 1) * RUA) / n < min)
        n--;
    const livres = total - (n + 1) * RUA;
    const blocos = Array.from({ length: n }, (_, i) => Math.floor(livres / n) + (i < livres % n ? 1 : 0));
    // quarteirões de tamanhos bem diferentes: trocas de largura entre pares aleatórios
    const amp = Math.max(2, Math.floor((max - min) / 2));
    for (let k = 0; k < 2 * n; k++) {
        const i = inteiro(rng, 0, Math.max(0, n - 1)), j = inteiro(rng, 0, Math.max(0, n - 1));
        if (i === j)
            continue;
        const d = inteiro(rng, 1, amp);
        const a = blocos[i] ?? 0, b = blocos[j] ?? 0;
        if (a + d <= max + 4 && b - d >= min) {
            blocos[i] = a + d;
            blocos[j] = b - d;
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
    const out = [];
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
export function gerarCidade(op) {
    const rng = seededRandom(`cidade:${op.semente}`);
    const tamanho = op.tamanho ?? "medio";
    const [largura, altura] = LADOS_MAPA[tamanho];
    const c = new Construtor(largura, altura, "#", rng);
    const dentro = { x: FORA, y: FORA, w: largura - 2 * FORA, h: altura - 2 * FORA };
    c.pintarRet(dentro, ".");
    const colunas = particionar(rng, dentro.w, 14, 24).map(f => ({ ...f, ini: f.ini + dentro.x }));
    const linhas = particionar(rng, dentro.h, 10, 15).map(f => ({ ...f, ini: f.ini + dentro.y }));
    const ruasH = linhas.filter(f => f.rua), ruasV = colunas.filter(f => f.rua);
    const blocosX = colunas.filter(f => !f.rua), blocosY = linhas.filter(f => !f.rua);
    // praça: um quarteirão que não é o do centro (às vezes encostado num canto da cidade)
    const cx = largura / 2, cy = altura / 2;
    const blocos = blocosX.flatMap(bx => blocosY.map(by => ({ x: bx.ini, y: by.ini, w: bx.len, h: by.len })));
    const porDist = [...blocos].sort((a, b) => Math.hypot(a.x + a.w / 2 - cx, a.y + a.h / 2 - cy) - Math.hypot(b.x + b.w / 2 - cx, b.y + b.h / 2 - cy));
    const candidatas = porDist.length > 2 ? porDist.slice(1, Math.min(porDist.length, 6)) : porDist;
    const praca = candidatas.length ? pick(rng, candidatas) : { x: 0, y: 0, w: 0, h: 0 };
    c.pintarRet(praca, "=");
    const pracaArea = c.novaArea("praca", "Praça", casasDoRet(praca), { prefixo: "praca" });
    // ruas: horizontais primeiro (atravessam tudo), depois as verticais com o que sobrou
    let nRua = 0;
    for (const f of [...ruasH.map(f => ({ f, h: true })), ...ruasV.map(f => ({ f, h: false }))]) {
        const r = f.h ? { x: dentro.x, y: f.f.ini, w: dentro.w, h: f.f.len } : { x: f.f.ini, y: dentro.y, w: f.f.len, h: dentro.h };
        c.pintarRet(r, "=");
        c.novaArea("rua", `Rua ${++nRua}`, casasDoRet(r), { prefixo: "rua" });
    }
    // muralha: paredes no contorno de dentro; portões nas avenidas (ruas largas) ou nas do meio
    const avH = ruasH.reduce((a, b) => (b.len > a.len ? b : a), ruasH[Math.floor(ruasH.length / 2)] ?? ruasH[0] ?? { ini: 0, len: 0, rua: true });
    const avV = ruasV.reduce((a, b) => (b.len > a.len ? b : a), ruasV[Math.floor(ruasV.length / 2)] ?? ruasV[0] ?? { ini: 0, len: 0, rua: true });
    const portoes = [
        { x: 0, y: avH.ini, w: FORA, h: avH.len },
        { x: largura - FORA, y: avH.ini, w: FORA, h: avH.len },
        { x: avV.ini, y: 0, w: avV.len, h: FORA },
        { x: avV.ini, y: altura - FORA, w: avV.len, h: FORA },
    ];
    const quantos = tamanho === "pequeno" ? inteiro(rng, 2, 3) : inteiro(rng, 3, 4);
    const abertos = shuffle(rng, portoes).slice(0, quantos);
    for (const p of abertos)
        c.pintarRet(p, "=");
    const r = dentro;
    const contorno = [];
    for (let x = r.x; x < r.x + r.w; x++)
        contorno.push({ de: { x, y: r.y }, para: { x, y: r.y - 1 } }, { de: { x, y: r.y + r.h - 1 }, para: { x, y: r.y + r.h } });
    for (let y = r.y; y < r.y + r.h; y++)
        contorno.push({ de: { x: r.x, y }, para: { x: r.x - 1, y } }, { de: { x: r.x + r.w - 1, y }, para: { x: r.x + r.w, y } });
    for (const e of contorno) {
        const b = bordaEntre(e.de, e.para);
        if (c.terreno(e.para.x, e.para.y) === "=")
            c.porta(b, "portao");
        else
            c.parede(b);
    }
    // torres nos cantos e a cada ~12 casas, longe dos portões
    const pertoDePortao = (x, y) => abertos.some(p => x >= p.x - 3 && x <= p.x + p.w + 2 && y >= p.y - 3 && y <= p.y + p.h + 2);
    const torre = (x, y) => {
        if (pertoDePortao(x, y))
            return;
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
    // rua torta: atravessa um ou dois quarteirões em diagonal, em degraus, ligando duas ruas horizontais
    const k2 = (x, y) => `${x},${y}`;
    const torta = new Set();
    const cortados = new Set();
    const chaveBloco = (r) => `${r.x},${r.y}`;
    for (let tent = 0; tent < 12 && torta.size === 0 && blocosY.length >= 1; tent++) {
        const iy = inteiro(rng, 0, blocosY.length - 1);
        const span = blocosY.length - iy >= 2 && rng() < 0.5 ? 2 : 1;
        const yA = blocosY[iy]?.ini ?? 0;
        const ultimo = blocosY[iy + span - 1];
        if (!ultimo)
            continue;
        const yB = ultimo.ini + ultimo.len; // primeira linha da rua de baixo
        const sinal = rng() < 0.5 ? -1 : 1;
        const passo = inteiro(rng, 1, 2);
        const desloc = Math.floor((yB - yA - 1) / passo);
        const bx = pick(rng, blocosX);
        const xIni = sinal > 0 ? inteiro(rng, bx.ini + 1, Math.max(bx.ini + 1, bx.ini + bx.len - 3)) : inteiro(rng, bx.ini + 1, Math.max(bx.ini + 1, bx.ini + bx.len - 3));
        const cel = [];
        for (let y = yA; y < yB; y++) {
            const x = xIni + sinal * Math.floor((y - yA) / passo);
            cel.push({ x, y }, { x: x + 1, y });
        }
        const xMin = Math.min(...cel.map(p => p.x)), xMax = Math.max(...cel.map(p => p.x));
        if (xMin < dentro.x + 1 || xMax > dentro.x + dentro.w - 2 || desloc < 2)
            continue;
        // não passa pela praça
        if (cel.some(p => dentroRet(praca, p.x, p.y)))
            continue;
        for (const p of cel)
            torta.add(k2(p.x, p.y));
        for (const bl of blocos)
            if (cel.some(p => dentroRet(bl, p.x, p.y)))
                cortados.add(chaveBloco(bl));
    }
    // lotes geminados; becos de uma casa atravessando alguns quarteirões; pátio interno em outros
    /** `planta`: retângulos da construção quando não é um só (lote recortado em degraus pela rua torta). */
    const lotes = [];
    const becos = [];
    const patiosInternos = [];
    const fatiar = (seg, aoLongoDeX, frente) => {
        let p = aoLongoDeX ? seg.x : seg.y;
        const fim = aoLongoDeX ? seg.x + seg.w : seg.y + seg.h;
        while (p < fim) {
            const resto = fim - p;
            const t = resto <= 8 ? resto : inteiro(rng, 4, Math.min(8, resto - 4));
            lotes.push({ ret: aoLongoDeX ? { x: p, y: seg.y, w: t, h: seg.h } : { x: seg.x, y: p, w: seg.w, h: t }, frente });
            p += t;
        }
    };
    for (const bl of blocos) {
        if (bl.x === praca.x && bl.y === praca.y)
            continue;
        const cortado = cortados.has(chaveBloco(bl));
        // becos verticais (1 casa) atravessando o quarteirão
        const xsBeco = [];
        if (!cortado && bl.w >= 12 && rng() < 0.55) {
            const n = bl.w >= 20 && rng() < 0.5 ? 2 : 1;
            for (let i = 0; i < n; i++) {
                const x = inteiro(rng, bl.x + 4, bl.x + bl.w - 5);
                if (xsBeco.every(o => Math.abs(o - x) >= 5))
                    xsBeco.push(x);
            }
            xsBeco.sort((a, b) => a - b);
        }
        for (const x of xsBeco)
            becos.push({ x, y: bl.y, w: 1, h: bl.h });
        const tiras = [];
        let x0 = bl.x;
        for (const x of [...xsBeco, bl.x + bl.w]) {
            if (x > x0)
                tiras.push({ x: x0, y: bl.y, w: x - x0, h: bl.h });
            x0 = x + 1;
        }
        for (const tira of tiras) {
            const dMax = Math.min(5, Math.floor((Math.min(tira.w, tira.h) - 3) / 2));
            if (!cortado && dMax >= 3 && rng() < 0.25) {
                const d = inteiro(rng, Math.max(3, dMax - 1), dMax);
                // anel de construções em volta de um pátio interno, com passagem de uma casa pela fileira de cima ou de baixo
                const miolo = { x: tira.x + d, y: tira.y + d, w: tira.w - 2 * d, h: tira.h - 2 * d };
                const emCima = rng() < 0.5;
                const xp = inteiro(rng, miolo.x, miolo.x + miolo.w - 1);
                const fileira = emCima ? { x: tira.x, y: tira.y, w: tira.w, h: d } : { x: tira.x, y: tira.y + tira.h - d, w: tira.w, h: d };
                const outra = emCima ? { x: tira.x, y: tira.y + tira.h - d, w: tira.w, h: d } : { x: tira.x, y: tira.y, w: tira.w, h: d };
                const passagem = { x: xp, y: fileira.y, w: 1, h: d };
                patiosInternos.push({ miolo, passagem });
                fatiar({ ...fileira, w: xp - fileira.x }, true, emCima ? "n" : "s");
                fatiar({ ...fileira, x: xp + 1, w: fileira.x + fileira.w - xp - 1 }, true, emCima ? "n" : "s");
                fatiar(outra, true, emCima ? "s" : "n");
                fatiar({ x: tira.x, y: tira.y + d, w: d, h: tira.h - 2 * d }, false, "o");
                fatiar({ x: tira.x + tira.w - d, y: tira.y + d, w: d, h: tira.h - 2 * d }, false, "l");
                continue;
            }
            const h1 = Math.floor(tira.h / 2);
            fatiar({ x: tira.x, y: tira.y, w: tira.w, h: h1 }, true, "n");
            fatiar({ x: tira.x, y: tira.y + h1, w: tira.w, h: tira.h - h1 }, true, "s");
        }
    }
    // a rua torta corta os lotes em faixas de 3 linhas: cada faixa recua até a rua (fachada em degraus);
    // o que sobra entre a fachada e a rua alarga a rua
    if (torta.size) {
        const linhaTorta = new Map();
        for (const ch of torta) {
            const [x = 0, y = 0] = ch.split(",").map(Number);
            linhaTorta.set(y, [...(linhaTorta.get(y) ?? []), x]);
        }
        const sobra = [];
        for (let i = lotes.length - 1; i >= 0; i--) {
            const l = lotes[i];
            if (!l)
                continue;
            const r = l.ret;
            const casas = casasDoRet(r);
            const corte = casas.filter(p => torta.has(k2(p.x, p.y)));
            if (corte.length === 0)
                continue;
            const meioRua = corte.reduce((s2, p) => s2 + p.x, 0) / corte.length + 0.5;
            const fica = r.x + r.w / 2 < meioRua ? "esq" : "dir";
            const ys = Array.from({ length: r.h }, (_, k) => (l.frente === "s" ? r.y + r.h - 1 - k : r.y + k));
            const faixas = [];
            for (let k = 0; k < ys.length; k += 3)
                faixas.push(ys.slice(k, k + 3));
            if (faixas.length > 1 && (faixas[faixas.length - 1]?.length ?? 0) < 2) {
                const ult = faixas.pop() ?? [];
                faixas[faixas.length - 1]?.push(...ult);
            }
            const planta = [];
            for (const fx of faixas) {
                let x0 = r.x, x1 = r.x + r.w; // [x0, x1)
                for (const y of fx)
                    for (const x of linhaTorta.get(y) ?? []) {
                        if (fica === "esq" && x >= r.x - 1)
                            x1 = Math.min(x1, x);
                        if (fica === "dir" && x <= r.x + r.w)
                            x0 = Math.max(x0, x + 1);
                    }
                if (x1 - x0 < 3)
                    break;
                const y0 = Math.min(...fx);
                planta.push({ x: x0, y: y0, w: x1 - x0, h: fx.length });
            }
            for (const p of casas)
                if (!torta.has(k2(p.x, p.y)) && !planta.some(q => dentroRet(q, p.x, p.y)))
                    sobra.push(p);
            if (planta.length === 0) {
                lotes.splice(i, 1);
                continue;
            }
            planta.sort((a2, b2) => a2.y - b2.y);
            const x0 = Math.min(...planta.map(q => q.x)), y0 = Math.min(...planta.map(q => q.y));
            const x1 = Math.max(...planta.map(q => q.x + q.w)), y1 = Math.max(...planta.map(q => q.y + q.h));
            lotes[i] = { ret: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, frente: l.frente, ...(planta.length > 1 ? { planta } : {}) };
            if (planta.length === 1)
                lotes[i] = { ret: planta[0], frente: l.frente };
        }
        const casasTorta = [...torta].map(ch => {
            const [x = 0, y = 0] = ch.split(",").map(Number);
            return { x, y };
        });
        const todas = [...casasTorta, ...sobra].sort((a2, b2) => a2.y - b2.y || a2.x - b2.x);
        for (const p of todas)
            c.pintar(p.x, p.y, "=");
        c.novaArea("rua", "Rua Torta", todas, { prefixo: "rua" });
    }
    let nBeco = 0;
    for (const b of becos) {
        c.pintarRet(b, "=");
        c.novaArea("rua", `Beco ${++nBeco}`, casasDoRet(b), { prefixo: "beco" });
    }
    let nInterno = 0;
    for (const p of patiosInternos) {
        const casas = [...casasDoRet(p.miolo), ...casasDoRet(p.passagem)];
        const a = c.novaArea("patio", `Pátio interno ${++nInterno}`, casas, { prefixo: "patio" });
        for (const q of casasDoRet(p.passagem))
            c.reservar(q.x, q.y);
        if (rng() < 0.5)
            espalhar(c, "arvore", 1, 2, 2, { regiao: p.miolo, folga: 0, area: a.id, tam: { w: 1.9, h: 1.9 } });
        else
            espalhar(c, "poco", 1, 2, 2, { regiao: p.miolo, folga: 0, area: a.id, tam: { w: 1.6, h: 1.6 } });
        espalhar(c, "arbusto", inteiro(rng, 0, 2), 1, 1, { regiao: p.miolo, folga: 0, area: a.id, tam: { w: 0.8, h: 0.8 } });
        espalhar(c, pick(rng, ["barril", "caixote"]), inteiro(rng, 1, 2), 1, 1, { regiao: p.miolo, folga: 0, area: a.id, tam: { w: 0.7, h: 0.7 } });
    }
    // pátios (quando a quantidade pede menos construções) e funções das construções
    const alvo = op.quantidade !== undefined ? Math.max(1, Math.min(lotes.length, op.quantidade)) : lotes.length;
    const patios = new Set(shuffle(rng, lotes.map((_, i) => i)).slice(0, lotes.length - alvo));
    const construidos = lotes.map((l, i) => ({ l, i })).filter(({ i }) => !patios.has(i));
    const areaLote = (l) => (l.planta ?? [l.ret]).reduce((s2, r) => s2 + r.w * r.h, 0);
    const porTamanho = [...construidos].sort((a, b) => areaLote(b.l) - areaLote(a.l) || a.i - b.i);
    const funcaoDe = new Map();
    const templo = porTamanho[0];
    if (templo && construidos.length >= 6)
        funcaoDe.set(templo.i, "templo");
    const n = construidos.length;
    const especiais = [
        ...Array(Math.max(1, Math.round(n / 25))).fill("taverna"),
        ...Array(Math.max(1, Math.round(n / 30))).fill("ferreiro"),
        ...Array(Math.max(1, Math.round(n / 12))).fill("loja"),
        ...Array(Math.max(1, Math.round(n / 30))).fill("armazem"),
    ];
    const restantes = shuffle(rng, construidos.filter(({ i }) => !funcaoDe.has(i)));
    especiais.forEach((f, k) => {
        const e = restantes[k];
        if (e && n >= 3)
            funcaoDe.set(e.i, f);
    });
    const NOME = { taverna: "Taverna", ferreiro: "Ferreiro", templo: "Templo", loja: "Loja", armazem: "Armazém" };
    const conta = new Map();
    const total = new Map();
    for (const { i } of construidos) {
        const f = funcaoDe.get(i) ?? "casa";
        total.set(f, (total.get(f) ?? 0) + 1);
    }
    let nPatio = 0;
    lotes.forEach((l, i) => {
        if (patios.has(i)) {
            const p = c.novaArea("patio", `Pátio ${++nPatio}`, (l.planta ?? [l.ret]).flatMap(casasDoRet), { prefixo: "patio" });
            espalhar(c, "arvore", 1, 2, 2, { regiao: l.ret, folga: 0, area: p.id, tam: { w: 1.9, h: 1.9 } });
            espalhar(c, "arbusto", inteiro(rng, 1, 3), 1, 1, { regiao: l.ret, folga: 0, area: p.id, tam: { w: 0.8, h: 0.8 } });
            if (rng() < 0.4)
                espalhar(c, "poco", 1, 2, 2, { regiao: l.ret, folga: 0, area: p.id, tam: { w: 1.6, h: 1.6 } });
            return;
        }
        const funcao = funcaoDe.get(i) ?? "casa";
        const k = (conta.get(funcao) ?? 0) + 1;
        conta.set(funcao, k);
        const base = funcao === "casa" ? "Casa" : (NOME[funcao] ?? "Construção");
        const nome = funcao === "casa" || (total.get(funcao) ?? 0) > 1 ? `${base} ${k}` : base;
        const area = areaLote(l);
        const comodos = funcao === "casa" ? (area < 30 ? 1 : area < 48 ? inteiro(rng, 1, 2) : inteiro(rng, 2, 3)) : area >= 40 ? 2 : 1;
        const lados = [l.frente, "l", "o", l.frente === "n" ? "s" : "n"];
        construir(c, l.planta ?? [l.ret], { nome, funcao, comodos, entrada: lados, tema: op.tema, laco: 0 });
    });
    // praça: fonte no meio, bancas de mercado, árvores
    const fc = { x: praca.x + Math.floor(praca.w / 2) - 1, y: praca.y + Math.floor(praca.h / 2) - 1 };
    c.objeto("fonte", { x: fc.x, y: fc.y, w: 3, h: 3 }, { tam: { w: 2.6, h: 2.6 }, area: pracaArea.id });
    c.luz({ x: fc.x + 1.5, y: fc.y + 1.5 }, 4, "dia");
    const miolo = { x: praca.x + 1, y: praca.y + 1, w: praca.w - 2, h: praca.h - 2 };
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
