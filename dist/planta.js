import { inteiro, shuffle } from "./rng.js";
import { anelDe, ehCanto, VIZINHOS4 } from "./util.js";
/**
 * Planta da masmorra (só o layout, sem recheio).
 *
 * BSP: a grade inteira é uma região; a maior região divisível é cortada (pelo lado mais comprido,
 * posição sorteada) até haver uma região por sala. Cada sala (interior + anel de parede `W`) fica
 * dentro da sua região com 1 casa de folga em volta, então entre duas salas sempre há pelo menos
 * 2 casas de rocha `#` para os corredores passarem.
 *
 * Ligações: árvore (Kruskal pelas distâncias entre centros, só conta a ligação que de fato achou
 * caminho) + 1–2 ligações extras para laços (1 a partir de 4 salas, 1–2 a partir de 6).
 *
 * Corredor entre as salas A e B (A de menor índice): o trecho é de A. Do lado de A ele entra por
 * uma passagem aberta (a casa da parede de A vira `.` e faz parte do corredor); do lado de B há uma
 * porta, que SUBSTITUI a parede de B naquele ponto (casa `.`, fora de sala e de corredor) e declara
 * `salas: [B, A]`. Assim a porta encosta no interior de B e no corredor de A, e o jogador que vê A
 * enxerga o corredor até a porta de B, sem ver B.
 */
export const REGIAO_MIN = 7;
const INTERIOR_MIN = 3;
const INTERIOR_MAX = 18;
function dividir(lado, n, random) {
    const regioes = [{ x: 0, y: 0, w: lado, h: lado }];
    while (regioes.length < n) {
        let alvo = -1;
        regioes.forEach((r, i) => {
            if (r.w < 2 * REGIAO_MIN && r.h < 2 * REGIAO_MIN)
                return;
            const melhor = regioes[alvo];
            if (!melhor || r.w * r.h > melhor.w * melhor.h)
                alvo = i;
        });
        const r = regioes[alvo];
        if (!r)
            return null;
        const podeV = r.w >= 2 * REGIAO_MIN;
        const podeH = r.h >= 2 * REGIAO_MIN;
        const vertical = podeV && podeH ? (r.w > r.h * 1.25 ? true : r.h > r.w * 1.25 ? false : random() < 0.5) : podeV;
        const tam = vertical ? r.w : r.h;
        const corte = inteiro(random, REGIAO_MIN, tam - REGIAO_MIN);
        const [a, b] = vertical
            ? [{ ...r, w: corte }, { ...r, x: r.x + corte, w: r.w - corte }]
            : [{ ...r, h: corte }, { ...r, y: r.y + corte, h: r.h - corte }];
        regioes.splice(alvo, 1, a, b);
    }
    return regioes.sort((p, q) => p.y - q.y || p.x - q.x);
}
function salaNaRegiao(r, random) {
    const maxW = Math.min(INTERIOR_MAX, r.w - 4);
    const maxH = Math.min(INTERIOR_MAX, r.h - 4);
    const w = inteiro(random, Math.max(INTERIOR_MIN, Math.ceil(maxW * 0.5)), maxW);
    const h = inteiro(random, Math.max(INTERIOR_MIN, Math.ceil(maxH * 0.5)), maxH);
    return { x: r.x + 2 + inteiro(random, 0, r.w - 4 - w), y: r.y + 2 + inteiro(random, 0, r.h - 4 - h), w, h };
}
/** Direção (índice em VIZINHOS4) que sai da sala pela casa de parede `p`. */
function saida(r, p) {
    if (p.y === r.y - 1)
        return 0;
    if (p.x === r.x + r.w)
        return 1;
    if (p.y === r.y + r.h)
        return 2;
    return 3;
}
/** Fila de prioridade mínima simples (heap binário) de [custo, estado]. */
class Heap {
    d = [];
    get tamanho() { return this.d.length; }
    push(v) {
        const d = this.d;
        d.push(v);
        let i = d.length - 1;
        while (i > 0) {
            const p = (i - 1) >> 1;
            if (this.menor(i, p)) {
                [d[i], d[p]] = [d[p], d[i]];
                i = p;
            }
            else
                break;
        }
    }
    pop() {
        const d = this.d;
        const topo = d[0];
        const fim = d.pop();
        if (d.length) {
            d[0] = fim;
            let i = 0;
            for (;;) {
                const l = 2 * i + 1, r = l + 1;
                let m = i;
                if (l < d.length && this.menor(l, m))
                    m = l;
                if (r < d.length && this.menor(r, m))
                    m = r;
                if (m === i)
                    break;
                [d[i], d[m]] = [d[m], d[i]];
                i = m;
            }
        }
        return topo;
    }
    menor(i, j) {
        const a = this.d[i], b = this.d[j];
        return a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
    }
}
/** Casas de parede candidatas a passagem/porta: sem canto, ainda `W`, com rocha do lado de fora. */
function candidatas(mapa, lado, r) {
    return anelDe(r)
        .filter(p => !ehCanto(r, p) && mapa[p.y]?.[p.x] === "W")
        .map(parede => {
        const dir = saida(r, parede);
        const d = VIZINHOS4[dir];
        return { parede, fora: { x: parede.x + d.x, y: parede.y + d.y }, dir };
    })
        .filter(({ fora }) => fora.x >= 0 && fora.y >= 0 && fora.x < lado && fora.y < lado && mapa[fora.y]?.[fora.x] === "#");
}
/**
 * Caminho mais barato (Dijkstra com custo de curva) de qualquer saída de A até qualquer saída de B,
 * andando por rocha (custo 1, +2 se encostar em corredor alheio) ou, em último caso, atravessando
 * corredor já existente (custo 8). Devolve null se não houver caminho.
 */
function rotear(mapa, lado, dono, ra, rb) {
    const origens = candidatas(mapa, lado, ra);
    const destinos = new Map(candidatas(mapa, lado, rb).map(c => [c.fora.y * lado + c.fora.x, c.parede]));
    if (!origens.length || !destinos.size)
        return null;
    const total = lado * lado * 4;
    const custo = new Float64Array(total).fill(Infinity);
    const anterior = new Int32Array(total).fill(-1);
    const paredeDaOrigem = new Map();
    const heap = new Heap();
    for (const o of origens) {
        const s = (o.fora.y * lado + o.fora.x) * 4 + o.dir;
        if (custo[s] === 0)
            continue;
        custo[s] = 0;
        paredeDaOrigem.set(s, o.parede);
        heap.push([0, s]);
    }
    const encostaEmCorredor = (x, y) => VIZINHOS4.some(d => {
        const nx = x + d.x, ny = y + d.y;
        return nx >= 0 && ny >= 0 && nx < lado && ny < lado && (dono[ny * lado + nx] ?? -1) >= 0;
    });
    while (heap.tamanho) {
        const [c, s] = heap.pop();
        if (c > (custo[s] ?? Infinity))
            continue;
        const celula = s >> 2;
        const dir = s & 3;
        const porta = destinos.get(celula);
        if (porta && (dono[celula] ?? -1) < 0) {
            const casas = [];
            let atual = s;
            let origem = s;
            while (atual >= 0) {
                const cel = atual >> 2;
                casas.push({ x: cel % lado, y: Math.floor(cel / lado) });
                origem = atual;
                atual = anterior[atual] ?? -1;
            }
            casas.reverse();
            return { abertura: paredeDaOrigem.get(origem), casas, porta };
        }
        const x = celula % lado, y = Math.floor(celula / lado);
        for (let nd = 0; nd < 4; nd++) {
            const d = VIZINHOS4[nd];
            const nx = x + d.x, ny = y + d.y;
            if (nx < 0 || ny < 0 || nx >= lado || ny >= lado)
                continue;
            const ncel = ny * lado + nx;
            const ehCorredor = (dono[ncel] ?? -1) >= 0;
            if (mapa[ny]?.[nx] !== "#" && !ehCorredor)
                continue;
            let passo = ehCorredor ? 8 : 1 + (encostaEmCorredor(nx, ny) ? 2 : 0);
            if (nd !== dir)
                passo += 1;
            const ns = ncel * 4 + nd;
            if (c + passo < (custo[ns] ?? Infinity)) {
                custo[ns] = c + passo;
                anterior[ns] = s;
                heap.push([c + passo, ns]);
            }
        }
    }
    return null;
}
/** Tenta montar a planta; null se não couber (o chamador tenta de novo com outra semente/lado). */
export function planejar(lado, n, random) {
    const regioes = dividir(lado, n, random);
    if (!regioes)
        return null;
    const salas = regioes.map(r => salaNaRegiao(r, random));
    const mapa = Array.from({ length: lado }, () => Array.from({ length: lado }, () => "#"));
    for (const s of salas) {
        for (const p of anelDe(s))
            mapa[p.y][p.x] = "W";
        for (let y = s.y; y < s.y + s.h; y++)
            for (let x = s.x; x < s.x + s.w; x++)
                mapa[y][x] = ".";
    }
    const dono = new Int32Array(lado * lado).fill(-1);
    const ligacoes = [];
    const ligar = (a, b) => {
        const ra = salas[a], rb = salas[b];
        const rota = rotear(mapa, lado, dono, ra, rb);
        if (!rota)
            return false;
        const casas = [rota.abertura];
        for (const p of rota.casas)
            if ((dono[p.y * lado + p.x] ?? -1) < 0)
                casas.push(p);
        for (const p of casas) {
            mapa[p.y][p.x] = ".";
            dono[p.y * lado + p.x] = ligacoes.length;
        }
        mapa[rota.porta.y][rota.porta.x] = ".";
        ligacoes.push({ a, b, casas, porta: rota.porta });
        return true;
    };
    const centro = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
    const pares = [];
    for (let a = 0; a < n; a++)
        for (let b = a + 1; b < n; b++) {
            const ca = centro(salas[a]), cb = centro(salas[b]);
            pares.push({ a, b, d: Math.abs(ca.x - cb.x) + Math.abs(ca.y - cb.y) });
        }
    pares.sort((p, q) => p.d - q.d || p.a - q.a || p.b - q.b);
    const grupo = Array.from({ length: n }, (_, i) => i);
    const raiz = (i) => (grupo[i] === i ? i : (grupo[i] = raiz(grupo[i])));
    const usados = new Set();
    let componentes = n;
    for (const { a, b } of pares) {
        if (componentes === 1)
            break;
        if (raiz(a) === raiz(b))
            continue;
        if (!ligar(a, b))
            continue;
        grupo[raiz(a)] = raiz(b);
        usados.add(`${a}-${b}`);
        componentes--;
    }
    if (componentes !== 1)
        return null;
    const extras = n >= 6 ? inteiro(random, 1, 2) : n >= 4 ? 1 : 0;
    const livres = pares.filter(p => !usados.has(`${p.a}-${p.b}`)).slice(0, n);
    let feitos = 0;
    for (const p of shuffle(random, livres)) {
        if (feitos >= extras)
            break;
        if (ligar(p.a, p.b))
            feitos++;
    }
    return { mapa, salas, ligacoes };
}
