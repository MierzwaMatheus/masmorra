import { inteiro, seededRandom, shuffle } from "../../rng.js";
import { Construtor, bordaEntre, mobiliar } from "./_construcao.js";
const LADOS_MAPA = { pequeno: [50, 20], medio: [64, 24], grande: [80, 30] };
const MAR_X = 3, MAR_PROA = 7, MAR_Y = 3;
/** Navio visto de cima, proa para a direita: casco com proa pontuda, convés, cabines na popa e na proa, mastros, canhões. */
export function gerarNavio(op) {
    const rng = seededRandom(`navio:${op.semente}`);
    const tamanho = op.tamanho ?? "medio";
    const [largura, altura] = LADOS_MAPA[tamanho];
    const pirata = op.tema === "pirata";
    const c = new Construtor(largura, altura, "#", rng);
    // casco
    const xa = MAR_X, xp = largura - MAR_PROA - 1;
    const boca = altura - 2 * MAR_Y - ((altura - 2 * MAR_Y) % 2);
    const y0 = Math.floor((altura - boca) / 2);
    const meio = y0 + boca / 2;
    const compProa = Math.round(boca * (0.85 + rng() * 0.2));
    const xProa = xp - compProa + 1;
    // popa arredondada (quarto de elipse até um painel de popa reto) e proa em ogiva afilada, simétricas no eixo
    const raioPopa = Math.max(3, Math.round(boca * 0.24));
    const meiaBoca = (x) => {
        if (x < xa || x > xp)
            return 0;
        const meia = boca / 2;
        if (x < xa + raioPopa) {
            const u = (xa + raioPopa - (x + 0.5)) / raioPopa;
            return meia * (0.6 + 0.4 * Math.sqrt(Math.max(0, 1 - u * u)));
        }
        if (x < xProa)
            return meia;
        const t = (x - xProa + 0.5) / compProa;
        return meia * Math.max(0, 1 - Math.pow(t, 1.7));
    };
    const noCasco = (x, y) => Math.abs(y + 0.5 - meio) < meiaBoca(x);
    for (let y = 0; y < altura; y++)
        for (let x = 0; x < largura; x++)
            if (noCasco(x, y))
                c.pintar(x, y, ".");
    // cabines da popa (faixas horizontais) e da proa (em cima e embaixo, com passagem no meio)
    const fundoPopa = Math.max(6, Math.min(12, Math.round((xp - xa) * 0.16)));
    const xsPopa = xa + fundoPopa; // primeira coluna do convés
    const nPopa = tamanho === "pequeno" ? 2 : inteiro(rng, 2, 3);
    const cortes = [y0];
    for (let i = 1; i < nPopa; i++)
        cortes.push(y0 + Math.round((boca * i) / nPopa) + (nPopa === 2 ? inteiro(rng, -1, 1) : 0));
    cortes.push(y0 + boca);
    const popa = [];
    for (let i = 0; i < nPopa; i++)
        popa.push({ x: xa, y: cortes[i] ?? y0, w: fundoPopa, h: (cortes[i + 1] ?? y0) - (cortes[i] ?? y0) });
    const fundoProa = inteiro(rng, 5, tamanho === "grande" ? 8 : 6);
    const xcProa = xProa - fundoProa;
    const proa = [
        { x: xcProa, y: y0, w: fundoProa, h: boca / 2 - 1 },
        { x: xcProa, y: meio + 1, w: fundoProa, h: boca / 2 - 1 },
    ];
    const cabines = [...popa, ...proa];
    const emCabine = (x, y) => cabines.findIndex(r => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h && noCasco(x, y));
    const casco = [];
    for (let y = 0; y < altura; y++)
        for (let x = 0; x < largura; x++)
            if (noCasco(x, y))
                casco.push({ x, y });
    const conves = c.novaArea("conves", "Convés", casco.filter(p => emCabine(p.x, p.y) < 0), { prefixo: "conves" });
    const maior = popa.reduce((a, b, i) => (b.h > (popa[a]?.h ?? 0) ? i : a), 0);
    const nomes = [];
    let nCab = 0;
    const ordemNomes = cabines.map((_, i) => {
        if (i === maior)
            return { nome: "Cabine do capitão", funcao: "capitao" };
        if (i === popa.length + 1)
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
    // paredes só entre cabines e convés: o casco contra o mar vem do terreno (contorno curvo, como na caverna)
    for (const p of casco) {
        const g = emCabine(p.x, p.y);
        for (const v of [{ x: p.x + 1, y: p.y }, { x: p.x, y: p.y + 1 }, { x: p.x - 1, y: p.y }, { x: p.x, y: p.y - 1 }]) {
            if (noCasco(v.x, v.y) && emCabine(v.x, v.y) !== g)
                c.parede(bordaEntre(p, v));
        }
    }
    // portas: popa para o convés (lado leste), proa para a passagem do meio
    popa.forEach(r => {
        const ys = Array.from({ length: r.h }, (_, k) => r.y + k).filter(y => noCasco(xsPopa - 1, y) && noCasco(xsPopa, y));
        const y = ys[Math.floor(ys.length / 2)] ?? r.y;
        c.porta(bordaEntre({ x: xsPopa - 1, y }, { x: xsPopa, y }));
    });
    proa.forEach((r, i) => {
        const x = inteiro(rng, r.x + 1, r.x + r.w - 2);
        const dentro = i === 0 ? { x, y: r.y + r.h - 1 } : { x, y: r.y };
        const fora = i === 0 ? { x, y: r.y + r.h } : { x, y: r.y - 1 };
        c.porta(bordaEntre(dentro, fora));
    });
    // convés: leme, mastros, alçapão, escada, canhões nas bordas, barris, caixotes e cordas
    const passagem = (r) => r.x + r.w > xcProa - 1 && r.y <= meio && r.y + r.h > meio - 1;
    c.objeto("leme", { x: xsPopa + 1, y: meio - 1, w: 1, h: 2 }, { tam: { w: 0.9, h: 0.9 } });
    c.luz({ x: xsPopa + 0.5, y: meio }, 3, "fogo");
    const nMastros = tamanho === "grande" ? 3 : 2;
    const iniM = xsPopa + 5, fimM = xcProa - 3;
    const mastros = [];
    for (let i = 0; i < nMastros; i++)
        mastros.push(Math.round(iniM + ((fimM - iniM) * (i + 0.5)) / nMastros));
    for (const x of mastros)
        c.objeto("mastro", { x, y: meio - 1, w: 1, h: 2 }, { tam: { w: 0.9, h: 0.9 }, cobertura: "T" });
    const entreMastros = mastros.length > 1 ? Math.round(((mastros[0] ?? 0) + (mastros[1] ?? 0)) / 2) - 1 : (mastros[0] ?? iniM) + 2;
    const alcapao = { x: entreMastros, y: meio - 1, w: 2, h: 2 };
    if (c.livre(alcapao, conves.id))
        c.objeto("alcapao", alcapao, { tam: { w: 1.8, h: 1.8 }, cobertura: null });
    const escadaX = xsPopa + 3;
    if (c.livre({ x: escadaX, y: y0 + 2, w: 2, h: 1 }, conves.id))
        c.objeto("escada", { x: escadaX, y: y0 + 2, w: 2, h: 1 }, { tam: { w: 1.8, h: 0.9 }, cobertura: null });
    const passo = pirata ? 2 : 3;
    const maxPorLado = pirata ? 12 : tamanho === "pequeno" ? 3 : 4;
    for (const lado of [-1, 1]) {
        const xs = [];
        for (let x = xsPopa + 2; x <= xcProa - 2; x += passo)
            xs.push(x);
        const escolha = pirata ? xs.slice(0, maxPorLado) : xs.length > maxPorLado ? xs.filter((_, i) => i % Math.ceil(xs.length / maxPorLado) === 0).slice(0, maxPorLado) : xs;
        for (const x of escolha) {
            const y = lado < 0 ? y0 : y0 + boca - 1;
            const r = { x, y, w: 1, h: 1 };
            if (!c.livre(r, conves.id))
                continue;
            c.objeto("canhao", r, { rot: lado < 0 ? 0 : 180, tam: { w: 0.7, h: 1 } });
        }
    }
    const convesRet = { x: xa, y: y0, w: xp - xa + 1, h: boca };
    const solto = (tipo, n, tam) => {
        let feitos = 0;
        for (let t = 0; t < n * 40 && feitos < n; t++) {
            const r = { x: inteiro(rng, convesRet.x, convesRet.x + convesRet.w - 1), y: inteiro(rng, convesRet.y, convesRet.y + convesRet.h - 1), w: 1, h: 1 };
            if (passagem(r) || !c.livre(r, conves.id))
                continue;
            // só encostado no casco ou nas cabines, para não fechar o convés
            const encostado = [{ x: r.x + 1, y: r.y }, { x: r.x - 1, y: r.y }, { x: r.x, y: r.y + 1 }, { x: r.x, y: r.y - 1 }].some(v => c.folha(v.x, v.y) !== conves.id);
            if (!encostado)
                continue;
            c.objeto(tipo, r, { rot: 90 * inteiro(rng, 0, 3), tam });
            feitos++;
        }
    };
    const escala = tamanho === "grande" ? 2 : tamanho === "medio" ? 1.5 : 1;
    solto("barril", Math.round(inteiro(rng, 3, 6) * escala), { w: 0.7, h: 0.7 });
    solto("caixote", Math.round(inteiro(rng, 1, 4) * escala), { w: 0.8, h: 0.8 });
    solto("corda", Math.round(inteiro(rng, 2, 4) * escala), { w: 0.7, h: 0.7 });
    // gurupés para fora da proa
    c.objeto("gurupes", { x: xp + 1, y: meio - 1, w: largura - xp - 2, h: 2 }, { tam: { w: largura - xp - 2, h: 0.3 }, area: null, cobertura: null, marcar: false });
    for (const cm of shuffle(rng, comodos))
        mobiliar(c, cm, op.tema);
    const cap = comodos.find(cm => cm.area.funcao === "capitao");
    if (cap)
        c.luz({ x: cap.ret.x + cap.ret.w / 2, y: cap.ret.y + cap.ret.h / 2 }, 3, "fogo");
    return c.finalizar("navio", op.semente);
}
