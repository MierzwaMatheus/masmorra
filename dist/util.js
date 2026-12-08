/** Chave textual de uma posição, para usar em Set/Map. */
export const chave = (p) => `${p.x},${p.y}`;
export const VIZINHOS4 = [
    { x: 0, y: -1 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: -1, y: 0 },
];
export const vizinhos4 = (p) => VIZINHOS4.map(d => ({ x: p.x + d.x, y: p.y + d.y }));
/** Casas que bloqueiam passagem (como no `connected` do Antares, mais a rocha). */
export const bloqueia = (c) => c === undefined || c === "W" || c === "C" || c === "#";
/** Casas de chão: precisam pertencer a exatamente uma área. */
export const ehChao = (c) => c === "." || c === "D" || c === "H" || c === "Q" || c === "T";
/** Cópia profunda (a grade é JSON puro). */
export const clonar = (g) => JSON.parse(JSON.stringify(g));
export const paraMapa = (casas) => casas.map(l => [...l]);
export const deMapa = (m) => m.map(l => l.join(""));
export const dentro = (g, p) => p.x >= 0 && p.y >= 0 && p.x < g.largura && p.y < g.altura;
export const casaEm = (g, p) => g.casas[p.y]?.[p.x];
/** Casas de um retângulo, linha a linha. */
export function casasDe(r) {
    const out = [];
    for (let y = r.y; y < r.y + r.h; y++)
        for (let x = r.x; x < r.x + r.w; x++)
            out.push({ x, y });
    return out;
}
/** Anel de parede em volta do interior `r` (inclui os cantos). */
export function anelDe(r) {
    const out = [];
    for (let y = r.y - 1; y <= r.y + r.h; y++)
        for (let x = r.x - 1; x <= r.x + r.w; x++)
            if (y === r.y - 1 || y === r.y + r.h || x === r.x - 1 || x === r.x + r.w)
                out.push({ x, y });
    return out;
}
export const ehCanto = (r, p) => (p.x === r.x - 1 || p.x === r.x + r.w) && (p.y === r.y - 1 || p.y === r.y + r.h);
/** Próximo id livre com o prefixo (`p`, `o`...): maior número usado + 1. */
export function proximoId(prefixo, ids) {
    let max = 0;
    for (const id of ids) {
        const m = new RegExp(`^${prefixo}(\\d+)$`).exec(id);
        if (m)
            max = Math.max(max, Number(m[1]));
    }
    return `${prefixo}${max + 1}`;
}
/** Hash FNV-1a (32 bits, hex) de um texto: usado para congelar a saída nos testes. */
export function hashTexto(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++)
        h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return (h >>> 0).toString(16).padStart(8, "0");
}
