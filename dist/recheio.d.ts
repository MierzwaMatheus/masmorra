import { type Aleatorio } from "./rng.js";
import type { Pos, Retangulo } from "./tipos.js";
import { type Mapa } from "./util.js";
type Modulo = readonly [string, string, string];
export declare function modulosDo(bioma?: string): readonly Modulo[];
export declare function tiposDeObjeto(tema?: string): readonly string[];
/**
 * Recheia o interior `r` com módulos 3×3 (estilo `generateBoard`: sorteia vagas, módulo e espelho
 * 50%; até 30 tentativas, senão fica sem recheio). Só em salas com pelo menos 5×5: as vagas deixam
 * uma casa de folga junto às paredes. `protegidas` (casas ao lado de portas) ficam livres, e o
 * interior continua todo conexo. Muda `mapa` no lugar (mapa de trabalho do gerador).
 */
export declare function rechearInterior(mapa: Mapa, r: Retangulo, protegidas: ReadonlySet<string>, random: Aleatorio, modulos: readonly Modulo[]): void;
/** Sorteia posições de objetos em casas `.` do interior, fora das protegidas. */
export declare function sortearObjetos(mapa: Mapa, r: Retangulo, protegidas: ReadonlySet<string>, random: Aleatorio, tema?: string): {
    tipo: string;
    pos: Pos;
}[];
export {};
