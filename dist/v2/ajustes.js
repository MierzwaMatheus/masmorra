/**
 * Ajustes pontuais do `Mapa` v2: renomear área, pôr/tirar objeto, mudar o terreno de uma casa, pôr/tirar porta.
 * Puro: não muta a entrada. Todo resultado é revalidado com `validarMapa`; se quebrar, devolve o mapa original e `erro`.
 */
import { hashTexto } from "../util.js";
import { andavel, bordaValida, casasDaBorda, chave, chaveBorda, dentro, r2 } from "./base.js";
import { TERRENOS } from "./tipos.js";
import { validarMapa } from "./validar.js";
const clonar = (m) => JSON.parse(JSON.stringify(m));
const falha = (original, erro) => ({ mapa: original, erro });
const fmtPos = (p) => `(${p.x},${p.y})`;
const fmtBorda = (b) => `(${b.x},${b.y},${b.lado})`;
/** Próximo id no padrão já usado pela coleção (prefixo mais comum + maior número + 1), único no mapa todo. */
function proximoIdV2(idsDaColecao, todos, padrao) {
    const contagem = new Map();
    const maior = new Map();
    for (const id of idsDaColecao) {
        const m = /^(.*?)(\d+)$/.exec(id);
        if (!m)
            continue;
        const prefixo = m[1];
        contagem.set(prefixo, (contagem.get(prefixo) ?? 0) + 1);
        maior.set(prefixo, Math.max(maior.get(prefixo) ?? 0, Number(m[2])));
    }
    let prefixo = padrao;
    let melhor = 0;
    for (const [p, n] of contagem)
        if (n > melhor || (n === melhor && p < prefixo))
            [prefixo, melhor] = [p, n];
    let n = (maior.get(prefixo) ?? 0) + 1;
    while (todos.has(`${prefixo}${n}`))
        n++;
    return `${prefixo}${n}`;
}
const todosIds = (m) => new Set([...m.areas.map(a => a.id), ...m.portas.map(p => p.id), ...m.objetos.map(o => o.id)]);
/** Área folha de uma casa (a que não é mãe de outra que também contém a casa); null = fora de qualquer área. */
function folhaDaCasa(m, p) {
    const k = chave(p);
    const lista = m.areas.filter(a => a.casas.some(c => chave(c) === k));
    if (lista.length === 0)
        return null;
    const folha = lista.find(a => !lista.some(o => o.pai === a.id)) ?? lista[0];
    return folha.id;
}
const letra = (m, p) => dentro(m, p.x, p.y) ? m.terreno[p.y]?.[p.x] : undefined;
/** O objeto ocupa a casa? (retângulo girado aproximado pelo retângulo alinhado, com folga). */
function ocupa(o, c) {
    const giro = Math.abs(Math.round(o.rotacao / 90)) % 2 === 1;
    const w = giro ? o.tamanho.h : o.tamanho.w;
    const h = giro ? o.tamanho.w : o.tamanho.h;
    const sx = Math.min(o.pos.x + w / 2, c.x + 1) - Math.max(o.pos.x - w / 2, c.x);
    const sy = Math.min(o.pos.y + h / 2, c.y + 1) - Math.max(o.pos.y - h / 2, c.y);
    return sx > 0.15 && sy > 0.15;
}
function adicionarObjeto(m, acao) {
    const area = m.areas.find(a => a.id === acao.area);
    if (!area)
        return `área ${acao.area} não existe`;
    if (!acao.tipo.trim())
        return "o objeto precisa de um tipo";
    const tamanho = acao.tamanho ?? { w: 1, h: 1 };
    if (!(tamanho.w > 0 && tamanho.h > 0))
        return "tamanho do objeto inválido";
    let pos;
    if (acao.pos) {
        const casa = { x: Math.floor(acao.pos.x), y: Math.floor(acao.pos.y) };
        if (!area.casas.some(c => c.x === casa.x && c.y === casa.y))
            return `a posição ${fmtPos(acao.pos)} fica fora da área ${area.id}`;
        pos = { x: r2(acao.pos.x), y: r2(acao.pos.y) };
    }
    else {
        // Casas encostadas numa porta ficam livres para não bloquear a passagem.
        const juntoPorta = new Set(m.portas.flatMap(p => casasDaBorda(p.borda).map(chave)));
        const livres = area.casas.filter(c => andavel(letra(m, c)) && !juntoPorta.has(chave(c)) && !m.objetos.some(o => ocupa(o, c)));
        if (livres.length === 0)
            return `não há casa livre na área ${area.id}`;
        const base = area.casas.filter(c => andavel(letra(m, c)));
        const cx = base.reduce((s, c) => s + c.x + 0.5, 0) / base.length;
        const cy = base.reduce((s, c) => s + c.y + 0.5, 0) / base.length;
        const d = (c) => (c.x + 0.5 - cx) ** 2 + (c.y + 0.5 - cy) ** 2;
        const melhor = [...livres].sort((a, b) => d(a) - d(b) || a.y - b.y || a.x - b.x)[0];
        pos = { x: melhor.x + 0.5, y: melhor.y + 0.5 };
    }
    const id = proximoIdV2(m.objetos.map(o => o.id), todosIds(m), "o");
    const variacao = r2((parseInt(hashTexto(`${m.semente}:${id}`).slice(0, 8), 16) % 1000) / 1000);
    const objeto = {
        id,
        tipo: acao.tipo,
        pos,
        tamanho: { w: r2(tamanho.w), h: r2(tamanho.h) },
        rotacao: Math.round(acao.rotacao ?? 0),
        area: area.id,
        ...(acao.cobertura ? { cobertura: acao.cobertura } : {}),
        variacao,
    };
    m.objetos.push(objeto);
    return m;
}
function mudarTerreno(m, pos, terreno) {
    if (!TERRENOS.includes(terreno))
        return `terreno desconhecido "${terreno}"`;
    if (!Number.isInteger(pos.x) || !Number.isInteger(pos.y) || !dentro(m, pos.x, pos.y))
        return `casa ${fmtPos(pos)} fora do mapa`;
    const k = chave(pos);
    const naArea = m.areas.some(a => a.casas.some(c => chave(c) === k));
    if (andavel(terreno)) {
        if (!naArea)
            return `a casa ${fmtPos(pos)} ficaria andável fora de qualquer área`;
    }
    else {
        for (const a of m.areas)
            a.casas = a.casas.filter(c => chave(c) !== k);
        const vazia = m.areas.find(a => a.casas.length === 0);
        if (vazia)
            return `a área ${vazia.id} ficaria sem casas`;
    }
    const linha = m.terreno[pos.y];
    m.terreno[pos.y] = linha.slice(0, pos.x) + terreno + linha.slice(pos.x + 1);
    return m;
}
function colocarPorta(m, borda, tipo) {
    if (!bordaValida(m, borda))
        return `borda ${fmtBorda(borda)} inválida`;
    const kb = chaveBorda(borda);
    if (m.portas.some(p => chaveBorda(p.borda) === kb))
        return `já existe porta na borda ${fmtBorda(borda)}`;
    const [c1, c2] = casasDaBorda(borda);
    const lados = [c1, c2].map(c => (dentro(m, c.x, c.y) ? folhaDaCasa(m, c) : null));
    if (lados[0] === lados[1])
        return lados[0] === null
            ? `a borda ${fmtBorda(borda)} não toca nenhuma área`
            : `a borda ${fmtBorda(borda)} fica dentro da área ${lados[0]}`;
    for (const c of [c1, c2])
        if (dentro(m, c.x, c.y) && !andavel(letra(m, c)))
            return `a porta ${fmtBorda(borda)} daria em casa bloqueada ${fmtPos(c)}`;
    const id = proximoIdV2(m.portas.map(p => p.id), todosIds(m), "p");
    m.paredes = m.paredes.filter(b => chaveBorda(b) !== kb);
    m.portas.push({ id, borda: { x: borda.x, y: borda.y, lado: borda.lado }, areas: lados, tipo });
    return m;
}
function removerPorta(m, id) {
    const porta = m.portas.find(p => p.id === id);
    if (!porta)
        return `porta ${id} não existe`;
    m.portas = m.portas.filter(p => p.id !== id);
    const kb = chaveBorda(porta.borda);
    if (!m.paredes.some(b => chaveBorda(b) === kb))
        m.paredes.push({ ...porta.borda });
    return m;
}
function aplicar(m, acao) {
    switch (acao.acao) {
        case "renomear_area": {
            const area = m.areas.find(a => a.id === acao.area);
            if (!area)
                return `área ${acao.area} não existe`;
            if (!acao.nome.trim())
                return "o nome não pode ficar vazio";
            area.nome = acao.nome.trim();
            return m;
        }
        case "adicionar_objeto":
            return adicionarObjeto(m, acao);
        case "remover_objeto": {
            if (!m.objetos.some(o => o.id === acao.objeto))
                return `objeto ${acao.objeto} não existe`;
            m.objetos = m.objetos.filter(o => o.id !== acao.objeto);
            return m;
        }
        case "mudar_terreno":
            return mudarTerreno(m, acao.pos, acao.terreno);
        case "colocar_porta":
            return colocarPorta(m, acao.borda, acao.tipo);
        case "remover_porta":
            return removerPorta(m, acao.porta);
        default:
            return `ação desconhecida: ${acao.acao}`;
    }
}
/** Aplica um ajuste pontual. Com `erro`, `mapa` é o original, sem mudança. */
export function ajustarMapa(mapa, acao) {
    const r = aplicar(clonar(mapa), acao);
    if (typeof r === "string")
        return falha(mapa, r);
    const erros = validarMapa(r);
    if (erros.length)
        return falha(mapa, `o ajuste quebraria o mapa: ${erros.slice(0, 5).join("; ")}`);
    return { mapa: r };
}
