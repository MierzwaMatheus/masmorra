/**
 * Masmorra v2: salas de formatos variados (retângulo, L, T, chanfrada) cavadas na rocha, ligadas por
 * corredores com curvas (Dijkstra com ruído e custo de curva), laços extras, becos sem saída, portas nas
 * bordas (comuns, arcos e secretas), escada de entrada e mobília por função de sala.
 *
 * Revelação: cada trecho de corredor é uma área própria `tipo: "corredor"` com `pai` = id da sala de menor
 * índice em que ele tem porta (ou, sem porta, a de menor índice entre as salas que a ligação une). O Códice
 * revela o corredor junto com a sala-mãe; `pai` aqui é "revelado junto com", não "está dentro de".
 */
import { inteiro, pick, seededRandom, shuffle } from "../../rng.js";
import { Coletor, Heap, LADO_POR_TAMANHO, Mobiliador, VIZINHOS4, bordaEntre, chave, chaveBorda, contornoDeArea, criarGrade, deslocarParaParede, escrever, ordenarBordas, paraLinhas, } from "../base.js";
const SALAS_PADRAO = { pequeno: 6, medio: 10, grande: 20 };
const SALAS_MAX = { pequeno: 8, medio: 15, grande: 30 };
const LADO_SALA = { pequeno: [4, 7], medio: [4, 9], grande: [4, 11] };
/** Forma de sala relativa à origem, já orientada. */
function gerarForma(rng, tamanho) {
    const [min, max] = LADO_SALA[tamanho];
    const salao = rng() < 0.12 ? 3 : 0;
    let w = inteiro(rng, min, max) + salao;
    let h = inteiro(rng, min, Math.max(min, max - 2)) + salao;
    const tipo = rng();
    let grade = Array.from({ length: h }, () => new Array(w).fill(true));
    if (tipo < 0.22 && w >= 5 && h >= 5) {
        // L: tira um canto
        const cw = inteiro(rng, 2, w - 3);
        const ch = inteiro(rng, 2, h - 3);
        for (let y = 0; y < ch; y++)
            for (let x = w - cw; x < w; x++)
                grade[y][x] = false;
    }
    else if (tipo < 0.38 && w >= 6 && h >= 5) {
        // T: barra em cima e haste centrada
        const tb = inteiro(rng, 2, Math.min(3, h - 3));
        const ws = inteiro(rng, 2, Math.max(2, Math.min(4, w - 4)));
        const s0 = Math.floor((w - ws) / 2);
        for (let y = tb; y < h; y++)
            for (let x = 0; x < w; x++)
                grade[y][x] = x >= s0 && x < s0 + ws;
    }
    else if (tipo < 0.5 && w >= 5 && h >= 5) {
        // chanfrada: cantos cortados
        const c = w >= 7 && h >= 7 && rng() < 0.5 ? 2 : 1;
        for (let y = 0; y < h; y++)
            for (let x = 0; x < w; x++) {
                const dx = Math.min(x, w - 1 - x);
                const dy = Math.min(y, h - 1 - y);
                if (dx + dy < c)
                    grade[y][x] = false;
            }
    }
    // orientação: espelhos e transposição
    if (rng() < 0.5)
        grade = grade.map(l => [...l].reverse());
    if (rng() < 0.5)
        grade = [...grade].reverse();
    if (rng() < 0.5) {
        grade = Array.from({ length: w }, (_, y) => Array.from({ length: h }, (_, x) => grade[x][y]));
        [w, h] = [h, w];
    }
    const casas = [];
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++)
            if (grade[y][x])
                casas.push({ x, y });
    return { casas, w, h };
}
export function gerarMasmorra(op) {
    const tamanho = op.tamanho ?? "medio";
    const rng = seededRandom(`masmorra:${op.semente}:${tamanho}`);
    const L = LADO_POR_TAMANHO[tamanho];
    const A = Math.round(L * 0.8);
    const alvo = Math.max(2, Math.min(SALAS_MAX[tamanho], op.quantidade ?? SALAS_PADRAO[tamanho]));
    const idx = (x, y) => y * L + x;
    // ── salas ──────────────────────────────────────────────────────────────
    const dono = new Int32Array(L * A).fill(-1);
    const reserva = new Uint8Array(L * A);
    const brutas = [];
    // salas compactas: cada nova sala tenta várias posições e fica na mais próxima das já postas
    const folga = (a, b) => Math.max(a.x - (b.x + b.w), b.x - (a.x + a.w), a.y - (b.y + b.h), b.y - (a.y + a.h), 0);
    for (let t = 0; brutas.length < alvo && t < alvo * 12; t++) {
        const f = gerarForma(rng, tamanho);
        if (L - f.w - 2 < 2 || A - f.h - 2 < 2)
            continue;
        let melhor = null;
        for (let k = 0; k < 40; k++) {
            const x0 = brutas.length === 0 ? inteiro(rng, Math.floor(L / 4), Math.max(Math.floor(L / 4), L - f.w - Math.floor(L / 4))) : inteiro(rng, 2, L - f.w - 2);
            const y0 = brutas.length === 0 ? inteiro(rng, Math.floor(A / 4), Math.max(Math.floor(A / 4), A - f.h - Math.floor(A / 4))) : inteiro(rng, 2, A - f.h - 2);
            if (f.casas.some(c => reserva[idx(c.x + x0, c.y + y0)]))
                continue;
            const caixa = { x: x0, y: y0, w: f.w, h: f.h };
            const meio = Math.hypot((x0 + f.w / 2 - L / 2) / L, (y0 + f.h / 2 - A / 2) / A);
            const nota = brutas.reduce((m, o) => Math.min(m, folga(caixa, o)), 99) + rng() * 3 + meio * 6;
            if (!melhor || nota < melhor.nota)
                melhor = { x0, y0, nota };
        }
        if (!melhor)
            continue;
        const { x0, y0 } = melhor;
        const casas = f.casas.map(c => ({ x: c.x + x0, y: c.y + y0 }));
        const gap = pick(rng, [1, 2, 2, 2, 3, 3, 4]);
        for (const c of casas)
            for (let dy = -gap; dy <= gap; dy++)
                for (let dx = -gap; dx <= gap; dx++) {
                    const x = c.x + dx;
                    const y = c.y + dy;
                    if (x >= 0 && y >= 0 && x < L && y < A)
                        reserva[idx(x, y)] = 1;
                }
        brutas.push({ casas, set: new Set(casas.map(chave)), x: x0, y: y0, w: f.w, h: f.h });
    }
    // ordem de leitura (de cima para baixo, da esquerda para a direita, em faixas)
    const faixa = Math.max(6, Math.round(A / 4));
    brutas.sort((a, b) => Math.floor((a.y + a.h / 2) / faixa) - Math.floor((b.y + b.h / 2) / faixa) || a.x - b.x || a.y - b.y);
    const salas = brutas.map((s, i) => ({ ...s, indice: i, id: `s${i + 1}`, funcao: "" }));
    for (const s of salas)
        for (const c of s.casas)
            dono[idx(c.x, c.y)] = s.indice;
    const n = salas.length;
    // ── ligações: árvore mínima + laços ───────────────────────────────────
    const centro = (s) => ({ x: s.x + s.w / 2, y: s.y + s.h / 2 });
    const pares = [];
    for (let a = 0; a < n; a++)
        for (let b = a + 1; b < n; b++) {
            const ca = centro(salas[a]);
            const cb = centro(salas[b]);
            pares.push({ a, b, d: Math.hypot(ca.x - cb.x, ca.y - cb.y) });
        }
    pares.sort((p, q) => p.d - q.d || p.a - q.a || p.b - q.b);
    const raiz = Array.from({ length: n }, (_, i) => i);
    const achar = (i) => (raiz[i] === i ? i : (raiz[i] = achar(raiz[i])));
    const adj = Array.from({ length: n }, () => []);
    const ligacoes = [];
    const resto = [];
    for (const p of pares) {
        const ra = achar(p.a);
        const rb = achar(p.b);
        if (ra === rb) {
            resto.push(p);
            continue;
        }
        raiz[ra] = rb;
        ligacoes.push({ a: p.a, b: p.b, laco: false });
        adj[p.a].push(p.b);
        adj[p.b].push(p.a);
    }
    const saltos = (de) => {
        const d = new Array(n).fill(-1);
        d[de] = 0;
        const fila = [de];
        for (let i = 0; i < fila.length; i++)
            for (const v of adj[fila[i]])
                if (d[v] === -1)
                    (d[v] = d[fila[i]] + 1), fila.push(v);
        return d;
    };
    const maiorArvore = ligacoes.reduce((m, l) => Math.max(m, pares.find(p => p.a === Math.min(l.a, l.b) && p.b === Math.max(l.a, l.b))?.d ?? 0), 0);
    const lacos = n >= 4 ? Math.max(1, Math.round(n * 0.25)) : n === 3 ? (rng() < 0.5 ? 1 : 0) : 0;
    for (let feitos = 0, i = 0; feitos < lacos && i < resto.length; i++) {
        const p = resto[i];
        if (p.d > maiorArvore * 1.4)
            break;
        if ((saltos(p.a)[p.b] < 3 && n > 4) || rng() < 0.2)
            continue;
        ligacoes.push({ a: p.a, b: p.b, laco: true });
        adj[p.a].push(p.b);
        adj[p.b].push(p.a);
        feitos++;
    }
    // ── corredores (Dijkstra com ruído e custo de curva) ──────────────────
    const ruido = Float32Array.from({ length: L * A }, () => rng() * 0.9);
    const rotulo = new Int32Array(L * A).fill(-1); // índice do trecho que cavou a casa
    const rotuloLigacao = [];
    const portasBrutas = new Map();
    const portasDaSala = Array.from({ length: n }, () => []);
    const livreDeSala = (x, y) => x >= 1 && y >= 1 && x < L - 1 && y < A - 1 && dono[idx(x, y)] === -1;
    const adicionarPorta = (sala, casaSala, casaFora, laco) => {
        const borda = bordaEntre(casaSala, casaFora);
        const k = chaveBorda(borda);
        if (portasBrutas.has(k))
            return;
        portasBrutas.set(k, { borda, sala, casa: casaFora, laco });
        portasDaSala[sala].push(casaSala);
    };
    const vizinhaNaSala = (c, s) => VIZINHOS4.map(d => ({ x: c.x + d.x, y: c.y + d.y })).find(v => v.x >= 0 && v.y >= 0 && v.x < L && v.y < A && dono[idx(v.x, v.y)] === s);
    for (const lig of ligacoes) {
        const rot = rotuloLigacao.length;
        rotuloLigacao.push(lig);
        const curva = 1 + rng() * 2;
        const custoCasa = (x, y) => {
            const k = idx(x, y);
            if (rotulo[k] !== -1)
                return 0.45;
            let c = 1 + ruido[k];
            for (const d of VIZINHOS4) {
                const vx = x + d.x;
                const vy = y + d.y;
                if (vx < 0 || vy < 0 || vx >= L || vy >= A)
                    continue;
                const ds = dono[idx(vx, vy)];
                if (ds !== -1)
                    c += ds === lig.a || ds === lig.b ? 0.8 : 3;
                else if (rotulo[idx(vx, vy)] !== -1)
                    c += 1.2;
            }
            return c;
        };
        const dist = new Float64Array(L * A * 4).fill(Infinity);
        const veio = new Int32Array(L * A * 4).fill(-1);
        const heap = new Heap();
        const pertoDePorta = (c, s) => portasDaSala[s].some(p => Math.abs(p.x - c.x) + Math.abs(p.y - c.y) <= 2);
        for (const c of salas[lig.a].casas)
            VIZINHOS4.forEach((d, dir) => {
                const v = { x: c.x + d.x, y: c.y + d.y };
                if (!livreDeSala(v.x, v.y))
                    return;
                const ja = portasBrutas.has(chaveBorda(bordaEntre(c, v)));
                const custo = ja ? 0 : custoCasa(v.x, v.y) + (pertoDePorta(c, lig.a) ? 4 : 0);
                const s = idx(v.x, v.y) * 4 + dir;
                if (custo < dist[s]) {
                    dist[s] = custo;
                    heap.push(custo, s);
                }
            });
        let fim = -1;
        while (heap.tamanho) {
            const { p, v: s } = heap.pop();
            if (p > dist[s])
                continue;
            const k = s >> 2;
            const dir = s & 3;
            const x = k % L;
            const y = Math.floor(k / L);
            if (vizinhaNaSala({ x, y }, lig.b)) {
                fim = s;
                break;
            }
            VIZINHOS4.forEach((d, nd) => {
                const nx = x + d.x;
                const ny = y + d.y;
                if (!livreDeSala(nx, ny))
                    return;
                if (nd === ((dir + 2) & 3))
                    return;
                const ns = idx(nx, ny) * 4 + nd;
                const custo = p + custoCasa(nx, ny) + (nd !== dir ? curva : 0);
                if (custo < dist[ns]) {
                    dist[ns] = custo;
                    veio[ns] = s;
                    heap.push(custo, ns);
                }
            });
        }
        if (fim === -1)
            continue; // sem caminho (raro): a validação acusa se a sala ficar isolada
        const caminho = [];
        for (let s = fim; s !== -1; s = veio[s]) {
            const k = s >> 2;
            caminho.push({ x: k % L, y: Math.floor(k / L) });
        }
        caminho.reverse();
        for (const c of caminho)
            if (rotulo[idx(c.x, c.y)] === -1)
                rotulo[idx(c.x, c.y)] = rot;
        const ini = caminho[0];
        const fimC = caminho[caminho.length - 1];
        adicionarPorta(lig.a, vizinhaNaSala(ini, lig.a), ini, lig.laco);
        adicionarPorta(lig.b, vizinhaNaSala(fimC, lig.b), fimC, lig.laco);
    }
    // ── becos sem saída ───────────────────────────────────────────────────
    const becos = { pequeno: inteiro(rng, 1, 2), medio: inteiro(rng, 2, 3), grande: inteiro(rng, 3, 5) }[tamanho];
    const encostaSala = (x, y) => VIZINHOS4.some(d => dono[idx(x + d.x, y + d.y)] !== -1);
    for (let b = 0, t = 0; b < becos && t < becos * 15; t++) {
        const deSala = rng() < 0.3;
        let origem;
        let sala = -1;
        if (deSala) {
            sala = inteiro(rng, 0, n - 1);
            const opcoes = salas[sala].casas.flatMap(c => VIZINHOS4.map(d => ({ x: c.x + d.x, y: c.y + d.y })).filter(v => livreDeSala(v.x, v.y) && rotulo[idx(v.x, v.y)] === -1));
            if (!opcoes.length)
                continue;
            origem = pick(rng, opcoes);
        }
        else {
            const corr = [];
            for (let y = 0; y < A; y++)
                for (let x = 0; x < L; x++)
                    if (rotulo[idx(x, y)] !== -1)
                        corr.push({ x, y });
            if (!corr.length)
                break;
            origem = pick(rng, corr);
        }
        let dir = inteiro(rng, 0, 3);
        const comprimento = inteiro(rng, 3, 7);
        const virar = inteiro(rng, 2, comprimento);
        const passos = deSala ? [origem] : [];
        let atual = origem;
        for (let i = deSala ? 1 : 0; i < comprimento; i++) {
            if (i === virar)
                dir = (dir + (rng() < 0.5 ? 1 : 3)) & 3;
            const d = VIZINHOS4[dir];
            const prox = { x: atual.x + d.x, y: atual.y + d.y };
            if (!livreDeSala(prox.x, prox.y) || rotulo[idx(prox.x, prox.y)] !== -1 || encostaSala(prox.x, prox.y))
                break;
            const tocaOutro = VIZINHOS4.some(e => {
                const v = { x: prox.x + e.x, y: prox.y + e.y };
                if (v.x === atual.x && v.y === atual.y)
                    return false;
                return rotulo[idx(v.x, v.y)] !== -1 || passos.some(p => p.x === v.x && p.y === v.y);
            });
            if (tocaOutro)
                break;
            passos.push(prox);
            atual = prox;
        }
        if (passos.length < 2)
            continue;
        if (deSala) {
            if (encostaSalaOutra(passos, sala))
                continue;
            const rot = rotuloLigacao.length;
            rotuloLigacao.push({ a: sala, b: sala, laco: true });
            for (const p of passos)
                rotulo[idx(p.x, p.y)] = rot;
            adicionarPorta(sala, vizinhaNaSala(origem, sala), origem, true);
        }
        else {
            const rot = rotulo[idx(origem.x, origem.y)];
            for (const p of passos)
                rotulo[idx(p.x, p.y)] = rot;
        }
        b++;
    }
    function encostaSalaOutra(passos, sala) {
        return passos.some(p => VIZINHOS4.some(d => {
            const ds = dono[idx(p.x + d.x, p.y + d.y)];
            return ds !== -1 && ds !== sala;
        }));
    }
    // ── áreas de corredor: componentes de cada trecho ─────────────────────
    const areaDaCasa = new Map();
    for (const s of salas)
        for (const c of s.casas)
            areaDaCasa.set(idx(c.x, c.y), s.id);
    const corredores = [];
    const visto = new Uint8Array(L * A);
    for (let y = 0; y < A; y++)
        for (let x = 0; x < L; x++) {
            const k0 = idx(x, y);
            if (rotulo[k0] === -1 || visto[k0])
                continue;
            const rot = rotulo[k0];
            const casas = [];
            const fila = [{ x, y }];
            visto[k0] = 1;
            for (let i = 0; i < fila.length; i++) {
                const p = fila[i];
                casas.push(p);
                for (const d of VIZINHOS4) {
                    const q = { x: p.x + d.x, y: p.y + d.y };
                    if (q.x < 0 || q.y < 0 || q.x >= L || q.y >= A)
                        continue;
                    const kq = idx(q.x, q.y);
                    if (visto[kq] || rotulo[kq] !== rot)
                        continue;
                    visto[kq] = 1;
                    fila.push(q);
                }
            }
            casas.sort((a, b) => a.y - b.y || a.x - b.x);
            const id = `c${corredores.length + 1}`;
            for (const c of casas)
                areaDaCasa.set(idx(c.x, c.y), id);
            const lig = rotuloLigacao[rot];
            corredores.push({ id, nome: `Corredor ${corredores.length + 1}`, tipo: "corredor", pai: `s${Math.min(lig.a, lig.b) + 1}`, casas });
        }
    // pai = sala de menor índice com porta neste trecho
    const menorSalaComPorta = new Map();
    for (const p of portasBrutas.values()) {
        const id = areaDaCasa.get(idx(p.casa.x, p.casa.y));
        menorSalaComPorta.set(id, Math.min(menorSalaComPorta.get(id) ?? Infinity, p.sala));
    }
    for (const c of corredores) {
        const m = menorSalaComPorta.get(c.id);
        if (m !== undefined)
            c.pai = `s${m + 1}`;
    }
    // ── portas ────────────────────────────────────────────────────────────
    const brutasOrdenadas = [...portasBrutas.values()].sort((a, b) => a.borda.y - b.borda.y || a.borda.x - b.borda.x || (a.borda.lado < b.borda.lado ? -1 : 1));
    const secretas = Math.min(brutasOrdenadas.length, op.secretas ?? (tamanho === "grande" ? 2 : 1));
    const candidatasSecretas = [
        ...shuffle(rng, brutasOrdenadas.filter(p => p.laco)),
        ...shuffle(rng, brutasOrdenadas.filter(p => !p.laco && p.sala !== 0)),
        ...shuffle(rng, brutasOrdenadas.filter(p => !p.laco && p.sala === 0)),
    ];
    const ehSecreta = new Set(candidatasSecretas.slice(0, secretas));
    const portas = brutasOrdenadas.map((p, i) => ({
        id: `p${i + 1}`,
        borda: p.borda,
        areas: [`s${p.sala + 1}`, areaDaCasa.get(idx(p.casa.x, p.casa.y))],
        tipo: ehSecreta.has(p) ? "secreta" : rng() < 0.15 ? "arco" : "porta",
    }));
    // ── terreno e paredes ─────────────────────────────────────────────────
    const grade = criarGrade(L, A, "#");
    for (const k of areaDaCasa.keys())
        escrever(grade, k % L, Math.floor(k / L), ".");
    const abertas = new Set(portas.map(p => chaveBorda(p.borda)));
    const paredesVistas = new Set();
    const paredes = [];
    for (const area of [...salas.map(s => ({ casas: s.casas })), ...corredores])
        for (const b of contornoDeArea(area.casas)) {
            const k = chaveBorda(b);
            if (abertas.has(k) || paredesVistas.has(k))
                continue;
            // entre dois trechos de corredor: passagem aberta
            const [c1, c2] = b.lado === "n" ? [{ x: b.x, y: b.y - 1 }, { x: b.x, y: b.y }] : [{ x: b.x - 1, y: b.y }, { x: b.x, y: b.y }];
            const r1 = c1.x >= 0 && c1.y >= 0 && c1.x < L && c1.y < A ? rotulo[idx(c1.x, c1.y)] : -1;
            const r2_ = c2.x >= 0 && c2.y >= 0 && c2.x < L && c2.y < A ? rotulo[idx(c2.x, c2.y)] : -1;
            if (r1 !== -1 && r2_ !== -1)
                continue;
            paredesVistas.add(k);
            paredes.push(b);
        }
    // ── funções e mobília ─────────────────────────────────────────────────
    const col = new Coletor(rng);
    const graus = saltos(0);
    if (n > 0)
        salas[0].funcao = "entrada";
    if (n >= 4) {
        const longe = salas.slice(1).reduce((m, s) => (graus[s.indice] > graus[m.indice] ? s : m), salas[1]);
        longe.funcao = "tesouro";
    }
    const pool = op.tema === "cripta"
        ? ["cripta", "cripta", "cripta", "santuario", "deposito", "vazia", "guarda"]
        : ["guarda", "deposito", "cripta", "dormitorio", "santuario", "vazia", "guarda", "deposito", "dormitorio", "vazia"];
    let santuarios = 0;
    for (const s of salas) {
        if (s.funcao)
            continue;
        let f = pick(rng, pool);
        if (f === "santuario" && santuarios++ > 0)
            f = "guarda";
        s.funcao = f;
    }
    for (const s of salas)
        mobiliar(s);
    function mobiliar(s) {
        const reservadas = [];
        for (const p of portasDaSala[s.indice]) {
            reservadas.push(chave(p));
            for (const d of VIZINHOS4)
                reservadas.push(chave({ x: p.x + d.x, y: p.y + d.y }));
        }
        const m = new Mobiliador(s.casas, reservadas);
        const obj = (tipo, e, w, h, cobertura) => col.objeto(tipo, e.pos, { w, h }, s.id, { rotacao: e.rotacao, ...(cobertura ? { cobertura } : {}) });
        const varios = (q, f) => {
            for (let i = 0; i < q; i++)
                f();
        };
        const area = s.casas.length;
        switch (s.funcao) {
            case "entrada": {
                const e = m.colocar(rng, 1, 2, "parede");
                if (e)
                    obj("escada", e, 1, 2);
                varios(inteiro(rng, 0, 2), () => {
                    const c = m.colocar(rng, 1, 1, "parede");
                    if (c)
                        obj(pick(rng, ["caixote", "barril"]), c, 0.8, 0.8, "H");
                });
                break;
            }
            case "guarda": {
                const mesa = m.colocar(rng, 2, 1, "centro") ?? m.colocar(rng, 1, 1, "centro");
                if (mesa) {
                    obj("mesa", mesa, mesa.fw * mesa.fh === 2 ? 2 : 1, 1, "H");
                    // cadeiras nos lados compridos
                    const lados = [];
                    for (let dx = 0; dx < mesa.fw; dx++)
                        lados.push({ x: mesa.x + dx, y: mesa.y - 1 }, { x: mesa.x + dx, y: mesa.y + mesa.fh });
                    for (let dy = 0; dy < mesa.fh; dy++)
                        lados.push({ x: mesa.x - 1, y: mesa.y + dy }, { x: mesa.x + mesa.fw, y: mesa.y + dy });
                    for (const c of shuffle(rng, lados.filter(c => m.livre(c.x, c.y))).slice(0, inteiro(rng, 2, 4)))
                        col.objeto("cadeira", { x: c.x + 0.5, y: c.y + 0.5 }, { w: 0.6, h: 0.6 }, s.id, {
                            rotacao: c.y < mesa.y ? 180 : c.y >= mesa.y + mesa.fh ? 0 : c.x < mesa.x ? 90 : 270,
                        });
                }
                const arm = m.colocar(rng, 2, 1, "parede");
                if (arm)
                    obj("armeiro", arm, 2, 0.8, "Q");
                if (rng() < 0.5) {
                    const br = m.colocar(rng, 1, 1, "centro");
                    if (br) {
                        obj("braseiro", br, 0.8, 0.8, "H");
                        col.luz(br.pos, 4.5, "fogo");
                    }
                }
                break;
            }
            case "deposito": {
                varios(inteiro(rng, 4, Math.min(10, 3 + Math.floor(area / 5))), () => {
                    const c = m.colocar(rng, 1, 1, "parede");
                    if (c)
                        obj(pick(rng, ["caixote", "caixote", "barril"]), c, rng() < 0.3 ? 0.7 : 0.9, rng() < 0.3 ? 0.7 : 0.9, "H");
                });
                if (rng() < 0.5) {
                    const e = m.colocar(rng, 2, 1, "parede");
                    if (e)
                        obj("estante", e, 2, 0.8, "Q");
                }
                break;
            }
            case "cripta": {
                varios(inteiro(rng, 2, Math.max(2, Math.min(6, Math.floor(area / 8)))), () => {
                    const c = m.colocar(rng, 1, 2, rng() < 0.6 ? "centro" : "parede");
                    if (c)
                        obj("sarcofago", c, 1, 2, "H");
                });
                if (s.w >= 6 && s.h >= 6) {
                    for (const [px, py] of [[s.x + 1, s.y + 1], [s.x + s.w - 2, s.y + 1], [s.x + 1, s.y + s.h - 2], [s.x + s.w - 2, s.y + s.h - 2]])
                        if (m.livre(px, py) && m.ladosParede(px, py).length === 0) {
                            m.ocupar(px, py);
                            col.objeto("pilar", { x: px + 0.5, y: py + 0.5 }, { w: 0.8, h: 0.8 }, s.id, { cobertura: "T" });
                        }
                }
                espalhar("ossos", inteiro(rng, 2, 4), 0.6);
                break;
            }
            case "dormitorio": {
                varios(inteiro(rng, 2, Math.max(2, Math.min(5, Math.floor(area / 7)))), () => {
                    const c = m.colocar(rng, 1, 2, "parede");
                    if (c)
                        obj("cama", c, 1, 2, "H");
                });
                if (rng() < 0.7) {
                    const b = m.colocar(rng, 1, 1, "parede");
                    if (b)
                        obj("bau", b, 0.8, 0.6, "H");
                }
                break;
            }
            case "santuario": {
                const altar = m.colocar(rng, 2, 1, "parede") ?? m.colocar(rng, 1, 1, "parede");
                if (altar) {
                    obj("altar", altar, altar.fw * altar.fh === 2 ? 2 : 1, 1, "H");
                    col.luz(altar.pos, 4, "magia");
                }
                varios(inteiro(rng, 1, 2), () => {
                    const e = m.colocar(rng, 1, 1, "parede");
                    if (e)
                        obj("estatua", e, 0.9, 0.9, "Q");
                });
                break;
            }
            case "tesouro": {
                varios(inteiro(rng, 2, 4), () => {
                    const b = m.colocar(rng, 1, 1, "parede");
                    if (b)
                        obj("bau", b, 0.8, 0.6, "H");
                });
                if (rng() < 0.5) {
                    const e = m.colocar(rng, 1, 1, "parede");
                    if (e)
                        obj("estatua", e, 0.9, 0.9, "Q");
                }
                break;
            }
            default:
                espalhar("ossos", inteiro(rng, 0, 2), 0.5);
        }
        // entulho (terreno difícil) num canto
        if (s.funcao === "vazia" || rng() < 0.3) {
            const cantos = m.livres().filter(c => m.ladosParede(c.x, c.y).length >= 2);
            if (cantos.length) {
                let atual = pick(rng, cantos);
                const total = inteiro(rng, 2, 5);
                for (let i = 0; i < total; i++) {
                    escrever(grade, atual.x, atual.y, "D");
                    m.ocupar(atual.x, atual.y);
                    const prox = VIZINHOS4.map(d => ({ x: atual.x + d.x, y: atual.y + d.y })).filter(c => m.livre(c.x, c.y));
                    if (!prox.length)
                        break;
                    atual = pick(rng, prox);
                }
            }
        }
        // tochas na parede
        if (s.funcao === "entrada" || rng() < 0.6) {
            const paredesLivres = m.casasDeParede();
            for (const c of shuffle(rng, paredesLivres).slice(0, area > 30 ? 2 : 1)) {
                const pos = deslocarParaParede(c.x, c.y, c.lado, 0.42);
                col.objeto("tocha", pos, { w: 0.4, h: 0.4 }, s.id, { rotacao: { n: 0, l: 90, s: 180, o: 270 }[c.lado] });
                col.luz(pos, 4, "fogo");
            }
        }
        function espalhar(tipo, q, t) {
            const livres = shuffle(rng, m.livres()).slice(0, q);
            for (const c of livres)
                col.objeto(tipo, { x: c.x + 0.2 + rng() * 0.6, y: c.y + 0.2 + rng() * 0.6 }, { w: t, h: t }, s.id, { rotacao: inteiro(rng, 0, 359) });
        }
    }
    // entulho em alguns corredores
    for (const c of corredores)
        if (c.casas.length >= 4 && rng() < 0.2) {
            const p = pick(rng, c.casas);
            escrever(grade, p.x, p.y, "D");
        }
    const areas = [
        ...salas.map(s => ({ id: s.id, nome: `Sala ${s.indice + 1}`, tipo: "sala", funcao: s.funcao, casas: [...s.casas].sort((a, b) => a.y - b.y || a.x - b.x) })),
        ...corredores,
    ];
    return {
        versao: 2,
        cenario: "masmorra",
        semente: op.semente,
        largura: L,
        altura: A,
        terreno: paraLinhas(grade),
        paredes: ordenarBordas(paredes),
        portas,
        areas,
        objetos: col.objetos,
        luzes: col.luzes,
    };
}
