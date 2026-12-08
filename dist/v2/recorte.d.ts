import type { Mapa } from "./tipos.js";
/**
 * Mantém as casas das áreas listadas (as filhas não entram sozinhas: liste-as também) com o terreno real;
 * todo o resto vira "#". Fica: parede que toca casa visível; porta não secreta com ao menos um lado visível
 * e porta secreta listada (com ao menos um lado visível) — o id da área oculta do outro lado vira null;
 * objetos de área visível; luzes sobre casa visível. Zera `semente`.
 */
export declare function recortarMapaParaJogador(m: Mapa, areasVisiveis: ReadonlySet<string>, portasSecretasVisiveis: ReadonlySet<string>): Mapa;
