import { describe, expect, it } from "vitest";
import { gerarMapa } from "./gerar.js";
import { validarMapa } from "./validar.js";
import { recortarMapaParaJogador } from "./recorte.js";
import { CENARIOS } from "./tipos.js";

describe("todos os cenários passam no validador oficial", () => {
  for (const cenario of CENARIOS) {
    it(cenario, () => {
      for (const tamanho of ["pequeno", "medio", "grande"] as const) {
        for (let i = 0; i < 8; i++) {
          const m = gerarMapa({ cenario, semente: `todos-${i}`, tamanho });
          expect(validarMapa(m), `${cenario}/${tamanho}/${i}`).toEqual([]);
        }
      }
    });
    it(`${cenario}: recorte com uma área não vaza as outras`, () => {
      const m = gerarMapa({ cenario, semente: "recorte", tamanho: "medio" });
      const folha = m.areas.find(a => !m.areas.some(o => o.pai === a.id))!;
      const r = recortarMapaParaJogador(m, new Set([folha.id]), new Set());
      const json = JSON.stringify(r);
      for (const a of m.areas) if (a.id !== folha.id) expect(json).not.toContain(`"${a.id}"`);
    });
  }
});
