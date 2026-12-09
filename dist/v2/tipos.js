/**
 * Contrato v2 do mapa. Mudanças só com o principal.
 *
 * Diferenças da v1:
 * - um gerador por CENÁRIO (masmorra, caverna, floresta, casa, vila, cidade, navio, cemiterio);
 * - paredes e portas ficam nas BORDAS entre casas (parede fina), não ocupam casa;
 * - "área" no lugar de "sala": sala, cômodo, clareira, rua, praça, construção, convés…; áreas podem ter pai
 *   (cômodo dentro de construção), e é a unidade que o mestre revela;
 * - objetos com posição fracionária, tamanho, rotação e efeito tático (cobertura) — árvore, mesa, cama, baú, fogueira;
 * - luzes (brilho de fogueira, lareira, vela).
 * O desenho é feito por código (traço), sem tileset obrigatório.
 */
export const CENARIOS = [
    "masmorra", "caverna", "floresta", "casa", "vila", "cidade", "navio", "cemiterio",
    "estrada", "acampamento", "ruinas", "templo", "taverna", "torre",
    "pantano", "costa", "deserto", "oasis", "desfiladeiro",
    "mina", "esgoto", "forte", "arena",
];
export const TERRENOS = ["#", ".", "=", "~", "W", "C", "D"];
export const CENARIOS_MULTI_ANDAR = ["torre", "taverna", "navio", "masmorra"];
/** Limites mínimo e máximo de `quantidade` por cenário e tamanho; null = cenário não usa quantidade. */
export const LIMITES_QUANTIDADE = {
    masmorra: { pequeno: { min: 2, max: 7 }, medio: { min: 3, max: 11 }, grande: { min: 4, max: 16 } },
    caverna: { pequeno: { min: 1, max: 2 }, medio: { min: 1, max: 3 }, grande: { min: 1, max: 4 } },
    floresta: { pequeno: { min: 1, max: 3 }, medio: { min: 2, max: 4 }, grande: { min: 3, max: 6 } },
    casa: { pequeno: { min: 1, max: 6 }, medio: { min: 2, max: 9 }, grande: { min: 3, max: 12 } },
    vila: { pequeno: { min: 2, max: 10 }, medio: { min: 4, max: 16 }, grande: { min: 6, max: 22 } },
    cidade: { pequeno: { min: 15, max: 90 }, medio: { min: 30, max: 140 }, grande: { min: 50, max: 210 } },
    cemiterio: { pequeno: { min: 1, max: 3 }, medio: { min: 1, max: 5 }, grande: { min: 1, max: 7 } },
    acampamento: { pequeno: { min: 2, max: 6 }, medio: { min: 3, max: 9 }, grande: { min: 4, max: 12 } },
    ruinas: { pequeno: { min: 2, max: 4 }, medio: { min: 3, max: 6 }, grande: { min: 4, max: 8 } },
    pantano: { pequeno: { min: 2, max: 5 }, medio: { min: 3, max: 8 }, grande: { min: 4, max: 10 } },
    oasis: { pequeno: { min: 1, max: 3 }, medio: { min: 1, max: 4 }, grande: { min: 2, max: 6 } },
    mina: { pequeno: { min: 2, max: 5 }, medio: { min: 3, max: 8 }, grande: { min: 4, max: 12 } },
    navio: null,
    estrada: null,
    templo: null,
    taverna: null,
    torre: null,
    costa: null,
    deserto: null,
    desfiladeiro: null,
    esgoto: null,
    forte: null,
    arena: null,
};
export function limitesQuantidade(cenario, tamanho = "medio") {
    const porTamanho = LIMITES_QUANTIDADE[cenario];
    return porTamanho ? porTamanho[tamanho] : null;
}
export function rotuloNivel(nivel) {
    return nivel === 0 ? "T" : String(nivel);
}
export const LIMITE_LADO_V2 = 120;
