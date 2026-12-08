import type { Grade } from "./tipos.js";
/**
 * Recorte no formato `mapMask` do Antares: `'\n' + linhas.join('\n')`.
 * Com `salaId`, só o interior (retângulo) da sala; sem, a grade inteira. A rocha `#` vira parede
 * `W` (o Antares não conhece rocha). Lança erro se a sala não existir.
 */
export declare function paraMascaraAntares(g: Grade, salaId?: string): string;
