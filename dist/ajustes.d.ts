import { type Casa, type Direcao, type Grade, type Pos, type ResultadoAjuste } from "./tipos.js";
/**
 * Aumenta o interior da sala `casas` casas na direção. A parede daquele lado anda junto; as casas
 * novas (interior e parede) precisam ser rocha `#`. Não dá para empurrar uma parede que tem porta
 * ou passagem: a abertura ficaria dentro da sala.
 */
export declare function aumentarSala(g: Grade, salaId: string, direcao: Direcao, casas: number): ResultadoAjuste;
/**
 * Abre uma porta numa casa de parede `W`. A porta liga a sala cujo interior ela toca às outras
 * áreas vizinhas (outra sala ou corredor de outra sala); se só encostar em rocha ou na borda, é uma
 * porta para fora (`salas[1] = null`).
 */
export declare function colocarPorta(g: Grade, pos: Pos, secreta: boolean): ResultadoAjuste;
/** Põe um objeto na sala (em `pos` ou, sem `pos`, na primeira casa livre a partir do centro). */
export declare function adicionarObjeto(g: Grade, tipo: string, salaId: string, pos?: Pos): ResultadoAjuste;
export declare function removerObjeto(g: Grade, id: string): ResultadoAjuste;
/** Troca a letra de uma casa (ex.: pôr cobertura `H` numa sala). Rocha não vira chão solto. */
export declare function mudarCasa(g: Grade, pos: Pos, casa: Casa): ResultadoAjuste;
export declare function renomearSala(g: Grade, salaId: string, nome: string): ResultadoAjuste;
