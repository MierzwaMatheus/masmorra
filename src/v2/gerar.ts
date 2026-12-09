/** Entrada única da v2: despacha para o gerador do cenário. */
import { gerarCasa } from "./cenarios/casa.js";
import { gerarCemiterio } from "./cenarios/cemiterio.js";
import { gerarCaverna } from "./cenarios/caverna.js";
import { gerarCidade } from "./cenarios/cidade.js";
import { gerarFloresta } from "./cenarios/floresta.js";
import { gerarMasmorra } from "./cenarios/masmorra.js";
import { gerarNavio } from "./cenarios/navio.js";
import { gerarVila } from "./cenarios/vila.js";
import type { Cenario, Mapa, OpcoesMapa } from "./tipos.js";

const GERADORES: Record<Cenario, (opcoes: OpcoesMapa) => Mapa> = {
  masmorra: gerarMasmorra,
  caverna: gerarCaverna,
  floresta: gerarFloresta,
  casa: gerarCasa,
  vila: gerarVila,
  cidade: gerarCidade,
  navio: gerarNavio,
  cemiterio: gerarCemiterio,
};

/** Gera o mapa do cenário pedido. Determinístico: mesmas opções, mesmo mapa. */
export function gerarMapa(opcoes: OpcoesMapa): Mapa {
  const gerar = GERADORES[opcoes.cenario];
  if (!gerar) throw new Error(`cenário desconhecido: ${String(opcoes.cenario)}`);
  return gerar(opcoes);
}
