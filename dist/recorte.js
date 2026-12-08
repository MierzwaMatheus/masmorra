import { anelDe, chave, vizinhos4 } from "./util.js";
/**
 * Recorte da grade para um jogador (o servidor chama isto antes de mandar a masmorra).
 *
 * Fica visível: interior das salas visíveis, o anel de parede delas, os corredores cujo dono é uma
 * sala visível, as portas não secretas que encostam numa sala ou corredor visível e as portas
 * secretas cujo id está em `portasSecretasVisiveis`. Todo o resto vira rocha `#`.
 *
 * Para não vazar nada:
 * - abertura no anel de sala visível que não está liberada (porta secreta oculta) aparece como `W`;
 * - na porta mantida, o id de sala oculta vira null (a sala visível vai para `salas[0]`); porta
 *   secreta liberada que não encosta em nenhuma sala visível é descartada (não há como descrevê-la);
 * - `semente` vira "" (com ela dava para regerar a masmorra inteira).
 * O resultado NÃO precisa passar em `validarGrade`.
 */
export function recortarParaJogador(g, salasVisiveis, portasSecretasVisiveis) {
    const salas = g.salas.filter(s => salasVisiveis.has(s.id));
    const visiveis = new Set(salas.map(s => s.id));
    const corredores = g.corredores.filter(c => visiveis.has(c.sala));
    const area = new Set();
    for (const s of salas)
        for (const p of s.casas)
            area.add(chave(p));
    for (const c of corredores)
        for (const p of c.casas)
            area.add(chave(p));
    const portas = [];
    for (const p of g.portas) {
        const libera = p.secreta ? portasSecretasVisiveis.has(p.id) : vizinhos4(p.pos).some(v => area.has(chave(v)));
        if (!libera)
            continue;
        const ids = p.salas.filter((id) => id !== null && visiveis.has(id));
        const primeira = ids[0];
        if (!primeira)
            continue;
        portas.push({ id: p.id, pos: { ...p.pos }, salas: [primeira, ids[1] ?? null], secreta: p.secreta });
    }
    const linhas = Array.from({ length: g.altura }, () => Array.from({ length: g.largura }, () => "#"));
    const copiar = (x, y) => {
        const c = g.casas[y]?.[x];
        if (c !== undefined && linhas[y])
            linhas[y][x] = c;
    };
    for (const s of salas) {
        for (const p of anelDe(s.retangulo)) {
            const c = g.casas[p.y]?.[p.x];
            if (c !== undefined && linhas[p.y])
                linhas[p.y][p.x] = c === "#" ? "#" : "W";
        }
    }
    for (const k of area) {
        const [x, y] = k.split(",").map(Number);
        copiar(x, y);
    }
    for (const p of portas)
        copiar(p.pos.x, p.pos.y);
    return {
        versao: 1,
        semente: "",
        largura: g.largura,
        altura: g.altura,
        casas: linhas.map(l => l.join("")),
        salas: salas.map(s => ({ ...s, retangulo: { ...s.retangulo }, casas: s.casas.map(p => ({ ...p })) })),
        corredores: corredores.map(c => ({ ...c, casas: c.casas.map(p => ({ ...p })) })),
        portas,
        objetos: g.objetos.filter(o => visiveis.has(o.sala)).map(o => ({ ...o, pos: { ...o.pos } })),
    };
}
