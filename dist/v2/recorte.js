/**
 * Recorte do mapa v2 para o jogador: só sobra o que as áreas visíveis mostram.
 * Não vaza id, nome nem forma de área oculta.
 */
import { casasDaBorda, chave, dentro } from "./base.js";
/**
 * Mantém as casas das áreas listadas (as filhas não entram sozinhas: liste-as também) com o terreno real;
 * todo o resto vira "#". Fica: parede que toca casa visível; porta não secreta com ao menos um lado visível
 * e porta secreta listada (com ao menos um lado visível) — o id da área oculta do outro lado vira null;
 * objetos de área visível; luzes sobre casa visível. Zera `semente`.
 */
export function recortarMapaParaJogador(m, areasVisiveis, portasSecretasVisiveis) {
    const areas = m.areas.filter(a => areasVisiveis.has(a.id));
    const visiveis = new Set();
    for (const a of areas)
        for (const c of a.casas)
            visiveis.add(chave(c));
    const vis = (x, y) => visiveis.has(`${x},${y}`);
    const terreno = m.terreno.map((linha, y) => {
        let s = "";
        for (let x = 0; x < linha.length; x++)
            s += vis(x, y) ? linha[x] : "#";
        return s;
    });
    const tocaVisivel = (b) => casasDaBorda(b).some(c => dentro(m, c.x, c.y) && vis(c.x, c.y));
    const paredes = m.paredes.filter(tocaVisivel).map(b => ({ ...b }));
    const portas = [];
    for (const p of m.portas) {
        if (p.tipo === "secreta" && !portasSecretasVisiveis.has(p.id))
            continue;
        const ladoVisivel = p.areas.some(id => id !== null && areasVisiveis.has(id));
        if (!ladoVisivel || !tocaVisivel(p.borda))
            continue;
        portas.push({
            id: p.id,
            borda: { ...p.borda },
            areas: p.areas.map(id => (id !== null && areasVisiveis.has(id) ? id : null)),
            tipo: p.tipo,
        });
    }
    const pai = (id) => (id !== undefined && areasVisiveis.has(id) ? id : undefined);
    return {
        versao: 2,
        cenario: m.cenario,
        semente: "",
        largura: m.largura,
        altura: m.altura,
        terreno,
        paredes,
        portas,
        areas: areas.map(a => {
            const p = pai(a.pai);
            return {
                id: a.id,
                nome: a.nome,
                tipo: a.tipo,
                ...(a.funcao !== undefined ? { funcao: a.funcao } : {}),
                ...(p !== undefined ? { pai: p } : {}),
                casas: a.casas.map(c => ({ ...c })),
            };
        }),
        objetos: m.objetos
            .filter(o => o.area !== null && areasVisiveis.has(o.area))
            .map(o => ({ ...o, pos: { ...o.pos }, tamanho: { ...o.tamanho } })),
        luzes: m.luzes
            .filter(l => vis(Math.floor(l.pos.x), Math.floor(l.pos.y)))
            .map(l => ({ ...l, pos: { ...l.pos } })),
    };
}
