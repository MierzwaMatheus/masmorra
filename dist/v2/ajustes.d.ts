import { type AcaoAjuste, type Mapa, type ResultadoAjusteV2 } from "./tipos.js";
/** Aplica um ajuste pontual. Com `erro`, `mapa` é o original, sem mudança. */
export declare function ajustarMapa(mapa: Mapa, acao: AcaoAjuste): ResultadoAjusteV2;
