import { type Grade } from "./tipos.js";
/**
 * Lista as violações das invariantes da grade (lista vazia = grade válida).
 *
 * Áreas: cada casa de chão (`.`, `D`, `H`, `Q`, `T`) pertence a exatamente uma área — o interior
 * de uma sala, um trecho de corredor ou uma porta (a casa da porta não entra em sala nem corredor).
 * A "área de uma sala X", para conferir portas, é o interior de X mais os corredores cujo dono é X.
 * Alcance: andando em 4 direções a partir da primeira casa livre de `s1`, toda casa de chão é
 * alcançável; `W`, `C` e `#` bloqueiam, `D/H/Q/T` não (como no Antares).
 */
export declare function validarGrade(g: Grade): string[];
