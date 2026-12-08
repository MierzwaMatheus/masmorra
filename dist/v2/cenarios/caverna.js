/**
 * Caverna v2: forma orgânica por lóbulos (elipses com ruído) + autômato celular, uma região principal
 * conectada (ilhas grandes ligadas por túnel, pequenas tapadas), 1–4 grutas por crescimento a partir de
 * sementes afastadas, água rasa/funda opcional, entulho, pedras, estalagmites, cogumelos, ossos e um
 * acampamento com fogueira. Sem paredes: o contorno é o próprio terreno "#".
 */
import { inteiro, pick, seededRandom, shuffle } from "../../rng.js";
import { Coletor, LADO_POR_TAMANHO, VIZINHOS4, VIZINHOS8, andavel, componentes, criarGrade, distancias, escrever, ler, paraLinhas, } from "../base.js";
const GRUTAS_PADRAO = { pequeno: 2, medio: 3, grande: 4 };
/** Ruído de valor suave (grade de reticulado com interpolação). */
export function ruidoSuave(rng, largura, altura, passo) {
    const gw = Math.ceil(largura / passo) + 2;
    const gh = Math.ceil(altura / passo) + 2;
    const v = Float32Array.from({ length: gw * gh }, () => rng());
    const suave = (t) => t * t * (3 - 2 * t);
    return (x, y) => {
        const fx = x / passo;
        const fy = y / passo;
        const x0 = Math.floor(fx);
        const y0 = Math.floor(fy);
        const tx = suave(fx - x0);
        const ty = suave(fy - y0);
        const g = (i, j) => v[Math.min(gh - 1, j) * gw + Math.min(gw - 1, i)];
        const a = g(x0, y0) * (1 - tx) + g(x0 + 1, y0) * tx;
        const b = g(x0, y0 + 1) * (1 - tx) + g(x0 + 1, y0 + 1) * tx;
        return a * (1 - ty) + b * ty;
    };
}
/** Liga ilhas andáveis à maior região cavando um túnel reto-em-L; ilhas pequenas viram rocha. */
export function unificarRegiao(g, rng, minIlha) {
    for (let volta = 0; volta < 12; volta++) {
        const comps = componentes(g, (x, y) => andavel(ler(g, x, y))).sort((a, b) => b.length - a.length);
        if (comps.length <= 1)
            return;
        const principal = comps[0];
        for (const ilha of comps.slice(1)) {
            if (ilha.length < minIlha) {
                for (const c of ilha)
                    escrever(g, c.x, c.y, "#");
                continue;
            }
            // casa da ilha mais perto da principal (amostra)
            let melhor = null;
            const amostraP = principal.length > 300 ? shuffle(rng, principal).slice(0, 300) : principal;
            for (const a of ilha.length > 60 ? shuffle(rng, ilha).slice(0, 60) : ilha)
                for (const b of amostraP) {
                    const d = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
                    if (!melhor || d < melhor[2])
                        melhor = [a, b, d];
                }
            if (!melhor)
                continue;
            let [p, alvo] = melhor;
            const largo = rng() < 0.5;
            while (p.x !== alvo.x || p.y !== alvo.y) {
                if (p.x !== alvo.x && (p.y === alvo.y || rng() < 0.5))
                    p = { x: p.x + Math.sign(alvo.x - p.x), y: p.y };
                else
                    p = { x: p.x, y: p.y + Math.sign(alvo.y - p.y) };
                if (!andavel(ler(g, p.x, p.y)))
                    escrever(g, p.x, p.y, ".");
                if (largo && p.y + 1 < g.altura - 1 && !andavel(ler(g, p.x, p.y + 1)))
                    escrever(g, p.x, p.y + 1, ".");
            }
        }
    }
}
export function gerarCaverna(op) {
    const tamanho = op.tamanho ?? "medio";
    const rng = seededRandom(`caverna:${op.semente}:${tamanho}`);
    const L = LADO_POR_TAMANHO[tamanho];
    const A = Math.round(L * 0.8);
    const nGrutas = Math.max(1, Math.min(4, op.quantidade ?? GRUTAS_PADRAO[tamanho]));
    // ── forma: câmaras de raio ondulado + bolsões + túneis, bordas rugosas ─
    const ruido = ruidoSuave(rng, L, A, 5);
    const grade = criarGrade(L, A, "#");
    const camaras = [];
    const escala = Math.sqrt((L * A * 0.34) / (Math.PI * nGrutas));
    const nCam = nGrutas;
    for (let t = 0; camaras.length < nCam && t < 400; t++) {
        const r = escala * (0.75 + rng() * 0.45) * (t > 200 ? 0.7 : 1);
        const achat = 0.75 + rng() * 0.5;
        const mx = r + 3;
        const my = r * achat + 3;
        if (L - 2 * mx < 1 || A - 2 * my < 1)
            continue;
        const c = {
            x: mx + rng() * (L - 2 * mx),
            y: my + rng() * (A - 2 * my),
            r,
            achat,
            harm: [2, 3, 5].map(k => [k, rng() * Math.PI * 2, (0.08 + rng() * 0.14) * (k === 2 ? 1.3 : 1)]),
        };
        if (camaras.some(o => Math.hypot(o.x - c.x, (o.y - c.y) * 1.1) < (o.r + c.r) * 0.95))
            continue;
        camaras.push(c);
    }
    if (!camaras.length)
        camaras.push({ x: L / 2, y: A / 2, r: Math.min(L, A) / 3, achat: 1, harm: [[3, 0, 0.15]] });
    const raioEm = (c, ang) => c.r * (1 + c.harm.reduce((s, [k, f, amp]) => s + Math.sin(k * ang + f) * amp, 0));
    const cavarCirculo = (cx, cy, r) => {
        for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
            for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
                if (x >= 1 && y >= 1 && x < L - 1 && y < A - 1 && Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r)
                    escrever(grade, x, y, ".");
    };
    for (const c of camaras) {
        for (let y = 1; y < A - 1; y++)
            for (let x = 1; x < L - 1; x++) {
                const dx = x + 0.5 - c.x;
                const dy = (y + 0.5 - c.y) / c.achat;
                if (Math.hypot(dx, dy) <= raioEm(c, Math.atan2(dy, dx)) + (ruido(x, y) - 0.5) * 2.2)
                    escrever(grade, x, y, ".");
            }
        // bolsões na beirada
        for (let b = inteiro(rng, 1, 3); b > 0; b--) {
            const ang = rng() * Math.PI * 2;
            const d = raioEm(c, ang) * 0.95;
            cavarCirculo(c.x + Math.cos(ang) * d, c.y + Math.sin(ang) * d * c.achat, c.r * (0.25 + rng() * 0.2));
        }
    }
    // túneis: árvore mínima entre câmaras (+ um laço às vezes), sinuosos, largura 2–3
    const ligar = (a, b) => {
        const passos = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 2);
        const fase = rng() * Math.PI * 2;
        const amp = 1 + rng() * 2.5;
        const larg = 1 + rng() * 0.8;
        const nx = -(b.y - a.y) / Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
        const ny = (b.x - a.x) / Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
        for (let i = 0; i <= passos; i++) {
            const t = i / passos;
            const o = Math.sin(t * Math.PI * 2 + fase) * amp * Math.sin(t * Math.PI);
            cavarCirculo(a.x + (b.x - a.x) * t + nx * o, a.y + (b.y - a.y) * t + ny * o, larg + (ruido(i, 7) - 0.5));
        }
    };
    {
        const dentroArv = [0];
        while (dentroArv.length < camaras.length) {
            let melhor = null;
            for (const i of dentroArv)
                for (let j = 0; j < camaras.length; j++) {
                    if (dentroArv.includes(j))
                        continue;
                    const d = Math.hypot(camaras[i].x - camaras[j].x, camaras[i].y - camaras[j].y);
                    if (!melhor || d < melhor[2])
                        melhor = [i, j, d];
                }
            const [i, j] = melhor;
            ligar(camaras[i], camaras[j]);
            dentroArv.push(j);
        }
        if (camaras.length >= 3 && rng() < 0.5)
            ligar(camaras[0], camaras[camaras.length - 1]);
    }
    // bordas rugosas: perturba a beirada e suaviza pouco
    for (let it = 0; it < 2; it++) {
        const nova = criarGrade(L, A, "#");
        for (let y = 1; y < A - 1; y++)
            for (let x = 1; x < L - 1; x++) {
                let rocha = 0;
                for (const d of VIZINHOS8)
                    if (!andavel(ler(grade, x + d.x, y + d.y)))
                        rocha++;
                const atual = andavel(ler(grade, x, y));
                let abre = atual;
                if (rocha > 0 && rocha < 8 && rng() < 0.22)
                    abre = !atual;
                if (it === 1)
                    abre = rocha <= 3 || (atual && rocha <= 4);
                escrever(nova, x, y, abre ? "." : "#");
            }
        grade.celulas = nova.celulas;
    }
    unificarRegiao(grade, rng, Math.round(L * A * 0.01) + 6);
    // borda externa sempre rocha
    for (let x = 0; x < L; x++)
        escrever(grade, x, 0, "#"), escrever(grade, x, A - 1, "#");
    for (let y = 0; y < A; y++)
        escrever(grade, 0, y, "#"), escrever(grade, L - 1, y, "#");
    // garante uma única região (a borda pode ter partido algo)
    {
        const comps = componentes(grade, (x, y) => andavel(ler(grade, x, y))).sort((a, b) => b.length - a.length);
        for (const c of comps.slice(1))
            for (const p of c)
                escrever(grade, p.x, p.y, "#");
    }
    const abertas = [];
    for (let y = 0; y < A; y++)
        for (let x = 0; x < L; x++)
            if (andavel(ler(grade, x, y)))
                abertas.push({ x, y });
    const passa = (x, y) => andavel(ler(grade, x, y));
    // ── grutas: uma semente por câmara (casa aberta mais perto do centro) + crescimento ─
    const sementes = [];
    for (const c of camaras) {
        let melhor = null;
        for (const p of abertas)
            if (!melhor || Math.hypot(p.x - c.x, p.y - c.y) < Math.hypot(melhor.x - c.x, melhor.y - c.y))
                melhor = p;
        if (melhor && !sementes.some(s => Math.abs(s.x - melhor.x) + Math.abs(s.y - melhor.y) < 6))
            sementes.push(melhor);
    }
    if (!sementes.length)
        sementes.push(abertas[0]);
    // crescimento simultâneo (BFS multi-fonte) com dono por gruta
    const dono = new Int32Array(L * A).fill(-1);
    const fila = [];
    sementes.forEach((s, i) => {
        dono[s.y * L + s.x] = i;
        fila.push(s);
    });
    for (let i = 0; i < fila.length; i++) {
        const p = fila[i];
        const dp = dono[p.y * L + p.x];
        for (const d of shuffle(rng, VIZINHOS4)) {
            const x = p.x + d.x;
            const y = p.y + d.y;
            if (!passa(x, y) || dono[y * L + x] !== -1)
                continue;
            dono[y * L + x] = dp;
            fila.push({ x, y });
        }
    }
    // ordena grutas pela posição da semente (leitura)
    const ordem = sementes.map((s, i) => ({ s, i })).sort((a, b) => a.s.y - b.s.y || a.s.x - b.s.x);
    const novoId = new Map(ordem.map((o, j) => [o.i, j]));
    const casasGruta = sementes.map(() => []);
    for (const c of abertas)
        casasGruta[novoId.get(dono[c.y * L + c.x])].push(c);
    const grutas = casasGruta.map((casas, j) => ({ id: `g${j + 1}`, nome: `Gruta ${j + 1}`, tipo: "gruta", casas }));
    const grutaDe = (x, y) => {
        const d = dono[y * L + x];
        return d === -1 ? -1 : novoId.get(d);
    };
    // distância até a rocha (para achar espaço livre)
    const rochas = [];
    for (let y = 0; y < A; y++)
        for (let x = 0; x < L; x++)
            if (!passa(x, y))
                rochas.push({ x, y });
    const ate = distancias(grade, rochas, () => true);
    const folga = (x, y) => ate[y * L + x] - 1;
    // ── água ──────────────────────────────────────────────────────────────
    const temAgua = op.tema === "agua" || rng() < 0.6;
    if (temAgua) {
        const poças = inteiro(rng, 1, tamanho === "grande" ? 3 : 2);
        for (let i = 0; i < poças; i++) {
            const amplas = abertas.filter(c => folga(c.x, c.y) >= 2);
            if (!amplas.length)
                break;
            const centro = pick(rng, amplas);
            const rx = 1.5 + rng() * (tamanho === "pequeno" ? 2 : 3.5);
            const ry = 1.2 + rng() * 2.5;
            for (const c of abertas) {
                const dd = Math.hypot((c.x - centro.x) / rx, (c.y - centro.y) / ry) + (ruido(c.x * 3, c.y * 3) - 0.5) * 0.6;
                if (dd < 1)
                    escrever(grade, c.x, c.y, dd < 0.55 && rx > 2.5 && ry > 2 ? "W" : "~");
            }
        }
        // água funda não pode partir a caverna: se partir, vira rasa
        const vivas = abertas.filter(c => passa(c.x, c.y));
        const alc = distancias(grade, [vivas[0]], passa);
        if (vivas.some(c => alc[c.y * L + c.x] === -1))
            for (const c of abertas)
                if (ler(grade, c.x, c.y) === "W")
                    escrever(grade, c.x, c.y, "~");
    }
    // toda gruta precisa de chão andável
    for (const g of grutas)
        if (!g.casas.some(c => passa(c.x, c.y)))
            for (const c of g.casas)
                if (ler(grade, c.x, c.y) === "W")
                    escrever(grade, c.x, c.y, "~");
    // ── entulho junto às paredes ──────────────────────────────────────────
    const beirada = abertas.filter(c => folga(c.x, c.y) === 0 && ler(grade, c.x, c.y) === ".");
    for (const c of shuffle(rng, beirada).slice(0, Math.round(beirada.length * 0.06)))
        for (const d of [{ x: 0, y: 0 }, ...VIZINHOS4])
            if (ler(grade, c.x + d.x, c.y + d.y) === "." && rng() < 0.55)
                escrever(grade, c.x + d.x, c.y + d.y, "D");
    // ── objetos ───────────────────────────────────────────────────────────
    const col = new Coletor(rng);
    const ocupada = new Set();
    const livre = (x, y) => ler(grade, x, y) === "." && !ocupada.has(`${x},${y}`);
    const area = (x, y) => grutas[grutaDe(x, y)].id;
    // acampamento: na gruta com o ponto de maior folga
    const acampar = op.tema === "acampamento" || rng() < 0.5;
    if (acampar) {
        const lugares = abertas.filter(c => folga(c.x, c.y) >= 2 && livre(c.x, c.y) &&
            VIZINHOS8.every(d => livre(c.x + d.x, c.y + d.y)));
        if (lugares.length) {
            const f = pick(rng, lugares);
            const g = grutas[grutaDe(f.x, f.y)];
            g.funcao = "acampamento";
            col.objeto("fogueira", { x: f.x + 0.5, y: f.y + 0.5 }, { w: 0.9, h: 0.9 }, g.id, { cobertura: "H" });
            col.luz({ x: f.x + 0.5, y: f.y + 0.5 }, 5.5, "fogo");
            ocupada.add(`${f.x},${f.y}`);
            const ao = shuffle(rng, VIZINHOS8.map(d => ({ x: f.x + d.x, y: f.y + d.y })));
            const coisas = ["saco_de_dormir", "saco_de_dormir", "caixote", "tronco"];
            for (const [i, c] of ao.slice(0, inteiro(rng, 2, 4)).entries()) {
                const tipo = coisas[i];
                ocupada.add(`${c.x},${c.y}`);
                const ang = (Math.atan2(c.y - f.y, c.x - f.x) * 180) / Math.PI + 90;
                if (tipo === "saco_de_dormir")
                    col.objeto(tipo, { x: c.x + 0.5, y: c.y + 0.5 }, { w: 0.7, h: 1.6 }, g.id, { rotacao: ang });
                else if (tipo === "tronco")
                    col.objeto(tipo, { x: c.x + 0.5, y: c.y + 0.5 }, { w: 1.6, h: 0.5 }, g.id, { rotacao: ang + 90, cobertura: "H" });
                else
                    col.objeto(tipo, { x: c.x + 0.5, y: c.y + 0.5 }, { w: 0.8, h: 0.8 }, g.id, { cobertura: "H" });
            }
        }
    }
    // estalagmites e pedras encostadas nas paredes; cogumelos em cantos úmidos; ossos soltos
    const nBeira = Math.round(abertas.length / 35);
    for (const c of shuffle(rng, abertas.filter(c => folga(c.x, c.y) === 0 && livre(c.x, c.y))).slice(0, nBeira)) {
        ocupada.add(`${c.x},${c.y}`);
        const tipo = pick(rng, ["estalagmite", "estalagmite", "pedra", "cogumelos"]);
        const t = tipo === "pedra" ? 0.5 + rng() * 0.5 : tipo === "cogumelos" ? 0.6 : 0.5 + rng() * 0.4;
        col.objeto(tipo, { x: c.x + 0.2 + rng() * 0.6, y: c.y + 0.2 + rng() * 0.6 }, { w: t, h: t }, area(c.x, c.y), {
            rotacao: inteiro(rng, 0, 359),
            ...(tipo === "estalagmite" ? { cobertura: "Q" } : tipo === "pedra" ? { cobertura: "H" } : {}),
        });
    }
    // rochas grandes no meio (cobertura)
    const nRochas = inteiro(rng, 1, Math.max(1, Math.round(abertas.length / 180)));
    for (const c of shuffle(rng, abertas.filter(c => folga(c.x, c.y) >= 2 && livre(c.x, c.y) && livre(c.x + 1, c.y) && livre(c.x, c.y + 1) && livre(c.x + 1, c.y + 1))).slice(0, nRochas)) {
        if (!livre(c.x, c.y))
            continue;
        const t = 1.3 + rng() * 0.6;
        for (const d of [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }])
            ocupada.add(`${c.x + d.x},${c.y + d.y}`);
        col.objeto("rocha", { x: c.x + 1, y: c.y + 1 }, { w: t, h: t * (0.7 + rng() * 0.3) }, area(c.x, c.y), { rotacao: inteiro(rng, 0, 359), cobertura: t > 1.6 ? "T" : "Q" });
    }
    for (const c of shuffle(rng, abertas.filter(c => livre(c.x, c.y))).slice(0, inteiro(rng, 1, 3 + nGrutas))) {
        ocupada.add(`${c.x},${c.y}`);
        col.objeto(pick(rng, ["ossos", "ossos", "cogumelos"]), { x: c.x + 0.2 + rng() * 0.6, y: c.y + 0.2 + rng() * 0.6 }, { w: 0.6, h: 0.6 }, area(c.x, c.y), { rotacao: inteiro(rng, 0, 359) });
    }
    return {
        versao: 2,
        cenario: "caverna",
        semente: op.semente,
        largura: L,
        altura: A,
        terreno: paraLinhas(grade),
        paredes: [],
        portas: [],
        areas: grutas,
        objetos: col.objetos,
        luzes: col.luzes,
    };
}
