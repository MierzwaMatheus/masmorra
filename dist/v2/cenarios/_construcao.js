/**
 * Helpers privados dos cenários construídos (casa, vila, cidade, navio, cemitério).
 * Convenções:
 * - a borda de uma porta NÃO entra em `paredes` (a porta ocupa o vão da parede);
 * - cada casa andável pertence a no máximo uma área folha; a mãe (construção) agrupa as filhas e
 *   recebe a união das casas delas em `finalizar`;
 * - objetos ocupam casas inteiras (pegada) e têm rotação múltipla de 90°; casas vizinhas de porta ficam reservadas.
 */
import { inteiro, pick, shuffle } from "../../rng.js";
export const ANDAVEIS = new Set([".", "=", "~", "D"]);
const k = (x, y) => `${x},${y}`;
const kb = (b) => `${b.x},${b.y},${b.lado}`;
/** Borda entre duas casas vizinhas (4-vizinhança), na forma canônica. */
export function bordaEntre(a, b) {
    if (a.y === b.y)
        return { x: Math.max(a.x, b.x), y: a.y, lado: "o" };
    return { x: a.x, y: Math.max(a.y, b.y), lado: "n" };
}
/** As duas casas separadas pela borda (a de cima/esquerda primeiro). */
export function casasDaBorda(b) {
    return b.lado === "n" ? [{ x: b.x, y: b.y - 1 }, { x: b.x, y: b.y }] : [{ x: b.x - 1, y: b.y }, { x: b.x, y: b.y }];
}
export const VIZ4 = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }];
export function casasDoRet(r) {
    const out = [];
    for (let y = r.y; y < r.y + r.h; y++)
        for (let x = r.x; x < r.x + r.w; x++)
            out.push({ x, y });
    return out;
}
export const dentroRet = (r, x, y) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
/** Cobertura padrão por tipo de objeto. */
const COBERTURA = {
    mesa: "H", balcao: "H", barril: "H", bau: "H", caixote: "H", estante: "T", lareira: "H", cama: "H", fogao: "H",
    forja: "T", bigorna: "H", altar: "H", estatua: "T", pilar: "T", arvore: "T", arbusto: "H", poco: "H", fonte: "H",
    carroca: "Q", mastro: "T", canhao: "H", torre: "T", barraca: "Q", banco: "H", bancada: "H", lenha: "H", saco: "H",
    leme: "H", tonel: "Q", rocha: "Q", lapide: "H", tumulo: "H", sarcofago: "H",
};
export class Construtor {
    largura;
    altura;
    rng;
    ter;
    paredesMap = new Map();
    portaSet = new Set();
    portas = [];
    areas = [];
    objetos = [];
    luzes = [];
    folhaDe = new Map();
    ocupado = new Set();
    reservado = new Set();
    contagem = new Map();
    areaPorId = new Map();
    constructor(largura, altura, fundo, rng) {
        this.largura = largura;
        this.altura = altura;
        this.rng = rng;
        this.ter = Array.from({ length: altura }, () => Array.from({ length: largura }, () => fundo));
    }
    dentro(x, y) {
        return x >= 0 && y >= 0 && x < this.largura && y < this.altura;
    }
    terreno(x, y) {
        return this.ter[y]?.[x];
    }
    pintar(x, y, t) {
        const linha = this.ter[y];
        if (linha && x >= 0 && x < this.largura)
            linha[x] = t;
    }
    pintarRet(r, t) {
        for (const p of casasDoRet(r))
            this.pintar(p.x, p.y, t);
    }
    andavel(x, y) {
        const t = this.terreno(x, y);
        return t !== undefined && ANDAVEIS.has(t);
    }
    folha(x, y) {
        return this.folhaDe.get(k(x, y)) ?? null;
    }
    area(id) {
        return this.areaPorId.get(id);
    }
    novoId(prefixo) {
        const n = (this.contagem.get(prefixo) ?? 0) + 1;
        this.contagem.set(prefixo, n);
        return `${prefixo}-${n}`;
    }
    /** Área folha: marca as casas (cada casa em uma só folha). */
    novaArea(tipo, nome, casas, extra = {}) {
        const id = this.novoId(extra.prefixo ?? tipo);
        const area = { id, nome, tipo, casas: [] };
        if (extra.funcao)
            area.funcao = extra.funcao;
        if (extra.pai)
            area.pai = extra.pai;
        for (const p of casas) {
            const ch = k(p.x, p.y);
            if (this.folhaDe.has(ch))
                continue;
            this.folhaDe.set(ch, id);
            area.casas.push({ x: p.x, y: p.y });
        }
        this.areas.push(area);
        this.areaPorId.set(id, area);
        return area;
    }
    /** Área mãe: as casas vêm das filhas em `finalizar`. */
    novaMae(tipo, nome, funcao) {
        const id = this.novoId(tipo);
        const area = { id, nome, tipo, casas: [] };
        if (funcao)
            area.funcao = funcao;
        this.areas.push(area);
        this.areaPorId.set(id, area);
        return area;
    }
    temParede(b) {
        return this.paredesMap.has(kb(b));
    }
    parede(b) {
        if (!this.temPorta(b))
            this.paredesMap.set(kb(b), b);
    }
    temPorta(b) {
        return this.portaSet.has(kb(b));
    }
    /** Paredes em volta de um grupo de casas (bordas para casas fora do grupo). */
    murar(casas, noGrupo) {
        for (const p of casas)
            for (const d of VIZ4) {
                const v = { x: p.x + d.x, y: p.y + d.y };
                if (!noGrupo(v.x, v.y))
                    this.parede(bordaEntre(p, v));
            }
    }
    porta(b, tipo = "porta") {
        this.paredesMap.delete(kb(b));
        const [a, c] = casasDaBorda(b);
        const porta = { id: this.novoId("porta"), borda: b, areas: [this.folha(a.x, a.y), this.folha(c.x, c.y)], tipo };
        this.portas.push(porta);
        this.portaSet.add(kb(b));
        this.reservar(a.x, a.y);
        this.reservar(c.x, c.y);
        return porta;
    }
    reservar(x, y) {
        this.reservado.add(k(x, y));
    }
    livreCasa(x, y) {
        return this.andavel(x, y) && !this.ocupado.has(k(x, y)) && !this.reservado.has(k(x, y));
    }
    /** Pegada livre e inteira dentro da área `area` (null = casas sem área). */
    livre(r, area) {
        for (const p of casasDoRet(r))
            if (!this.livreCasa(p.x, p.y) || this.folha(p.x, p.y) !== area)
                return false;
        return true;
    }
    /** Coloca objeto com pegada `r` (casas inteiras). `tam` é o tamanho visual antes da rotação. */
    objeto(tipo, r, op = {}) {
        const rot = op.rot ?? 0;
        const giro = rot % 180 !== 0;
        const base = giro ? { w: r.h, h: r.w } : { w: r.w, h: r.h };
        const pos = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
        const obj = {
            id: this.novoId(tipo),
            tipo,
            pos,
            tamanho: op.tam ?? base,
            rotacao: rot,
            area: op.area !== undefined ? op.area : this.folha(Math.floor(pos.x), Math.floor(pos.y)),
            variacao: Math.round(this.rng() * 1000) / 1000,
        };
        const cob = op.cobertura === null ? undefined : (op.cobertura ?? COBERTURA[tipo]);
        if (cob)
            obj.cobertura = cob;
        this.objetos.push(obj);
        if (op.marcar !== false)
            for (const p of casasDoRet(r))
                this.ocupado.add(k(p.x, p.y));
        return obj;
    }
    luz(pos, raio, cor = "fogo") {
        this.luzes.push({ pos: { x: pos.x, y: pos.y }, raio, cor });
    }
    finalizar(cenario, semente) {
        const filhas = new Map();
        for (const a of this.areas)
            if (a.pai)
                filhas.set(a.pai, [...(filhas.get(a.pai) ?? []), ...a.casas]);
        const areas = this.areas.map(a => (filhas.has(a.id) ? { ...a, casas: (filhas.get(a.id) ?? []).slice().sort((p, q) => p.y - q.y || p.x - q.x) } : a));
        const paredes = [...this.paredesMap.values()].sort((a, b) => a.y - b.y || a.x - b.x || (a.lado < b.lado ? -1 : a.lado > b.lado ? 1 : 0));
        return {
            versao: 2, cenario, semente, largura: this.largura, altura: this.altura,
            terreno: this.ter.map(l => l.join("")),
            paredes, portas: this.portas, areas, objetos: this.objetos, luzes: this.luzes,
        };
    }
}
/** Nomes neutros por função de cômodo. */
export const NOME_COMODO = {
    sala: "Sala", cozinha: "Cozinha", quarto: "Quarto", despensa: "Despensa", oficina: "Oficina", taverna: "Salão",
    ferreiro: "Forja", templo: "Nave", sacristia: "Sacristia", armazem: "Depósito", loja: "Loja", casa: "Cômodo",
    capitao: "Cabine do capitão", cabine: "Cabine", paiol: "Paiol", mausoleu: "Câmara",
};
/** Funções dos cômodos (do maior para o menor) por função da construção. */
const FUNCOES = {
    casa: ["sala", "cozinha", "quarto", "quarto", "despensa", "oficina", "quarto", "despensa", "quarto", "oficina"],
    taverna: ["taverna", "cozinha", "despensa", "quarto", "quarto", "quarto", "quarto", "despensa"],
    ferreiro: ["ferreiro", "quarto", "despensa", "cozinha"],
    templo: ["templo", "sacristia", "quarto", "despensa"],
    armazem: ["armazem", "despensa", "oficina"],
    loja: ["loja", "despensa", "quarto", "cozinha"],
    mausoleu: ["mausoleu", "mausoleu"],
};
/** Divide retângulos (BSP) até `alvo` folhas com lado mínimo `min`. */
export function dividir(rng, rets, alvo, min = 3) {
    const folhas = rets.map(r => ({ ...r }));
    while (folhas.length < alvo) {
        const cand = folhas
            .map((r, i) => ({ r, i }))
            .filter(({ r }) => r.w >= 2 * min || r.h >= 2 * min)
            .sort((a, b) => b.r.w * b.r.h - a.r.w * a.r.h);
        const escolha = cand[0];
        if (!escolha)
            break;
        const r = escolha.r;
        const vertical = r.w >= 2 * min && (r.h < 2 * min || r.w > r.h || (r.w === r.h && rng() < 0.5));
        const dim = vertical ? r.w : r.h;
        const meio = dim / 2;
        const corte = Math.max(min, Math.min(dim - min, Math.round(meio + (rng() - 0.5) * (dim - 2 * min))));
        const a = vertical ? { x: r.x, y: r.y, w: corte, h: r.h } : { x: r.x, y: r.y, w: r.w, h: corte };
        const b = vertical ? { x: r.x + corte, y: r.y, w: r.w - corte, h: r.h } : { x: r.x, y: r.y + corte, w: r.w, h: r.h - corte };
        folhas.splice(escolha.i, 1, a, b);
    }
    return folhas;
}
/** Bordas compartilhadas entre dois retângulos vizinhos (em ordem ao longo da divisa). */
export function divisa(a, b) {
    const out = [];
    if (a.x + a.w === b.x || b.x + b.w === a.x) {
        const x = a.x + a.w === b.x ? b.x : a.x;
        for (let y = Math.max(a.y, b.y); y < Math.min(a.y + a.h, b.y + b.h); y++)
            out.push({ x, y, lado: "o" });
    }
    else if (a.y + a.h === b.y || b.y + b.h === a.y) {
        const y = a.y + a.h === b.y ? b.y : a.y;
        for (let x = Math.max(a.x, b.x); x < Math.min(a.x + a.w, b.x + b.w); x++)
            out.push({ x, y, lado: "n" });
    }
    return out;
}
/** Bordas do lado `lado` de um retângulo, com a casa de fora. */
export function bordasDoLado(r, lado) {
    const out = [];
    if (lado === "n" || lado === "s") {
        const y = lado === "n" ? r.y : r.y + r.h - 1;
        const fy = lado === "n" ? y - 1 : y + 1;
        for (let x = r.x; x < r.x + r.w; x++)
            out.push({ borda: bordaEntre({ x, y }, { x, y: fy }), dentro: { x, y }, fora: { x, y: fy } });
    }
    else {
        const x = lado === "o" ? r.x : r.x + r.w - 1;
        const fx = lado === "o" ? x - 1 : x + 1;
        for (let y = r.y; y < r.y + r.h; y++)
            out.push({ borda: bordaEntre({ x, y }, { x: fx, y }), dentro: { x, y }, fora: { x: fx, y } });
    }
    return out;
}
/** Item do meio de uma lista, evitando as pontas quando dá. */
function doMeio(rng, lista) {
    if (lista.length <= 2)
        return lista[Math.floor(rng() * lista.length)];
    const ini = Math.max(1, Math.floor(lista.length / 3));
    const fim = Math.min(lista.length - 2, Math.ceil((lista.length * 2) / 3) - 1);
    return lista[inteiro(rng, ini, Math.max(ini, fim))];
}
/**
 * Ergue uma construção na planta (retângulos sem sobreposição, vizinhos): cômodos por cortes recursivos, paredes
 * nas bordas, portas internas em árvore (+ laço opcional), entrada para fora e mobília.
 */
export function construir(c, planta, op) {
    const rng = c.rng;
    for (const r of planta)
        c.pintarRet(r, ".");
    const alvo = Math.max(planta.length, op.comodos);
    let rets = null;
    let fixo = -1;
    const iMaior = planta.reduce((m, r, i) => (r.w * r.h > (planta[m]?.w ?? 0) * (planta[m]?.h ?? 0) ? i : m), 0);
    const maior = planta[iMaior];
    if (op.principal && alvo >= 3 && maior && Math.max(maior.w, maior.h) >= 7) {
        const vertical = maior.w >= maior.h;
        const dim = vertical ? maior.w : maior.h;
        const corte = Math.max(3, Math.min(dim - 3, Math.round(dim * op.principal)));
        const antes = rng() < 0.5;
        const tamA = antes ? corte : dim - corte;
        const a = vertical ? { x: maior.x, y: maior.y, w: tamA, h: maior.h } : { x: maior.x, y: maior.y, w: maior.w, h: tamA };
        const b = vertical ? { x: maior.x + tamA, y: maior.y, w: maior.w - tamA, h: maior.h } : { x: maior.x, y: maior.y + tamA, w: maior.w, h: maior.h - tamA };
        const [salao, resto] = antes ? [a, b] : [b, a];
        rets = [salao, ...dividir(rng, [resto, ...planta.filter((_, i) => i !== iMaior)], alvo - 1)];
        fixo = 0;
    }
    rets ??= dividir(rng, planta, alvo);
    const mae = c.novaMae("construcao", op.nome, op.funcao);
    const ordem = rets.map((r, i) => ({ r, i })).sort((a, b) => (b.i === fixo ? 1 : 0) - (a.i === fixo ? 1 : 0) || b.r.w * b.r.h - a.r.w * a.r.h || a.i - b.i);
    const funcoes = FUNCOES[op.funcao] ?? FUNCOES.casa ?? [];
    const usadas = new Map();
    const fnDe = [];
    ordem.forEach(({ i }, n) => {
        const fn = rets.length === 1 ? (op.funcao === "casa" ? "casa" : (funcoes[0] ?? "casa")) : (funcoes[n] ?? pick(rng, ["quarto", "despensa"]));
        fnDe[i] = fn;
        usadas.set(fn, (usadas.get(fn) ?? 0) + 1);
    });
    const numero = new Map();
    const comodos = rets.map((r, i) => {
        const fn = fnDe[i] ?? "casa";
        let nome = NOME_COMODO[fn] ?? "Cômodo";
        if ((usadas.get(fn) ?? 0) > 1) {
            const n = (numero.get(fn) ?? 0) + 1;
            numero.set(fn, n);
            nome = `${nome} ${n}`;
        }
        return { area: c.novaArea("comodo", nome, casasDoRet(r), { funcao: fn, pai: mae.id }), ret: r };
    });
    for (const cm of comodos)
        c.murar(casasDoRet(cm.ret), (x, y) => dentroRet(cm.ret, x, y));
    // entrada: cômodo principal se tocar o lado preferido; senão qualquer um que toque
    const foraOk = op.foraOk ?? ((x, y) => c.andavel(x, y) && (c.folha(x, y) === null || c.area(c.folha(x, y) ?? "")?.tipo !== "comodo"));
    const principal = ordem[0]?.i ?? 0;
    let entrada = null;
    let raiz = principal;
    const ordemCm = [principal, ...shuffle(rng, comodos.map((_, i) => i).filter(i => i !== principal))];
    const tentativas = op.entradaNoPrincipal
        ? ordemCm.flatMap(i => op.entrada.map(lado => ({ i, lado })))
        : op.entrada.flatMap(lado => ordemCm.map(i => ({ i, lado })));
    for (const { i, lado } of tentativas) {
        const cm = comodos[i];
        if (!cm)
            continue;
        const ext = bordasDoLado(cm.ret, lado).filter(e => foraOk(e.fora.x, e.fora.y) && !comodos.some(o => dentroRet(o.ret, e.fora.x, e.fora.y)));
        const e = doMeio(rng, ext);
        if (e) {
            entrada = c.porta(e.borda, op.tipoEntrada ?? "porta");
            raiz = i;
            break;
        }
    }
    // portas internas: árvore aleatória a partir da raiz + laço opcional
    const pares = [];
    for (let i = 0; i < comodos.length; i++)
        for (let j = i + 1; j < comodos.length; j++) {
            const a = comodos[i], b = comodos[j];
            if (!a || !b)
                continue;
            const bordas = divisa(a.ret, b.ret);
            if (bordas.length > 0)
                pares.push({ a: i, b: j, bordas });
        }
    const ligado = new Set([raiz]);
    const usado = new Set();
    while (ligado.size < comodos.length) {
        const fronteira = pares.map((p, i) => ({ p, i })).filter(({ p, i }) => !usado.has(i) && ligado.has(p.a) !== ligado.has(p.b));
        if (fronteira.length === 0)
            break;
        const { p, i } = pick(rng, fronteira);
        usado.add(i);
        ligado.add(p.a);
        ligado.add(p.b);
        const b = doMeio(rng, p.bordas);
        if (b)
            c.porta(b);
    }
    const extras = pares.map((p, i) => ({ p, i })).filter(({ p, i }) => !usado.has(i) && p.bordas.length >= 3);
    if (extras.length > 0 && rng() < (op.laco ?? 0.35)) {
        const b = doMeio(rng, pick(rng, extras).p.bordas);
        if (b)
            c.porta(b);
    }
    for (const cm of comodos)
        mobiliar(c, cm, op.tema);
    return { mae, comodos, entrada, planta };
}
// ---------------------------------------------------------------- mobília
const ROT = { n: 0, l: 90, s: 180, o: 270 };
/** Encosta um objeto (largura `w` ao longo da parede, profundidade `h`) numa parede do cômodo. */
export function encostar(c, cm, tipo, w, h, op = {}) {
    const r = cm.ret;
    const cands = [];
    for (const lado of op.lados ?? ["n", "s", "l", "o"]) {
        const horiz = lado === "n" || lado === "s";
        const pw = horiz ? w : h, ph = horiz ? h : w;
        if (pw > r.w || ph > r.h)
            continue;
        if (horiz) {
            const y = lado === "n" ? r.y : r.y + r.h - ph;
            for (let x = r.x; x + pw <= r.x + r.w; x++)
                cands.push({ ret: { x, y, w: pw, h: ph }, lado });
        }
        else {
            const x = lado === "o" ? r.x : r.x + r.w - pw;
            for (let y = r.y; y + ph <= r.y + r.h; y++)
                cands.push({ ret: { x, y, w: pw, h: ph }, lado });
        }
    }
    for (const cand of shuffle(c.rng, cands)) {
        if (!c.livre(cand.ret, cm.area.id))
            continue;
        return c.objeto(tipo, cand.ret, { rot: ROT[cand.lado], tam: op.tam, cobertura: op.cobertura });
    }
    return null;
}
/** Objeto solto no miolo do cômodo (a `margem` casas das paredes). */
export function noMiolo(c, cm, tipo, w, h, op = {}) {
    const m = op.margem ?? 1;
    const r = cm.ret;
    const cands = [];
    for (let y = r.y + m; y + h <= r.y + r.h - m; y++)
        for (let x = r.x + m; x + w <= r.x + r.w - m; x++)
            cands.push({ x, y, w, h });
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    const lista = op.centro ? cands.sort((a, b) => Math.hypot(a.x + w / 2 - cx, a.y + h / 2 - cy) - Math.hypot(b.x + w / 2 - cx, b.y + h / 2 - cy)) : shuffle(c.rng, cands);
    for (const cand of lista)
        if (c.livre(cand, cm.area.id))
            return c.objeto(tipo, cand, { rot: op.rot, tam: op.tam });
    return null;
}
/** Mesa no miolo com cadeiras em volta (nas casas livres vizinhas). */
export function mesaComCadeiras(c, cm, op = {}) {
    const r = cm.ret;
    const deitada = r.w >= r.h;
    const w = op.comprida ? (deitada ? 2 : 1) : 1, h = op.comprida ? (deitada ? 1 : 2) : 1;
    const m = Math.min(r.w, r.h) >= 5 ? 1 : 0;
    const cands = [];
    for (let y = r.y + m; y + h <= r.y + r.h - m; y++)
        for (let x = r.x + m; x + w <= r.x + r.w - m; x++)
            cands.push({ x, y, w, h });
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    const lista = op.centro ? cands.sort((a, b) => Math.hypot(a.x + w / 2 - cx, a.y + h / 2 - cy) - Math.hypot(b.x + w / 2 - cx, b.y + h / 2 - cy)) : shuffle(c.rng, cands);
    for (const t of lista)
        if (mesaEm(c, cm, t))
            return true;
    return false;
}
/** Mesa na pegada `t` com cadeiras nos lados compridos (precisa de 2+ cadeiras livres). */
export function mesaEm(c, cm, t) {
    if (!c.livre(t, cm.area.id))
        return false;
    const lados = [];
    if (t.w >= t.h)
        for (let x = t.x; x < t.x + t.w; x++)
            lados.push({ p: { x, y: t.y - 1 }, rot: 180 }, { p: { x, y: t.y + t.h }, rot: 0 });
    else
        for (let y = t.y; y < t.y + t.h; y++)
            lados.push({ p: { x: t.x - 1, y }, rot: 90 }, { p: { x: t.x + t.w, y }, rot: 270 });
    const livres = lados.filter(l => c.livre({ x: l.p.x, y: l.p.y, w: 1, h: 1 }, cm.area.id));
    if (livres.length < 2)
        return false;
    c.objeto("mesa", t, { tam: { w: t.w * 0.9, h: t.h * 0.8 } });
    for (const l of livres)
        c.objeto("cadeira", { x: l.p.x, y: l.p.y, w: 1, h: 1 }, { rot: l.rot, tam: { w: 0.5, h: 0.5 }, cobertura: null });
    return true;
}
function lareira(c, cm, tipo = "lareira") {
    const o = encostar(c, cm, tipo, 2, 1, { tam: { w: 1.8, h: 0.8 } });
    if (o)
        c.luz(o.pos, tipo === "lareira" ? 5 : tipo === "forja" ? 4 : 3, "fogo");
    return o;
}
function varios(n, f) {
    for (let i = 0; i < n; i++)
        f();
}
/** Mobília coerente com a função do cômodo. */
export function mobiliar(c, cm, tema) {
    const rng = c.rng;
    const fn = cm.area.funcao ?? "casa";
    const area = cm.ret.w * cm.ret.h;
    const grande = Math.min(cm.ret.w, cm.ret.h) >= 5;
    const cama = () => encostar(c, cm, "cama", 1, 2, { tam: { w: 0.9, h: 1.9 } });
    const bau = () => encostar(c, cm, "bau", 1, 1, { tam: { w: 0.8, h: 0.6 } });
    const barril = () => encostar(c, cm, "barril", 1, 1, { tam: { w: 0.7, h: 0.7 } });
    const caixote = () => encostar(c, cm, "caixote", 1, 1, { tam: { w: 0.8, h: 0.8 } });
    const estante = () => encostar(c, cm, "estante", 2, 1, { tam: { w: 1.8, h: 0.5 } });
    const saco = () => encostar(c, cm, "saco", 1, 1, { tam: { w: 0.6, h: 0.6 } });
    switch (fn) {
        case "sala":
            lareira(c, cm);
            mesaComCadeiras(c, cm, { comprida: area >= 20, centro: true });
            if (rng() < 0.7)
                estante();
            if (rng() < 0.5)
                bau();
            break;
        case "casa":
            lareira(c, cm);
            cama();
            if (area >= 12)
                mesaComCadeiras(c, cm, { centro: grande });
            bau();
            if (rng() < 0.5)
                barril();
            break;
        case "cozinha":
            lareira(c, cm, "fogao");
            if (area >= 15)
                mesaComCadeiras(c, cm, { comprida: area >= 24 });
            else
                encostar(c, cm, "bancada", 2, 1, { tam: { w: 1.8, h: 0.7 } });
            varios(inteiro(rng, 1, 2), barril);
            if (rng() < 0.6)
                estante();
            break;
        case "quarto": {
            const camas = area >= 20 ? inteiro(rng, 2, 3) : area >= 12 ? inteiro(rng, 1, 2) : 1;
            varios(camas, () => {
                if (cama())
                    bau();
            });
            if (rng() < 0.4)
                estante();
            if (area >= 16 && rng() < 0.5)
                noMiolo(c, cm, "mesa", 1, 1, { tam: { w: 0.8, h: 0.8 } });
            break;
        }
        case "despensa":
            varios(inteiro(rng, 2, 4), barril);
            varios(inteiro(rng, 1, 3), caixote);
            if (rng() < 0.5)
                saco();
            if (rng() < 0.5)
                estante();
            break;
        case "oficina":
            encostar(c, cm, "bancada", 2, 1, { tam: { w: 1.8, h: 0.8 } });
            varios(inteiro(rng, 1, 2), caixote);
            if (rng() < 0.6)
                barril();
            if (rng() < 0.6)
                estante();
            break;
        case "taverna": {
            const balcao = encostar(c, cm, "balcao", Math.min(4, Math.max(2, cm.ret.w - 3)), 1, { lados: ["n", "s"], tam: undefined });
            if (balcao) {
                // barris atrás do balcão não cabem (encostado), então ficam num canto
                varios(2, barril);
            }
            lareira(c, cm);
            // mesas em fileiras, com corredor entre elas
            const r = cm.ret;
            let mesas = 0;
            for (let y = r.y + 2; y + 1 < r.y + r.h - 1; y += 4)
                for (let x = r.x + 2; x + 1 < r.x + r.w - 1; x += 4) {
                    const comprida = rng() < 0.5 && x + 2 < r.x + r.w - 1;
                    if (mesaEm(c, cm, { x, y, w: comprida ? 2 : 1, h: 1 }))
                        mesas++;
                }
            if (mesas === 0)
                mesaComCadeiras(c, cm, { centro: true });
            if (tema === "taverna" || rng() < 0.5)
                caixote();
            break;
        }
        case "ferreiro":
            lareira(c, cm, "forja");
            noMiolo(c, cm, "bigorna", 1, 1, { tam: { w: 0.8, h: 0.5 }, margem: 1 });
            encostar(c, cm, "bancada", 2, 1, { tam: { w: 1.8, h: 0.8 } });
            barril();
            varios(inteiro(rng, 1, 2), caixote);
            break;
        case "templo": {
            const altar = encostar(c, cm, "altar", 2, 1, { tam: { w: 1.8, h: 0.9 } });
            if (altar)
                c.luz(altar.pos, 3, "fogo");
            const r = cm.ret;
            const bw = Math.max(1, Math.min(3, Math.floor((r.w - 3) / 2)));
            for (let y = r.y + 2; y < r.y + r.h - 1; y += 2) {
                for (const x of [r.x + 1, r.x + r.w - 1 - bw]) {
                    const b = { x, y, w: bw, h: 1 };
                    if (c.livre(b, cm.area.id))
                        c.objeto("banco", b, { tam: { w: bw * 0.9, h: 0.5 } });
                }
            }
            if (rng() < 0.7)
                encostar(c, cm, "estatua", 1, 1, { tam: { w: 0.8, h: 0.8 } });
            break;
        }
        case "sacristia":
            estante();
            bau();
            if (rng() < 0.6)
                noMiolo(c, cm, "mesa", 1, 1, { margem: 0, tam: { w: 0.8, h: 0.8 } });
            break;
        case "armazem":
            varios(inteiro(rng, 3, 6), caixote);
            varios(inteiro(rng, 2, 4), barril);
            varios(inteiro(rng, 1, 3), saco);
            if (grande)
                noMiolo(c, cm, "caixote", 2, 2, { tam: { w: 1.8, h: 1.8 } });
            break;
        case "loja":
            encostar(c, cm, "balcao", Math.min(3, Math.max(2, cm.ret.w - 2)), 1);
            varios(2, estante);
            varios(inteiro(rng, 1, 2), caixote);
            if (rng() < 0.5)
                barril();
            break;
        case "capitao":
            cama();
            bau();
            mesaComCadeiras(c, cm, { centro: true });
            if (rng() < 0.7)
                estante();
            break;
        case "cabine":
            varios(area >= 12 ? 2 : 1, () => {
                if (cama())
                    bau();
            });
            if (rng() < 0.5)
                barril();
            break;
        case "mausoleu": {
            const nichos = area >= 20 ? inteiro(rng, 2, 3) : 1;
            varios(nichos, () => encostar(c, cm, "sarcofago", 1, 2, { tam: { w: 0.9, h: 1.8 } }));
            const vela = encostar(c, cm, "vela", 1, 1, { tam: { w: 0.3, h: 0.3 }, cobertura: null });
            if (vela)
                c.luz(vela.pos, 2, "fogo");
            if (area >= 20 && rng() < 0.6)
                encostar(c, cm, "estatua", 1, 1, { tam: { w: 0.8, h: 0.8 } });
            if (rng() < 0.4)
                noMiolo(c, cm, "ossos", 1, 1, { margem: 0, tam: { w: 0.8, h: 0.8 } });
            break;
        }
        case "paiol":
            varios(inteiro(rng, 2, 4), barril);
            varios(inteiro(rng, 1, 2), caixote);
            break;
        default:
            bau();
    }
}
/** Espalha objetos soltos (sem área) em casas livres com folga de construções. */
export function espalhar(c, tipo, n, w, h, op = {}) {
    const reg = op.regiao ?? { x: 0, y: 0, w: c.largura, h: c.altura };
    const folga = op.folga ?? 1;
    const area = op.area ?? null;
    let feitos = 0;
    for (let t = 0; t < n * 30 && feitos < n; t++) {
        const r = { x: inteiro(c.rng, reg.x, reg.x + reg.w - w), y: inteiro(c.rng, reg.y, reg.y + reg.h - h), w, h };
        if (!c.livre(r, area))
            continue;
        if (op.aceita && !op.aceita(r))
            continue;
        let ok = true;
        for (let y = r.y - folga; y < r.y + r.h + folga && ok; y++)
            for (let x = r.x - folga; x < r.x + r.w + folga && ok; x++) {
                const f = c.folha(x, y);
                if (f !== null && f !== area)
                    ok = false;
                if (f === null && area === null && !dentroRet(r, x, y) && c.dentro(x, y) && !c.livreCasa(x, y) && c.andavel(x, y))
                    ok = false;
            }
        if (!ok)
            continue;
        c.objeto(tipo, r, { rot: 90 * inteiro(c.rng, 0, 3), tam: op.tam, area });
        feitos++;
    }
    return feitos;
}
// ---------------------------------------------------------------- validação mínima (para testes)
/** Regras de validade do contrato v2 usadas nos testes dos cenários construídos. */
export function validarMinimo(m) {
    const erros = [];
    const TER = new Set(["#", ".", "=", "~", "W", "C", "D"]);
    if (m.versao !== 2)
        erros.push("versao");
    if (m.terreno.length !== m.altura)
        erros.push("altura do terreno");
    m.terreno.forEach((l, y) => {
        if (l.length !== m.largura)
            erros.push(`largura da linha ${y}`);
        for (const ch of l)
            if (!TER.has(ch))
                erros.push(`letra ${ch} na linha ${y}`);
    });
    const andavel = (x, y) => ANDAVEIS.has(m.terreno[y]?.[x] ?? "#");
    const dentro = (x, y) => x >= 0 && y >= 0 && x < m.largura && y < m.altura;
    const ids = new Set();
    const unico = (id) => {
        if (ids.has(id))
            erros.push(`id repetido ${id}`);
        ids.add(id);
    };
    const porId = new Map(m.areas.map(a => [a.id, a]));
    const comFilhas = new Set(m.areas.map(a => a.pai).filter((p) => !!p));
    for (const a of m.areas) {
        unico(a.id);
        if (a.pai && !porId.has(a.pai))
            erros.push(`área ${a.id} com pai inexistente`);
    }
    const folha = new Map();
    for (const a of m.areas) {
        if (comFilhas.has(a.id))
            continue;
        for (const p of a.casas) {
            if (!dentro(p.x, p.y))
                erros.push(`área ${a.id} fora do mapa`);
            if (!andavel(p.x, p.y))
                erros.push(`área ${a.id} em casa não andável ${p.x},${p.y}`);
            const ch = `${p.x},${p.y}`;
            if (folha.has(ch))
                erros.push(`casa ${ch} em duas folhas (${folha.get(ch)}, ${a.id})`);
            folha.set(ch, a.id);
        }
        if (a.casas.length === 0)
            erros.push(`área folha ${a.id} vazia`);
    }
    const fl = (p) => folha.get(`${p.x},${p.y}`) ?? null;
    const paredes = new Set(m.paredes.map(kb));
    const portas = new Set(m.portas.map(p => kb(p.borda)));
    for (const b of m.paredes) {
        const [a, c] = casasDaBorda(b);
        const fa = fl(a);
        if (fa !== null && fa === fl(c))
            erros.push(`parede dentro da área ${fa} em ${kb(b)}`);
    }
    for (const p of m.portas) {
        unico(p.id);
        const [a, c] = casasDaBorda(p.borda);
        const fa = fl(a), fc = fl(c);
        const [x, y] = p.areas;
        if (!((fa === x && fc === y) || (fa === y && fc === x)))
            erros.push(`porta ${p.id} não separa ${x}/${y} (vê ${fa}/${fc})`);
        for (const id of p.areas)
            if (id !== null && !porId.has(id))
                erros.push(`porta ${p.id} com área inexistente`);
    }
    // alcance: a partir de casas sem área (lado de fora) ou, sem elas, da primeira folha
    const passa = (a, b) => {
        const ch = kb(bordaEntre(a, b));
        return !paredes.has(ch) || portas.has(ch);
    };
    const visto = new Set();
    const fila = [];
    for (let y = 0; y < m.altura; y++)
        for (let x = 0; x < m.largura; x++)
            if (andavel(x, y) && fl({ x, y }) === null)
                fila.push({ x, y });
    if (fila.length === 0) {
        const primeira = m.areas.find(a => !comFilhas.has(a.id));
        if (primeira?.casas[0])
            fila.push(primeira.casas[0]);
    }
    for (const p of fila)
        visto.add(`${p.x},${p.y}`);
    while (fila.length > 0) {
        const p = fila.pop();
        for (const d of VIZ4) {
            const v = { x: p.x + d.x, y: p.y + d.y };
            const ch = `${v.x},${v.y}`;
            if (!dentro(v.x, v.y) || visto.has(ch) || !andavel(v.x, v.y) || !passa(p, v))
                continue;
            visto.add(ch);
            fila.push(v);
        }
    }
    const alcancadas = new Set();
    for (const ch of visto) {
        const f = folha.get(ch);
        if (f)
            alcancadas.add(f);
    }
    for (const a of m.areas)
        if (!comFilhas.has(a.id) && !alcancadas.has(a.id))
            erros.push(`área ${a.id} inalcançável`);
    // objetos
    const casasPorta = m.portas.flatMap(p => casasDaBorda(p.borda));
    for (const o of m.objetos) {
        unico(o.id);
        if (o.area !== null && !porId.has(o.area))
            erros.push(`objeto ${o.id} com área inexistente`);
        if (o.pos.x < 0 || o.pos.y < 0 || o.pos.x > m.largura || o.pos.y > m.altura)
            erros.push(`objeto ${o.id} fora do mapa`);
        const giro = ((o.rotacao % 180) + 180) % 180 === 90;
        const w = giro ? o.tamanho.h : o.tamanho.w, h = giro ? o.tamanho.w : o.tamanho.h;
        const e = 1e-6;
        for (const c of casasPorta) {
            if (o.pos.x - w / 2 < c.x + 1 - e && o.pos.x + w / 2 > c.x + e && o.pos.y - h / 2 < c.y + 1 - e && o.pos.y + h / 2 > c.y + e) {
                erros.push(`objeto ${o.id} bloqueia porta em ${c.x},${c.y}`);
            }
        }
    }
    return erros;
}
export const LADOS = ["n", "s", "l", "o"];
export const OPOSTO = { n: "s", s: "n", l: "o", o: "l" };
