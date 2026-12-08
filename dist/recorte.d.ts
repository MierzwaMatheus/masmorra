import type { Grade } from "./tipos.js";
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
export declare function recortarParaJogador(g: Grade, salasVisiveis: ReadonlySet<string>, portasSecretasVisiveis: ReadonlySet<string>): Grade;
