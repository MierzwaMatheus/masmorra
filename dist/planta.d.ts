import { type Aleatorio } from "./rng.js";
import type { Pos, Retangulo } from "./tipos.js";
import { type Mapa } from "./util.js";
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
export declare const REGIAO_MIN = 7;
export type Ligacao = {
    a: number;
    b: number;
    casas: Pos[];
    porta: Pos;
};
export type Planta = {
    mapa: Mapa;
    salas: Retangulo[];
    ligacoes: Ligacao[];
};
/** Tenta montar a planta; null se não couber (o chamador tenta de novo com outra semente/lado). */
export declare function planejar(lado: number, n: number, random: Aleatorio): Planta | null;
