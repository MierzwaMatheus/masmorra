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
export const CENARIOS = ["masmorra", "caverna", "floresta", "casa", "vila", "cidade", "navio", "cemiterio"];
export const TERRENOS = ["#", ".", "=", "~", "W", "C", "D"];
export const LIMITE_LADO_V2 = 120;
