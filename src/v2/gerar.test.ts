import { describe, expect, it } from "vitest";
import { gerarMapa } from "./gerar.js";
import { gerarCaverna } from "./cenarios/caverna.js";
import { gerarFloresta } from "./cenarios/floresta.js";
import { gerarMasmorra } from "./cenarios/masmorra.js";
import { validarMapa } from "./validar.js";

describe("gerarMapa", () => {
  it("despacha para o gerador do cenário", () => {
    for (const [cenario, f] of [["masmorra", gerarMasmorra], ["caverna", gerarCaverna], ["floresta", gerarFloresta]] as const) {
      const op = { cenario, semente: "despacho" } as const;
      const m = gerarMapa(op);
      expect(m).toEqual(f(op));
      expect(m.versao).toBe(2);
      expect(validarMapa(m)).toEqual([]);
    }
  });

  it("tamanhos aproximados: pequeno ~30, médio ~45, grande ~70 de lado", () => {
    for (const [tamanho, lado] of [["pequeno", 30], ["medio", 45], ["grande", 70]] as const)
      expect(gerarMapa({ cenario: "caverna", semente: "t", tamanho }).largura).toBe(lado);
  });

  it("recusa cenário desconhecido", () => {
    expect(() => gerarMapa({ cenario: "lua" as never, semente: "x" })).toThrow(/cenário desconhecido/);
  });
});
