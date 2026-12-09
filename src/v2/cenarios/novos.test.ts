import { describe, expect, it } from "vitest";
import { gerarMapa } from "../gerar.js";
import { LIMITE_LADO_V2, type Cenario, type Tamanho } from "../tipos.js";
import { validarMinimo } from "./_construcao.js";

const NOVOS: readonly Cenario[] = [
  "estrada", "acampamento", "ruinas", "templo", "taverna", "torre",
  "pantano", "costa", "deserto", "oasis", "desfiladeiro",
  "mina", "esgoto", "forte", "arena",
];
const TAMANHOS: Tamanho[] = ["pequeno", "medio", "grande"];

describe("novos cenários v2", () => {
  for (const cenario of NOVOS) {
    it(`${cenario} é válido e determinístico em 15 sementes × 3 tamanhos`, () => {
      for (const tamanho of TAMANHOS) {
        for (let i = 0; i < 15; i++) {
          const m = gerarMapa({ cenario, semente: `${cenario}-${i}`, tamanho });
          expect(validarMinimo(m), `${cenario} ${tamanho} #${i}`).toEqual([]);
          expect(m.cenario).toBe(cenario);
          expect(m.largura).toBeLessThanOrEqual(LIMITE_LADO_V2);
          expect(m.altura).toBeLessThanOrEqual(LIMITE_LADO_V2);
          expect(m.areas.length).toBeGreaterThanOrEqual(1);
        }
      }
      const a = gerarMapa({ cenario, semente: "det", tamanho: "medio" });
      const b = gerarMapa({ cenario, semente: "det", tamanho: "medio" });
      expect(a).toEqual(b);
    });
  }
});
