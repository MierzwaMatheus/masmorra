import { inteiro, seededRandom } from "../../rng.js";
import { Construtor, bordaEntre, casasDoRet, construir, espalhar, noMiolo } from "./_construcao.js";
const LADOS_MAPA = { pequeno: [40, 34], medio: [52, 42], grande: [64, 52] };
const MAUSOLEUS = { pequeno: [1, 2], medio: [2, 3], grande: [3, 4] };
/** Faixas de túmulos (quadras empilhadas) de cada lado do caminho. */
const FAIXAS = { pequeno: 2, medio: 2, grande: 3 };
export const MAUSOLEUS_MAX = 7;
/**
 * Cemitério murado: portão embaixo, caminho central até o mausoléu principal (no alto), caminhos transversais
 * separando as quadras de túmulos (lápides, túmulos e covas abertas em fileiras), mausoléus menores ao lado do
 * principal e ciprestes. O mausoléu principal tem a escada que desce para a cripta.
 */
export function gerarCemiterio(op) {
    const rng = seededRandom(`cemiterio:${op.semente}`);
    const tamanho = op.tamanho ?? "medio";
    const [largura, altura] = LADOS_MAPA[tamanho];
    const c = new Construtor(largura, altura, ".", rng);
    const borda = 3;
    const muro = { x: borda, y: borda, w: largura - 2 * borda, h: altura - 2 * borda };
    const cx = Math.floor(largura / 2);
    // mausoléus no alto: o principal no eixo do caminho, os outros alternando para os lados
    const [mMin, mMax] = MAUSOLEUS[tamanho];
    const alvo = Math.max(1, Math.min(MAUSOLEUS_MAX, op.quantidade ?? inteiro(rng, mMin, mMax)));
    const topo = muro.y + 2;
    const wp = tamanho === "pequeno" ? 7 : 8;
    const hp = 6;
    const principal = { x: cx - Math.floor(wp / 2), y: topo, w: wp, h: hp };
    const rets = [principal];
    let esq = principal.x - 2, dir = principal.x + principal.w + 2;
    for (let i = 1; rets.length < alvo && i < 20; i++) {
        const w = inteiro(rng, 4, 6), h = inteiro(rng, 4, 5);
        const naEsquerda = i % 2 === 1;
        const r = naEsquerda ? { x: esq - w, y: topo, w, h } : { x: dir, y: topo, w, h };
        if (r.x < muro.x + 2 || r.x + r.w > muro.x + muro.w - 2) {
            if (esq - 4 < muro.x + 2 && dir + 4 > muro.x + muro.w - 2)
                break;
            continue;
        }
        rets.push(r);
        if (naEsquerda)
            esq = r.x - 2;
        else
            dir = r.x + r.w + 2;
    }
    // caminho: do portão (borda de baixo do muro) até a porta do mausoléu principal, mais transversais
    const yBase = muro.y + muro.h - 1;
    const yIni = principal.y + principal.h;
    const caminho = [];
    for (let y = yIni; y <= yBase; y++)
        for (let x = cx - 1; x <= cx + 1; x++)
            caminho.push({ x, y });
    const zona = { x: muro.x + 2, y: yIni + 2, w: muro.w - 4, h: yBase - 1 - (yIni + 2) };
    const faixas = FAIXAS[tamanho];
    const altFaixa = Math.floor((zona.h - (faixas - 1) * 2) / faixas);
    const transversais = [];
    for (let f = 1; f < faixas; f++)
        transversais.push(zona.y + f * altFaixa + (f - 1) * 2);
    for (const y0 of transversais)
        for (let y = y0; y < y0 + 2; y++)
            for (let x = zona.x; x < zona.x + zona.w; x++) {
                if (x < cx - 1 || x > cx + 1)
                    caminho.push({ x, y });
            }
    // alameda em frente aos mausoléus
    for (let y = yIni; y < yIni + 2; y++)
        for (let x = muro.x + 2; x < muro.x + muro.w - 2; x++) {
            if (x < cx - 1 || x > cx + 1)
                caminho.push({ x, y });
        }
    for (const p of caminho)
        c.pintar(p.x, p.y, "=");
    for (let y = yBase + 1; y < altura; y++)
        for (let x = cx - 1; x <= cx + 1; x++)
            c.pintar(x, y, "=");
    c.novaArea("rua", "Caminho", caminho, { prefixo: "caminho" });
    // quadras: retângulos entre os caminhos, numeradas de cima para baixo e da esquerda para a direita
    const quadras = [];
    for (let f = 0; f < faixas; f++) {
        const y = zona.y + f * (altFaixa + 2);
        const h = f === faixas - 1 ? zona.y + zona.h - y : altFaixa;
        for (const lado of [0, 1]) {
            const r = lado === 0 ? { x: zona.x, y, w: cx - 2 - zona.x, h } : { x: cx + 2, y, w: zona.x + zona.w - (cx + 2), h };
            if (r.w < 3 || r.h < 3)
                continue;
            const a = c.novaArea("patio", `Quadra ${quadras.length + 1}`, casasDoRet(r), { prefixo: "quadra" });
            quadras.push({ id: a.id, r });
        }
    }
    // muro: paredes no contorno, portão onde o caminho sai
    const contorno = [];
    for (let x = muro.x; x < muro.x + muro.w; x++)
        contorno.push({ de: { x, y: muro.y }, para: { x, y: muro.y - 1 } }, { de: { x, y: yBase }, para: { x, y: yBase + 1 } });
    for (let y = muro.y; y < muro.y + muro.h; y++)
        contorno.push({ de: { x: muro.x, y }, para: { x: muro.x - 1, y } }, { de: { x: muro.x + muro.w - 1, y }, para: { x: muro.x + muro.w, y } });
    for (const e of contorno) {
        const b = bordaEntre(e.de, e.para);
        if (c.terreno(e.de.x, e.de.y) === "=" && c.terreno(e.para.x, e.para.y) === "=")
            c.porta(b, "portao");
        else
            c.parede(b);
    }
    // mausoléus (depois do caminho, para a porta dar na alameda)
    rets.forEach((r, i) => {
        const feito = construir(c, [r], { nome: `Mausoléu ${i + 1}`, funcao: "mausoleu", comodos: 1, entrada: ["s"], laco: 0 });
        const camara = feito.comodos[0];
        if (i === 0 && camara) {
            const desce = noMiolo(c, camara, "escada", 1, 2, { margem: 1, tam: { w: 0.9, h: 1.8 } }) ?? noMiolo(c, camara, "escada", 1, 2, { margem: 0, tam: { w: 0.9, h: 1.8 } });
            if (!desce)
                noMiolo(c, camara, "escada", 1, 1, { margem: 0, tam: { w: 0.9, h: 0.9 } });
        }
    });
    // alameda de ciprestes ladeando o caminho central, e uma estátua (anjo) em algumas quadras
    for (const q of quadras) {
        const beira = q.r.x + q.r.w === cx - 2 ? q.r.x + q.r.w - 1 : q.r.x === cx + 2 ? q.r.x : null;
        if (beira !== null)
            for (let y = q.r.y + 1; y < q.r.y + q.r.h - 1; y += 3) {
                if (c.livre({ x: beira, y, w: 1, h: 1 }, q.id))
                    c.objeto("arvore", { x: beira, y, w: 1, h: 1 }, { tam: { w: 0.95, h: 0.95 }, area: q.id });
            }
        if (q.r.w >= 8 && rng() < 0.6) {
            const p = { x: inteiro(rng, q.r.x + 2, q.r.x + q.r.w - 3), y: inteiro(rng, q.r.y + 1, q.r.y + q.r.h - 2) };
            if (c.livre({ ...p, w: 1, h: 1 }, q.id))
                c.objeto("estatua", { ...p, w: 1, h: 1 }, { tam: { w: 0.85, h: 0.85 }, area: q.id });
        }
    }
    // túmulos em fileiras desalinhadas: cada vaga é 1×2 (lápide em cima), com corredor de uma casa entre fileiras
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
                if (!c.livre(vaga, q.id))
                    continue;
                const s = rng();
                if (s < 0.14)
                    continue;
                if (s < 0.21) {
                    covas.push(c.objeto("cova", vaga, { tam: { w: 0.85, h: 1.7 }, area: q.id, cobertura: null }).id);
                    c.pintar(x, y + 1, "D");
                }
                else if (s < 0.58)
                    c.objeto("tumulo", vaga, { tam: { w: 0.85, h: 1.8 }, area: q.id, rot: rng() < 0.15 ? 180 : 0 });
                else {
                    const lap = c.objeto("lapide", { x, y, w: 1, h: 1 }, { tam: { w: 0.75, h: 0.45 }, area: q.id });
                    lap.rotacao = Math.round((rng() - 0.5) * 24);
                }
            }
        }
    }
    // pelo menos duas covas abertas: as primeiras sepulturas viram cova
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
    // ciprestes nas quadras e na alameda do muro; mata do lado de fora; estátua ou banco no caminho
    for (const q of quadras)
        espalhar(c, "arvore", 1, 1, 1, { regiao: q.r, folga: 0, area: q.id, tam: { w: 1, h: 1 } });
    espalhar(c, "arvore", rets.length < 3 ? 6 : 3, 1, 1, { regiao: { x: muro.x + 1, y: muro.y + 1, w: muro.w - 2, h: yIni - muro.y - 1 }, folga: 0, tam: { w: 1, h: 1 } });
    espalhar(c, "arbusto", 4, 1, 1, { regiao: { x: muro.x + 1, y: muro.y + 1, w: muro.w - 2, h: yIni - muro.y - 1 }, folga: 0, tam: { w: 0.8, h: 0.8 } });
    const anel = [
        { x: muro.x, y: muro.y, w: muro.w, h: 1 }, { x: muro.x, y: muro.y, w: 1, h: muro.h },
        { x: muro.x + muro.w - 1, y: muro.y, w: 1, h: muro.h },
    ];
    for (const r of anel)
        espalhar(c, "arvore", Math.max(2, Math.round((r.w * r.h) / 9)), 1, 1, { regiao: r, folga: 0, tam: { w: 1, h: 1 } });
    for (const faixa of [
        { x: 0, y: 0, w: largura, h: borda }, { x: 0, y: altura - borda, w: largura, h: borda },
        { x: 0, y: 0, w: borda, h: altura }, { x: largura - borda, y: 0, w: borda, h: altura },
    ]) {
        espalhar(c, "arvore", Math.round((faixa.w * faixa.h) / 14), 2, 2, { regiao: faixa, folga: 0, tam: { w: 1.9, h: 1.9 } });
        espalhar(c, "arbusto", Math.round((faixa.w * faixa.h) / 12), 1, 1, { regiao: faixa, folga: 0, tam: { w: 0.9, h: 0.9 } });
    }
    return c.finalizar("cemiterio", op.semente);
}
