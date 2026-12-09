import { inteiro, pick, seededRandom, shuffle } from "../../rng.js";
import { rotuloNivel } from "../tipos.js";
import { Construtor, bordaEntre, mobiliar } from "./_construcao.js";
const LADOS_MAPA = { pequeno: [50, 20], medio: [64, 24], grande: [80, 30] };
const MAR_X = 3, MAR_PROA = 7, MAR_Y = 3;
function escolherTipo(rng, tema) {
    const t = (tema ?? "").toLowerCase();
    if (t.includes("pirata") || t.includes("galeao") || t.includes("galeão") || t.includes("fragata"))
        return "galeao";
    if (t.includes("escuna") || t.includes("caravela") || t.includes("brigue"))
        return "escuna";
    if (t.includes("mercante") || t.includes("carga") || t.includes("barca"))
        return "mercante";
    if (t.includes("dracar") || t.includes("viking") || t.includes("galera") || t.includes("remo"))
        return "dracar";
    if (t.includes("naufrag") || t.includes("fantasma") || t.includes("destro"))
        return "naufragio";
    return pick(rng, ["galeao", "escuna", "mercante", "dracar", "naufragio"]);
}
/**
 * Navio visto de cima, proa para a direita.
 * Variado pela semente (ou tema) entre 5 arquétipos: galeão, escuna, mercante, dracar e naufrágio,
 * variando proporção do casco, cabines, mastros, carga, canhões e recifes no mar ao redor.
 */
export function gerarNavio(op) {
    const rng = seededRandom(`navio:${op.semente}`);
    const tamanho = op.tamanho ?? "medio";
    const [largura, altura] = LADOS_MAPA[tamanho];
    const pirata = (op.tema ?? "").toLowerCase().includes("pirata");
    const tipo = escolherTipo(rng, op.tema);
    const c = new Construtor(largura, altura, "#", rng);
    // Proporções do casco variam por arquétipo e semente
    const recuoX = tipo === "escuna" ? inteiro(rng, 2, 4) : tipo === "mercante" ? inteiro(rng, 1, 3) : inteiro(rng, 0, 2);
    const xa = MAR_X + recuoX;
    const xp = largura - MAR_PROA - 1 - (tipo === "escuna" ? inteiro(rng, 0, 2) : 0);
    const bocaBase = altura - 2 * MAR_Y;
    const ajusteBoca = tipo === "dracar" ? -4 :
        tipo === "escuna" ? -2 :
            tipo === "mercante" ? 0 :
                -inteiro(rng, 0, 1) * 2;
    const bocaBruta = Math.max(8, Math.min(bocaBase, bocaBase + ajusteBoca));
    const boca = bocaBruta - (bocaBruta % 2);
    const y0 = Math.floor((altura - boca) / 2);
    const meio = y0 + boca / 2;
    const fatorProa = tipo === "dracar" ? 1.05 + rng() * 0.2 :
        tipo === "mercante" ? 0.65 + rng() * 0.15 :
            tipo === "escuna" ? 1.0 + rng() * 0.2 :
                0.85 + rng() * 0.2;
    const compProa = Math.min(Math.floor((xp - xa) * 0.38), Math.round(boca * fatorProa));
    const xProa = xp - compProa + 1;
    const raioPopa = tipo === "dracar" ? compProa :
        tipo === "mercante" ? Math.max(3, Math.round(boca * 0.34)) :
            Math.max(3, Math.round(boca * (0.22 + rng() * 0.08)));
    const meiaBoca = (x) => {
        if (x < xa || x > xp)
            return 0;
        const meia = boca / 2;
        if (x < xa + raioPopa) {
            if (tipo === "dracar") {
                const t = (xa + raioPopa - (x + 0.5)) / raioPopa;
                return meia * Math.max(0, 1 - Math.pow(t, 1.65));
            }
            const u = (xa + raioPopa - (x + 0.5)) / raioPopa;
            const basePopa = tipo === "mercante" ? 0.52 : 0.6;
            return meia * (basePopa + (1 - basePopa) * Math.sqrt(Math.max(0, 1 - u * u)));
        }
        if (x < xProa)
            return meia;
        const t = (x - xProa + 0.5) / compProa;
        const expo = tipo === "mercante" ? 2.1 : tipo === "escuna" ? 1.5 : 1.7;
        return meia * Math.max(0, 1 - Math.pow(t, expo));
    };
    const noCasco = (x, y) => Math.abs(y + 0.5 - meio) < meiaBoca(x);
    for (let y = 0; y < altura; y++)
        for (let x = 0; x < largura; x++)
            if (noCasco(x, y))
                c.pintar(x, y, ".");
    // Cabines variam conforme arquétipo
    const popa = [];
    const proa = [];
    let xsPopa = xa + Math.max(5, Math.min(11, Math.round((xp - xa) * 0.16)));
    let xcProa = xProa;
    if (tipo === "dracar") {
        // Dracar: apenas um pequeno abrigo/cabine opcional na popa (ou nenhum em pequeno)
        const temCabine = tamanho !== "pequeno" || rng() < 0.5;
        if (temCabine) {
            const w = 5;
            const xIni = xa + Math.max(2, Math.floor(raioPopa * 0.45));
            popa.push({ x: xIni, y: y0 + 1, w, h: boca - 2 });
            xsPopa = xIni + w;
        }
        else {
            xsPopa = xa + Math.floor(raioPopa * 0.65);
        }
    }
    else {
        const fundoPopa = Math.max(5, Math.min(12, Math.round((xp - xa) * (0.14 + rng() * 0.05))));
        xsPopa = xa + fundoPopa;
        const nPopa = tipo === "escuna" ? (tamanho === "grande" ? 2 : 1) :
            tamanho === "pequeno" ? inteiro(rng, 1, 2) :
                inteiro(rng, 2, 3);
        const cortes = [y0];
        for (let i = 1; i < nPopa; i++) {
            cortes.push(y0 + Math.round((boca * i) / nPopa) + (nPopa === 2 ? inteiro(rng, -1, 1) : 0));
        }
        cortes.push(y0 + boca);
        for (let i = 0; i < nPopa; i++) {
            popa.push({ x: xa, y: cortes[i] ?? y0, w: fundoPopa, h: (cortes[i + 1] ?? y0) - (cortes[i] ?? y0) });
        }
        // Cabines de proa só em galeão, naufrágio (às vezes) ou mercante grande
        const temProa = tipo === "galeao" ||
            (tipo === "naufragio" && rng() < 0.65) ||
            (tipo === "mercante" && tamanho === "grande" && rng() < 0.5);
        if (temProa) {
            const fundoProa = inteiro(rng, 4, tamanho === "grande" ? 7 : 6);
            xcProa = xProa - fundoProa;
            proa.push({ x: xcProa, y: y0, w: fundoProa, h: boca / 2 - 1 }, { x: xcProa, y: meio + 1, w: fundoProa, h: boca / 2 - 1 });
        }
    }
    const cabines = [...popa, ...proa];
    const emCabine = (x, y) => cabines.findIndex(r => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h && noCasco(x, y));
    const casco = [];
    for (let y = 0; y < altura; y++)
        for (let x = 0; x < largura; x++)
            if (noCasco(x, y))
                casco.push({ x, y });
    // No naufrágio, áreas alagadas e entulho invadem parte do convés (sem isolar cabines)
    if (tipo === "naufragio") {
        const nManchas = inteiro(rng, 2, 4);
        for (let m = 0; m < nManchas; m++) {
            const mx = inteiro(rng, xsPopa + 2, Math.max(xsPopa + 3, xcProa - 3));
            const my = inteiro(rng, y0 + 1, y0 + boca - 2);
            const raio = inteiro(rng, 1, 2);
            for (let dy = -raio; dy <= raio; dy++) {
                for (let dx = -raio; dx <= raio; dx++) {
                    const px = mx + dx, py = my + dy;
                    if (!noCasco(px, py) || emCabine(px, py) >= 0)
                        continue;
                    if (dx * dx + dy * dy <= raio * raio) {
                        c.pintar(px, py, rng() < 0.55 ? "~" : "D");
                    }
                }
            }
        }
    }
    const conves = c.novaArea("conves", "Convés", casco.filter(p => emCabine(p.x, p.y) < 0), { prefixo: "conves" });
    const maior = popa.length > 0 ? popa.reduce((a, b, i) => (b.h > (popa[a]?.h ?? 0) ? i : a), 0) : -1;
    const nomes = [];
    let nCab = 0;
    const ordemNomes = cabines.map((_, i) => {
        if (i === maior)
            return { nome: "Cabine do capitão", funcao: "capitao" };
        if (proa.length > 0 && i === popa.length + 1)
            return { nome: "Paiol", funcao: "paiol" };
        return null;
    });
    const totalCab = ordemNomes.filter(x => x === null).length;
    for (const o of ordemNomes)
        nomes.push(o ?? { nome: totalCab > 1 ? `Cabine ${++nCab}` : "Cabine", funcao: "cabine" });
    const comodos = cabines.map((r, i) => {
        const casas = casco.filter(p => emCabine(p.x, p.y) === i);
        const n = nomes[i] ?? { nome: "Cabine", funcao: "cabine" };
        return { area: c.novaArea("cabine", n.nome, casas, { funcao: n.funcao, prefixo: "cabine" }), ret: r };
    });
    // Paredes só entre cabines e convés (casco contra mar vem do contorno do terreno)
    for (const p of casco) {
        const g = emCabine(p.x, p.y);
        for (const v of [{ x: p.x + 1, y: p.y }, { x: p.x, y: p.y + 1 }, { x: p.x - 1, y: p.y }, { x: p.x, y: p.y - 1 }]) {
            if (noCasco(v.x, v.y) && emCabine(v.x, v.y) !== g)
                c.parede(bordaEntre(p, v));
        }
    }
    popa.forEach(r => {
        const xPorta = r.x + r.w;
        const ys = Array.from({ length: r.h }, (_, k) => r.y + k).filter(y => noCasco(xPorta - 1, y) && noCasco(xPorta, y));
        const y = ys[Math.floor(ys.length / 2)] ?? r.y;
        c.porta(bordaEntre({ x: xPorta - 1, y }, { x: xPorta, y }));
    });
    proa.forEach((r, i) => {
        const x = inteiro(rng, r.x + 1, Math.max(r.x + 1, r.x + r.w - 2));
        const dentro = i === 0 ? { x, y: r.y + r.h - 1 } : { x, y: r.y };
        const fora = i === 0 ? { x, y: r.y + r.h } : { x, y: r.y - 1 };
        c.porta(bordaEntre(dentro, fora));
    });
    // Leme, mastros, alçapão e escada
    const passagem = (r) => r.x + r.w > xcProa - 1 && r.y <= meio && r.y + r.h > meio - 1;
    const xLeme = Math.min(xcProa - 2, xsPopa + 1);
    if (c.livre({ x: xLeme, y: meio - 1, w: 1, h: 2 }, conves.id)) {
        c.objeto("leme", { x: xLeme, y: meio - 1, w: 1, h: 2 }, { tam: { w: 0.9, h: 0.9 } });
    }
    c.luz({ x: xsPopa + 0.5, y: meio }, 3, tipo === "naufragio" ? "magia" : "fogo");
    const nMastros = tipo === "dracar" ? 1 :
        tipo === "escuna" ? (tamanho === "pequeno" ? 1 : 2) :
            tipo === "mercante" ? (tamanho === "grande" ? 2 : 1) :
                tamanho === "grande" ? 3 : 2;
    const iniM = xsPopa + 4;
    const fimM = Math.max(iniM + 2, xcProa - 3);
    const mastros = [];
    for (let i = 0; i < nMastros; i++)
        mastros.push(Math.round(iniM + ((fimM - iniM) * (i + 0.5)) / nMastros));
    for (const x of mastros) {
        if (c.livre({ x, y: meio - 1, w: 1, h: 2 }, conves.id)) {
            c.objeto("mastro", { x, y: meio - 1, w: 1, h: 2 }, { tam: { w: 0.9, h: 0.9 }, cobertura: "T" });
        }
    }
    // Alçapão de carga (maior no mercante)
    const entreMastros = mastros.length > 1 ? Math.round(((mastros[0] ?? 0) + (mastros[1] ?? 0)) / 2) - 1 : (mastros[0] ?? iniM) + 2;
    const alcapaoW = tipo === "mercante" ? 3 : 2;
    const alcapao = { x: entreMastros, y: meio - 1, w: alcapaoW, h: 2 };
    if (tipo !== "dracar" && c.livre(alcapao, conves.id)) {
        c.objeto("alcapao", alcapao, { tam: { w: alcapaoW - 0.2, h: 1.8 }, cobertura: null });
    }
    const escadaX = xsPopa + 3;
    const escadaY = rng() < 0.5 ? y0 + 1 : y0 + boca - 2;
    const temEscada = tipo !== "dracar" && c.livre({ x: escadaX, y: escadaY, w: 2, h: 1 }, conves.id);
    if (temEscada) {
        c.objeto("escada", { x: escadaX, y: escadaY, w: 2, h: 1 }, { tam: { w: 1.8, h: 0.9 }, cobertura: null });
    }
    // Bancos de remo no dracar; canhões nos demais
    if (tipo === "dracar") {
        for (let x = xsPopa + 2; x <= xcProa - 4; x += 2) {
            for (const y of [y0 + 1, y0 + boca - 2]) {
                const r = { x, y, w: 1, h: 1 };
                if (c.livre(r, conves.id))
                    c.objeto("cadeira", r, { rot: y === y0 + 1 ? 0 : 180, tam: { w: 0.85, h: 0.55 } });
            }
        }
    }
    else {
        const passo = pirata ? 2 : tipo === "galeao" ? 3 : 4;
        const maxPorLado = pirata ? 12 :
            tipo === "mercante" ? 2 :
                tipo === "naufragio" ? 3 :
                    tamanho === "pequeno" ? 3 : 5;
        for (const lado of [-1, 1]) {
            const xs = [];
            for (let x = xsPopa + 2; x <= xcProa - 2; x += passo)
                xs.push(x);
            const escolha = pirata
                ? xs.slice(0, maxPorLado)
                : xs.length > maxPorLado
                    ? xs.filter((_, i) => i % Math.ceil(xs.length / maxPorLado) === 0).slice(0, maxPorLado)
                    : xs;
            for (const x of escolha) {
                const y = lado < 0 ? y0 : y0 + boca - 1;
                const r = { x, y, w: 1, h: 1 };
                if (!c.livre(r, conves.id))
                    continue;
                c.objeto("canhao", r, { rot: lado < 0 ? 0 : 180, tam: { w: 0.7, h: 1 } });
            }
        }
    }
    // Objetos no convés
    const convesRet = { x: xa, y: y0, w: xp - xa + 1, h: boca };
    const solto = (tipoObj, n, tam, exigirBorda = true) => {
        let feitos = 0;
        for (let t = 0; t < n * 40 && feitos < n; t++) {
            const r = { x: inteiro(rng, convesRet.x, convesRet.x + convesRet.w - 1), y: inteiro(rng, convesRet.y, convesRet.y + convesRet.h - 1), w: 1, h: 1 };
            if (passagem(r) || !c.livre(r, conves.id))
                continue;
            if (exigirBorda) {
                const encostado = [{ x: r.x + 1, y: r.y }, { x: r.x - 1, y: r.y }, { x: r.x, y: r.y + 1 }, { x: r.x, y: r.y - 1 }].some(v => c.folha(v.x, v.y) !== conves.id);
                if (!encostado)
                    continue;
            }
            c.objeto(tipoObj, r, { rot: 90 * inteiro(rng, 0, 3), tam });
            feitos++;
        }
    };
    const escala = tamanho === "grande" ? 2 : tamanho === "medio" ? 1.5 : 1;
    const fatorCarga = tipo === "mercante" ? 2 : 1;
    solto("barril", Math.round(inteiro(rng, 3, 6) * escala * fatorCarga), { w: 0.7, h: 0.7 }, tipo !== "mercante");
    solto("caixote", Math.round(inteiro(rng, 2, 4) * escala * fatorCarga), { w: 0.8, h: 0.8 }, tipo !== "mercante");
    solto("corda", Math.round(inteiro(rng, 2, 4) * escala), { w: 0.7, h: 0.7 });
    if (tipo === "naufragio") {
        solto("entulho", Math.round(inteiro(rng, 4, 7) * escala), { w: 0.85, h: 0.85 }, false);
    }
    // Gurupés para fora da proa (exceto dracar)
    if (tipo !== "dracar") {
        c.objeto("gurupes", { x: xp + 1, y: meio - 1, w: Math.max(1, largura - xp - 2), h: 2 }, { tam: { w: Math.max(1, largura - xp - 2), h: 0.3 }, area: null, cobertura: null, marcar: false });
    }
    // Recifes/rochas no mar ao redor (em naufrágio sempre, nos outros ocasionalmente)
    const nRochas = tipo === "naufragio" ? inteiro(rng, 3, 6) : rng() < 0.45 ? inteiro(rng, 1, 3) : 0;
    for (let i = 0; i < nRochas; i++) {
        const rx = inteiro(rng, 1, largura - 3);
        const ry = rng() < 0.5 ? inteiro(rng, 1, Math.max(1, y0 - 2)) : inteiro(rng, Math.min(altura - 2, y0 + boca + 1), altura - 2);
        if (!noCasco(rx, ry) && c.terreno(rx, ry) === "#") {
            c.objeto(rng() < 0.5 ? "rocha" : "pedra", { x: rx, y: ry, w: 1, h: 1 }, { area: null, tam: { w: 1.1, h: 0.9 }, marcar: false });
        }
    }
    for (const cm of shuffle(rng, comodos))
        mobiliar(c, cm, op.tema);
    const cap = comodos.find(cm => cm.area.funcao === "capitao");
    if (cap)
        c.luz({ x: cap.ret.x + cap.ret.w / 2, y: cap.ret.y + cap.ret.h / 2 }, 3, tipo === "naufragio" ? "magia" : "fogo");
    const convesPrincipal = c.finalizar("navio", op.semente);
    const nAndares = Math.max(1, Math.min(4, Math.round(op.andares ?? 2)));
    if (nAndares <= 1)
        return convesPrincipal;
    const construirDeckInferior = (nivel) => {
        const rDeck = seededRandom(`navio:${op.semente}:${nivel}`);
        const cd = new Construtor(largura, altura, "#", rDeck);
        // Mesmo casco (levemente mais estreito no porão profundo -2/-3)
        const margemFundo = nivel <= -2 ? 1 : 0;
        const cascoInf = [];
        for (let y = 0; y < altura; y++) {
            for (let x = 0; x < largura; x++) {
                if (!noCasco(x, y))
                    continue;
                if (margemFundo > 0 && (!noCasco(x, y - 1) || !noCasco(x, y + 1)))
                    continue;
                cd.pintar(x, y, ".");
                cascoInf.push({ x, y });
            }
        }
        const nomeDeck = nivel === -1 ? "Convés Inferior" : nivel === -2 ? "Porão de Carga" : "Porão Profundo";
        const areaDeck = cd.novaArea("porao", nomeDeck, cascoInf, { prefixo: `porao${Math.abs(nivel)}` });
        // Mesmos mastros, alçapão e escada alinhados na mesma coordenada (x, y)!
        for (const x of mastros) {
            if (cd.livre({ x, y: meio - 1, w: 1, h: 2 }, areaDeck.id)) {
                cd.objeto("mastro", { x, y: meio - 1, w: 1, h: 2 }, { area: areaDeck.id, tam: { w: 0.9, h: 0.9 }, cobertura: "T" });
            }
        }
        if (tipo !== "dracar" && cd.livre(alcapao, areaDeck.id)) {
            cd.objeto("alcapao", alcapao, { area: areaDeck.id, tam: { w: alcapaoW - 0.2, h: 1.8 }, cobertura: null });
        }
        if (temEscada && cd.livre({ x: escadaX, y: escadaY, w: 2, h: 1 }, areaDeck.id)) {
            cd.objeto("escada", { x: escadaX, y: escadaY, w: 2, h: 1 }, { area: areaDeck.id, tam: { w: 1.8, h: 0.9 }, cobertura: null });
        }
        const deckRet = { x: xa + 1, y: y0 + margemFundo, w: xp - xa - 1, h: Math.max(4, boca - 2 * margemFundo) };
        const colocar = (tipoObj, qtd, w, h, tam) => {
            let feitos = 0;
            for (let t = 0; t < qtd * 30 && feitos < qtd; t++) {
                const r = { x: inteiro(rDeck, deckRet.x, deckRet.x + deckRet.w - w), y: inteiro(rDeck, deckRet.y, deckRet.y + deckRet.h - h), w, h };
                if (!cd.livre(r, areaDeck.id))
                    continue;
                cd.objeto(tipoObj, r, { area: areaDeck.id, rot: 90 * inteiro(rDeck, 0, 3), tam });
                feitos++;
            }
        };
        if (nivel === -1) {
            // Alojamento da tripulação / bateria de canhões / refeitório
            colocar("cama", tamanho === "pequeno" ? 4 : 7, 1, 2, { w: 0.85, h: 1.7 });
            colocar("mesa", 2, 2, 1, { w: 1.7, h: 0.85 });
            colocar("barril", 6, 1, 1, { w: 0.7, h: 0.7 });
            colocar("bau", 3, 1, 1, { w: 0.8, h: 0.6 });
            cd.luz({ x: (xsPopa + xcProa) / 2, y: meio }, 5, tipo === "naufragio" ? "magia" : "fogo");
        }
        else {
            // Porão de carga denso
            colocar("tonel", 6, 1, 1, { w: 0.85, h: 0.7 });
            colocar("barril", 10, 1, 1, { w: 0.7, h: 0.7 });
            colocar("caixote", 10, 1, 1, { w: 0.8, h: 0.8 });
            colocar("saco", 8, 1, 1, { w: 0.7, h: 0.7 });
            colocar("bau", 2, 1, 1, { w: 0.8, h: 0.6 });
            cd.luz({ x: escadaX + 1, y: escadaY + 0.5 }, 4, "fogo");
        }
        return cd.finalizar("navio", `${op.semente}:${nivel}`);
    };
    const andares = [
        { nivel: 0, rotulo: rotuloNivel(0), nome: "Convés Principal", mapa: convesPrincipal },
    ];
    for (let i = 1; i < nAndares; i++) {
        const nivel = -i;
        const deck = construirDeckInferior(nivel);
        andares.push({
            nivel,
            rotulo: rotuloNivel(nivel),
            nome: deck.areas[0]?.nome ?? `Convés ${nivel}`,
            mapa: deck,
        });
    }
    return { ...convesPrincipal, andares };
}
