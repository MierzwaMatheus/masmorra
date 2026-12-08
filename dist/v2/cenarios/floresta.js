/**
 * Floresta v2: mata fechada "#" em volta, clareiras com contorno irregular (lóbulos + ruído), trilha "="
 * ligando as clareiras e saindo do mapa, riacho "~" opcional, muitas árvores (mata e bosques dentro da
 * clareira), arbustos, troncos caídos, tocos, pedras e acampamento opcional.
 *
 * Áreas: cada clareira é `tipo: "clareira"`; cada trecho de trilha fora das clareiras é `tipo: "trilha"` com
 * `pai` = clareira de menor índice que ele toca (revelada junto, como o corredor da masmorra).
 * Árvores da mata têm `area: null`; as de dentro da clareira têm cobertura (Q ou T).
 */
import { inteiro, pick, seededRandom, shuffle } from "../../rng.js";
import { Coletor, Heap, LADO_POR_TAMANHO, VIZINHOS4, VIZINHOS8, componentes, criarGrade, distancias, escrever, ler, paraLinhas, } from "../base.js";
import { ruidoSuave } from "./caverna.js";
const CLAREIRAS_PADRAO = { pequeno: [1, 2], medio: [2, 3], grande: [3, 5] };
export function gerarFloresta(op) {
    const tamanho = op.tamanho ?? "medio";
    const rng = seededRandom(`floresta:${op.semente}:${tamanho}`);
    const L = LADO_POR_TAMANHO[tamanho];
    const A = Math.round(L * 0.75);
    const [cmin, cmax] = CLAREIRAS_PADRAO[tamanho];
    const nClar = Math.max(1, Math.min(6, op.quantidade ?? inteiro(rng, cmin, cmax)));
    const idx = (x, y) => y * L + x;
    const acampar = op.tema === "acampamento" || rng() < 0.4;
    // ── clareiras: lóbulos espalhados com ruído no raio ────────────────────
    const ruido = ruidoSuave(rng, L, A, Math.max(4, L / 10));
    const ruidoFino = ruidoSuave(rng, L, A, Math.max(2, L / 22));
    const centros = [];
    const escala = Math.sqrt((L * A) / nClar);
    for (let i = 0, t = 0; centros.length < nClar && t < 200; t++) {
        const rx = escala * (0.3 + rng() * 0.12);
        const ry = escala * (0.26 + rng() * 0.12);
        const c = { x: 3 + rx + rng() * Math.max(1, L - 6 - 2 * rx), y: 3 + ry + rng() * Math.max(1, A - 6 - 2 * ry), rx, ry };
        if (centros.some(o => Math.hypot((o.x - c.x) / (o.rx + c.rx), (o.y - c.y) / (o.ry + c.ry)) < 0.95))
            continue;
        centros.push(c);
        i++;
    }
    const lobulos = centros.flatMap(c => {
        const extra = inteiro(rng, 1, 3);
        const l = [c];
        for (let i = 0; i < extra; i++) {
            const ang = rng() * Math.PI * 2;
            l.push({ x: c.x + Math.cos(ang) * c.rx * 0.6, y: c.y + Math.sin(ang) * c.ry * 0.6, rx: c.rx * (0.45 + rng() * 0.25), ry: c.ry * (0.45 + rng() * 0.25) });
        }
        return l;
    });
    const grade = criarGrade(L, A, "#");
    for (let y = 2; y < A - 2; y++)
        for (let x = 2; x < L - 2; x++) {
            let v = 0;
            for (const l of lobulos)
                v = Math.max(v, 1 - Math.hypot((x + 0.5 - l.x) / l.rx, (y + 0.5 - l.y) / l.ry));
            if (v + (ruido(x, y) - 0.5) * 0.55 + (ruidoFino(x, y) - 0.5) * 0.25 > 0.05)
                escrever(grade, x, y, ".");
        }
    // tapa clareiras minúsculas
    for (const c of componentes(grade, (x, y) => ler(grade, x, y) !== "#"))
        if (c.length < Math.max(24, Math.round(L * A * 0.015)))
            for (const p of c)
                escrever(grade, p.x, p.y, "#");
    let clareiras = componentes(grade, (x, y) => ler(grade, x, y) !== "#").sort((a, b) => b.length - a.length);
    if (clareiras.length === 0) {
        // garantia: uma clareira elíptica no meio
        for (let y = 0; y < A; y++)
            for (let x = 0; x < L; x++)
                if (Math.hypot((x - L / 2) / (L / 4), (y - A / 2) / (A / 4)) < 1)
                    escrever(grade, x, y, ".");
        clareiras = componentes(grade, (x, y) => ler(grade, x, y) !== "#");
    }
    // ordem de leitura pelo centro
    const centroDe = (c) => ({ x: c.reduce((s, p) => s + p.x, 0) / c.length, y: c.reduce((s, p) => s + p.y, 0) / c.length });
    clareiras.sort((a, b) => {
        const ca = centroDe(a);
        const cb = centroDe(b);
        return Math.floor(ca.y / (A / 3)) - Math.floor(cb.y / (A / 3)) || ca.x - cb.x;
    });
    const donoClar = new Int32Array(L * A).fill(-1);
    clareiras.forEach((c, i) => c.forEach(p => (donoClar[idx(p.x, p.y)] = i)));
    // ── trilha: liga clareiras em cadeia (árvore mínima) e sai pela borda ─
    const ruidoTrilha = Float32Array.from({ length: L * A }, () => rng());
    const trilha = new Uint8Array(L * A);
    const cavarTrilha = (de, alvo) => {
        const dist = new Float64Array(L * A).fill(Infinity);
        const veio = new Int32Array(L * A).fill(-1);
        const heap = new Heap();
        for (const p of de) {
            dist[idx(p.x, p.y)] = 0;
            heap.push(0, idx(p.x, p.y));
        }
        let fim = -1;
        while (heap.tamanho) {
            const { p, v: k } = heap.pop();
            if (p > dist[k])
                continue;
            const x = k % L;
            const y = Math.floor(k / L);
            if (alvo(x, y)) {
                fim = k;
                break;
            }
            for (const d of VIZINHOS4) {
                const nx = x + d.x;
                const ny = y + d.y;
                if (nx < 0 || ny < 0 || nx >= L || ny >= A)
                    continue;
                const nk = idx(nx, ny);
                const base = trilha[nk] ? 0.3 : ler(grade, nx, ny) === "#" ? 1.4 + ruidoTrilha[nk] * 2.2 : 0.8 + ruidoTrilha[nk] * 0.8;
                const c = p + base;
                if (c < dist[nk]) {
                    dist[nk] = c;
                    veio[nk] = k;
                    heap.push(c, nk);
                }
            }
        }
        for (let k = fim; k !== -1; k = veio[k])
            trilha[k] = 1;
    };
    const ccs = clareiras.map(centroDe);
    const ponto = (i) => {
        const c = clareiras[i];
        const m = ccs[i];
        return c.reduce((b, p) => (Math.hypot(p.x - m.x, p.y - m.y) < Math.hypot(b.x - m.x, b.y - m.y) ? p : b), c[0]);
    };
    const ligado = [0];
    while (ligado.length < clareiras.length) {
        let melhor = null;
        for (const a of ligado)
            for (let b = 0; b < clareiras.length; b++) {
                if (ligado.includes(b))
                    continue;
                const d = Math.hypot(ccs[a].x - ccs[b].x, ccs[a].y - ccs[b].y);
                if (!melhor || d < melhor[2])
                    melhor = [a, b, d];
            }
        const [a, b] = melhor;
        const alvoB = ponto(b);
        cavarTrilha([ponto(a)], (x, y) => x === alvoB.x && y === alvoB.y);
        ligado.push(b);
    }
    // saídas pela borda (1, ou 2 no grande)
    const saidas = tamanho === "grande" ? 2 : 1;
    const lados = shuffle(rng, ["n", "s", "l", "o"]).slice(0, saidas);
    for (const lado of lados) {
        const origem = ponto(inteiro(rng, 0, clareiras.length - 1));
        cavarTrilha([origem], (x, y) => (lado === "n" ? y === 0 : lado === "s" ? y === A - 1 : lado === "o" ? x === 0 : x === L - 1));
    }
    // alarga a trilha na mata (2 casas) em parte do caminho para não ficar um fio
    const larg = [];
    for (let k = 0; k < L * A; k++)
        if (trilha[k] && ruido((k % L) * 2, Math.floor(k / L) * 2) > 0.62)
            larg.push(k);
    for (const k of larg) {
        const x = k % L;
        const y = Math.floor(k / L);
        const d = pick(rng, [{ x: 1, y: 0 }, { x: 0, y: 1 }]);
        if (x + d.x < L && y + d.y < A)
            trilha[idx(x + d.x, y + d.y)] = 1;
    }
    for (let k = 0; k < L * A; k++)
        if (trilha[k])
            escrever(grade, k % L, Math.floor(k / L), "=");
    // ── riacho opcional: atravessa o mapa de um lado ao outro ─────────────
    const riacho = op.tema === "rio" || rng() < 0.35;
    if (riacho) {
        const vertical = rng() < 0.5;
        const comp = vertical ? A : L;
        const outro = vertical ? L : A;
        let pos = outro * (0.25 + rng() * 0.5);
        const largura = rng() < 0.4 ? 2 : 1;
        let deriva = 0;
        for (let t = 0; t < comp; t++) {
            deriva = Math.max(-0.8, Math.min(0.8, deriva + (rng() - 0.5) * 0.6));
            pos = Math.max(2, Math.min(outro - 3, pos + deriva));
            const base = Math.round(pos);
            for (let w = 0; w < largura + (rng() < 0.2 ? 1 : 0); w++) {
                const x = vertical ? base + w : t;
                const y = vertical ? t : base + w;
                if (ler(grade, x, y) !== "=")
                    escrever(grade, x, y, "~");
            }
        }
    }
    // ── áreas: clareiras (sem casas de trilha da mata) e trechos de trilha ─
    const ehClareira = (x, y) => donoClar[idx(x, y)] !== -1;
    const areas = clareiras.map((c, i) => ({
        id: `a${i + 1}`,
        nome: `Clareira ${i + 1}`,
        tipo: "clareira",
        casas: [...c],
    }));
    const trechos = componentes(grade, (x, y) => ler(grade, x, y) === "=" && !ehClareira(x, y));
    const areaDe = new Int32Array(L * A).fill(-1);
    clareiras.forEach((c, i) => c.forEach(p => (areaDe[idx(p.x, p.y)] = i)));
    for (const t of trechos) {
        let pai = Infinity;
        for (const p of t)
            for (const d of VIZINHOS4) {
                const v = { x: p.x + d.x, y: p.y + d.y };
                if (v.x >= 0 && v.y >= 0 && v.x < L && v.y < A && donoClar[idx(v.x, v.y)] !== -1)
                    pai = Math.min(pai, donoClar[idx(v.x, v.y)]);
            }
        const id = `t${areas.length - clareiras.length + 1}`;
        const area = { id, nome: `Trilha ${areas.length - clareiras.length + 1}`, tipo: "trilha", casas: t };
        if (pai !== Infinity)
            area.pai = `a${pai + 1}`;
        for (const p of t)
            areaDe[idx(p.x, p.y)] = areas.length;
        areas.push(area);
    }
    const idArea = (x, y) => {
        if (x < 0 || y < 0 || x >= L || y >= A)
            return null;
        const a = areaDe[idx(x, y)];
        return a === -1 ? null : areas[a].id;
    };
    // ── objetos ───────────────────────────────────────────────────────────
    const col = new Coletor(rng);
    const mata = [];
    for (let y = 0; y < A; y++)
        for (let x = 0; x < L; x++)
            if (ler(grade, x, y) === "#")
                mata.push({ x, y });
    const ateMata = distancias(grade, mata, () => true);
    const folga = (x, y) => ateMata[idx(x, y)] - 1; // 0 = encosta na mata
    const ocupados = []; // objetos de clareira (sem sobreposição)
    const cabe = (x, y, r) => ocupados.every(o => Math.hypot(o.x - x, o.y - y) >= o.r + r);
    const naoTrilha = (x, y, r) => {
        for (let yy = Math.floor(y - r); yy <= Math.floor(y + r); yy++)
            for (let xx = Math.floor(x - r); xx <= Math.floor(x + r); xx++) {
                const t = ler(grade, xx, yy);
                if (t === "=" || t === "~")
                    return false;
            }
        return true;
    };
    // acampamento na maior clareira
    if (acampar) {
        const maior = clareiras.reduce((m, c, i) => (c.length > clareiras[m].length ? i : m), 0);
        const lugares = clareiras[maior].filter(p => folga(p.x, p.y) >= 3 && naoTrilha(p.x + 0.5, p.y + 0.5, 1.5));
        if (lugares.length) {
            const f = pick(rng, lugares);
            const a = areas[maior];
            a.funcao = "acampamento";
            const fx = f.x + 0.5;
            const fy = f.y + 0.5;
            col.objeto("fogueira", { x: fx, y: fy }, { w: 0.9, h: 0.9 }, a.id, { cobertura: "H" });
            col.luz({ x: fx, y: fy }, 6, "fogo");
            ocupados.push({ x: fx, y: fy, r: 0.6 });
            const ang = rng() * Math.PI * 2;
            const bx = fx + Math.cos(ang) * 2.4;
            const by = fy + Math.sin(ang) * 2.4;
            col.objeto("barraca", { x: bx, y: by }, { w: 2, h: 2 }, a.id, { rotacao: Math.round(((ang * 180) / Math.PI + 90) % 360), cobertura: "T" });
            ocupados.push({ x: bx, y: by, r: 1.2 });
            const ang2 = ang + Math.PI * (0.6 + rng() * 0.8);
            const tx = fx + Math.cos(ang2) * 1.5;
            const ty = fy + Math.sin(ang2) * 1.5;
            col.objeto("tronco", { x: tx, y: ty }, { w: 2, h: 0.6 }, a.id, { rotacao: Math.round(((ang2 * 180) / Math.PI + 90) % 360), cobertura: "H" });
            ocupados.push({ x: tx, y: ty, r: 1 });
            if (rng() < 0.7) {
                const ang3 = ang + Math.PI * (1.4 + rng() * 0.3);
                const cx = fx + Math.cos(ang3) * 1.8;
                const cy = fy + Math.sin(ang3) * 1.8;
                col.objeto("caixote", { x: cx, y: cy }, { w: 0.8, h: 0.8 }, a.id, { rotacao: inteiro(rng, 0, 40), cobertura: "H" });
                ocupados.push({ x: cx, y: cy, r: 0.5 });
            }
        }
    }
    // bosques e árvores soltas dentro das clareiras
    for (const [i, c] of clareiras.entries()) {
        const a = areas[i];
        const nBosques = Math.round(c.length / 90) + (c.length > 40 ? inteiro(rng, 0, 1) : 0);
        const meio = c.filter(p => folga(p.x, p.y) >= 3);
        for (let b = 0; b < nBosques && meio.length; b++) {
            const centro = pick(rng, meio);
            const qtd = inteiro(rng, 3, 7);
            for (let t = 0; t < qtd * 4 && qtd > 0; t++) {
                const s = pick(rng, [1, 1.5, 2, 2, 2.5, 3]);
                const x = centro.x + 0.5 + (rng() - 0.5) * 4;
                const y = centro.y + 0.5 + (rng() - 0.5) * 4;
                const r = s / 2;
                if (idArea(Math.floor(x), Math.floor(y)) !== a.id || folga(Math.floor(x), Math.floor(y)) < 1 || !naoTrilha(x, y, r * 0.6))
                    continue;
                // árvores do bosque podem se sobrepor entre si, mas não a outros objetos
                if (!ocupados.filter(o => !("bosque" in o)).every(o => Math.hypot(o.x - x, o.y - y) >= o.r + r * 0.7))
                    continue;
                col.objeto("arvore", { x, y }, { w: s, h: s }, a.id, { rotacao: inteiro(rng, 0, 359), cobertura: s >= 2 ? "T" : "Q" });
                ocupados.push(Object.assign({ x, y, r: r * 0.5 }, { bosque: true }));
            }
        }
        const soltas = inteiro(rng, 1, Math.max(1, Math.round(c.length / 60)));
        for (const p of shuffle(rng, c.filter(p => folga(p.x, p.y) >= 1)).slice(0, soltas * 3)) {
            if (col.objetos.filter(o => o.tipo === "arvore" && o.area === a.id).length > nBosques * 7 + soltas)
                break;
            const s = pick(rng, [1, 1.5, 2]);
            const x = p.x + 0.5;
            const y = p.y + 0.5;
            if (!cabe(x, y, s / 2) || !naoTrilha(x, y, s / 2))
                continue;
            col.objeto("arvore", { x, y }, { w: s, h: s }, a.id, { rotacao: inteiro(rng, 0, 359), cobertura: s >= 2 ? "T" : "Q" });
            ocupados.push({ x, y, r: s / 2 });
        }
        // arbustos (beirada), troncos, tocos, pedras
        const beira = shuffle(rng, c.filter(p => folga(p.x, p.y) === 0));
        for (const p of beira.slice(0, Math.round(beira.length * 0.12))) {
            const x = p.x + 0.2 + rng() * 0.6;
            const y = p.y + 0.2 + rng() * 0.6;
            const s = 0.8 + rng() * 0.6;
            if (idArea(Math.floor(x), Math.floor(y)) !== a.id || !cabe(x, y, s / 2) || !naoTrilha(x, y, 0.3))
                continue;
            col.objeto("arbusto", { x, y }, { w: s, h: s }, a.id, { rotacao: inteiro(rng, 0, 359), cobertura: "H" });
            ocupados.push({ x, y, r: s / 2 });
        }
        const coisas = [];
        for (let k = 0; k < inteiro(rng, 0, 2) + (c.length > 120 ? 1 : 0); k++)
            coisas.push(["tronco", 2 + rng() * 1.2, 0.6, "H"]);
        for (let k = 0; k < inteiro(rng, 0, 3); k++)
            coisas.push(["toco", 0.6, 0.6, undefined]);
        for (let k = 0; k < inteiro(rng, 0, 2); k++) {
            const s = 1.2 + rng() * 1.3;
            coisas.push(["rocha", s, s * (0.65 + rng() * 0.35), s > 1.8 ? "T" : "Q"]);
        }
        for (let k = 0; k < inteiro(rng, 1, 3); k++)
            coisas.push(["pedra", 0.4 + rng() * 0.3, 0.4, undefined]);
        for (const [tipo, w, h, cob] of coisas)
            for (let t = 0; t < 20; t++) {
                const p = pick(rng, c);
                const x = p.x + 0.5 + (rng() - 0.5) * 0.4;
                const y = p.y + 0.5 + (rng() - 0.5) * 0.4;
                const r = Math.max(w, h) / 2;
                if (idArea(Math.floor(x), Math.floor(y)) !== a.id || folga(p.x, p.y) < (tipo === "tronco" ? 1 : 0) || !cabe(x, y, r) || !naoTrilha(x, y, r * 0.8))
                    continue;
                col.objeto(tipo, { x, y }, { w, h }, a.id, { rotacao: inteiro(rng, 0, 359), ...(cob ? { cobertura: cob } : {}) });
                ocupados.push({ x, y, r });
                break;
            }
    }
    // árvores da mata: amostragem densa sobre "#", sobrepostas, sem cobrir trilha/riacho
    const arvoresMata = [];
    for (const p of shuffle(rng, mata)) {
        const s = pick(rng, [1.5, 2, 2, 2.5, 3, 3]);
        const x = p.x + 0.2 + rng() * 0.6;
        const y = p.y + 0.2 + rng() * 0.6;
        const r = s / 2;
        if (!arvoresMata.every(o => Math.hypot(o.x - x, o.y - y) >= (o.r + r) * 0.62))
            continue;
        let cobre = false;
        for (const d of VIZINHOS8) {
            const t = ler(grade, Math.floor(x + d.x * r * 0.7), Math.floor(y + d.y * r * 0.7));
            if (t === "=" || t === "~")
                cobre = true;
        }
        if (cobre)
            continue;
        arvoresMata.push({ x, y, r });
        col.objeto("arvore", { x, y }, { w: s, h: s }, null, { rotacao: inteiro(rng, 0, 359) });
    }
    return {
        versao: 2,
        cenario: "floresta",
        semente: op.semente,
        largura: L,
        altura: A,
        terreno: paraLinhas(grade),
        paredes: [],
        portas: [],
        areas,
        objetos: col.objetos,
        luzes: col.luzes,
    };
}
