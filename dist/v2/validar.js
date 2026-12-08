/**
 * Invariantes do `Mapa` v2. Devolve a lista de violações em pt-BR (vazia = válido).
 */
import { alcance, andavel, bordaValida, casasDaBorda, chave, chaveBorda, deLinhas, dentro, indice, ler, } from "./base.js";
import { LIMITE_LADO_V2, TERRENOS } from "./tipos.js";
const fmtBorda = (b) => `(${b.x},${b.y},${b.lado})`;
export function validarMapa(m) {
    const erros = [];
    const { largura, altura } = m;
    if (!Number.isInteger(largura) || !Number.isInteger(altura) || largura < 1 || altura < 1)
        return [`dimensões inválidas: ${largura}×${altura}`];
    if (largura > LIMITE_LADO_V2 || altura > LIMITE_LADO_V2)
        erros.push(`dimensões acima do limite ${LIMITE_LADO_V2}: ${largura}×${altura}`);
    if (m.terreno.length !== altura)
        return [...erros, `terreno com ${m.terreno.length} linhas, esperado ${altura}`];
    const letras = new Set(TERRENOS);
    m.terreno.forEach((linha, y) => {
        if (linha.length !== largura)
            erros.push(`linha ${y} com ${linha.length} letras, esperado ${largura}`);
        for (const c of linha)
            if (!letras.has(c))
                erros.push(`letra de terreno desconhecida "${c}" na linha ${y}`);
    });
    if (erros.length)
        return erros;
    const g = deLinhas(m.terreno);
    // ids únicos (áreas, portas e objetos no mesmo espaço)
    const ids = new Set();
    for (const id of [...m.areas.map(a => a.id), ...m.portas.map(p => p.id), ...m.objetos.map(o => o.id)]) {
        if (ids.has(id))
            erros.push(`id repetido: ${id}`);
        ids.add(id);
    }
    const areaPorId = new Map(m.areas.map(a => [a.id, a]));
    const temFilha = new Set(m.areas.flatMap(a => (a.pai ? [a.pai] : [])));
    for (const a of m.areas) {
        if (a.pai !== undefined && !areaPorId.has(a.pai))
            erros.push(`área ${a.id} com pai inexistente ${a.pai}`);
        if (a.casas.length === 0)
            erros.push(`área ${a.id} sem casas`);
    }
    // casa → áreas que a contêm
    const areasDaCasa = new Map();
    for (const a of m.areas) {
        const vistas = new Set();
        for (const c of a.casas) {
            if (!dentro(g, c.x, c.y)) {
                erros.push(`área ${a.id} com casa fora do mapa (${c.x},${c.y})`);
                continue;
            }
            if (vistas.has(chave(c))) {
                erros.push(`área ${a.id} com casa repetida (${c.x},${c.y})`);
                continue;
            }
            vistas.add(chave(c));
            const k = indice(g, c.x, c.y);
            const lista = areasDaCasa.get(k) ?? [];
            lista.push(a.id);
            areasDaCasa.set(k, lista);
        }
    }
    // Área agrupadora: mãe que contém casas das filhas (construção → cômodos). Mãe só "de revelação"
    // (sala → corredor vizinho) não agrupa e segue com as regras de folha.
    const agrupadora = new Set();
    for (const lista of areasDaCasa.values()) {
        for (const id of lista) {
            if (temFilha.has(id) && lista.some(o => o !== id && areaPorId.get(o)?.pai === id))
                agrupadora.add(id);
        }
    }
    for (const [k, lista] of areasDaCasa) {
        const x = k % largura;
        const y = Math.floor(k / largura);
        if (!andavel(ler(g, x, y)))
            continue;
        const folhas = lista.filter(id => !agrupadora.has(id));
        if (folhas.length > 1)
            erros.push(`casa (${x},${y}) em mais de uma área folha: ${folhas.join(", ")}`);
    }
    // paredes
    const paredes = new Set();
    for (const b of m.paredes) {
        if (!bordaValida(g, b)) {
            erros.push(`parede em borda inválida ${fmtBorda(b)}`);
            continue;
        }
        const k = chaveBorda(b);
        if (paredes.has(k))
            erros.push(`parede repetida ${fmtBorda(b)}`);
        paredes.add(k);
        const [c1, c2] = casasDaBorda(b);
        const a1 = dentro(g, c1.x, c1.y) ? areasDaCasa.get(indice(g, c1.x, c1.y)) ?? [] : [];
        const a2 = dentro(g, c2.x, c2.y) ? areasDaCasa.get(indice(g, c2.x, c2.y)) ?? [] : [];
        const comum = a1.filter(id => a2.includes(id) && !agrupadora.has(id));
        if (comum.length)
            erros.push(`parede ${fmtBorda(b)} dentro da área ${comum.join(", ")}`);
    }
    // portas
    for (const p of m.portas) {
        if (!bordaValida(g, p.borda)) {
            erros.push(`porta ${p.id} em borda inválida ${fmtBorda(p.borda)}`);
            continue;
        }
        if (paredes.has(chaveBorda(p.borda)))
            erros.push(`porta ${p.id} sobre uma parede ${fmtBorda(p.borda)}`);
        for (const id of p.areas)
            if (id !== null && !areaPorId.has(id))
                erros.push(`porta ${p.id} liga área inexistente ${id}`);
        const lados = casasDaBorda(p.borda).map(c => dentro(g, c.x, c.y) ? areasDaCasa.get(indice(g, c.x, c.y)) ?? [] : []);
        const confere = (id, lado) => (id === null ? lado.length === 0 : lado.includes(id));
        const [x, y] = p.areas;
        const ok = (confere(x, lados[0]) && confere(y, lados[1])) || (confere(x, lados[1]) && confere(y, lados[0]));
        if (!ok)
            erros.push(`porta ${p.id} ${fmtBorda(p.borda)} não separa ${x ?? "fora"} de ${y ?? "fora"}`);
    }
    // alcance a partir da primeira área (portas não estão em paredes; secreta conta como aberta)
    const primeira = m.areas[0];
    if (primeira) {
        const inicio = primeira.casas.find(c => dentro(g, c.x, c.y) && andavel(ler(g, c.x, c.y)));
        if (!inicio)
            erros.push(`área ${primeira.id} sem casa andável`);
        else {
            const visto = alcance(g, inicio, paredes);
            for (const a of m.areas) {
                const alcancada = a.casas.some(c => dentro(g, c.x, c.y) && visto.has(indice(g, c.x, c.y)));
                if (!alcancada)
                    erros.push(`área ${a.id} inalcançável a partir de ${primeira.id}`);
            }
        }
    }
    // objetos
    for (const o of m.objetos) {
        if (o.area !== null && !areaPorId.has(o.area))
            erros.push(`objeto ${o.id} em área inexistente ${o.area}`);
        if (!(o.pos.x >= 0 && o.pos.y >= 0 && o.pos.x <= largura && o.pos.y <= altura))
            erros.push(`objeto ${o.id} com centro fora do mapa (${o.pos.x},${o.pos.y})`);
        if (!(o.tamanho.w > 0 && o.tamanho.h > 0))
            erros.push(`objeto ${o.id} com tamanho inválido`);
    }
    for (const l of m.luzes)
        if (!(l.pos.x >= 0 && l.pos.y >= 0 && l.pos.x <= largura && l.pos.y <= altura && l.raio > 0))
            erros.push(`luz fora do mapa ou sem raio (${l.pos.x},${l.pos.y})`);
    return erros;
}
