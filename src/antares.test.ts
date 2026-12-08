import { describe, expect, it } from "vitest";
import { paraMascaraAntares } from "./antares.js";
import { gerarMasmorra, gerarSala } from "./gerar.js";
import { fixtura } from "./teste.fixtura.js";

const linhas = (m: string) => m.slice(1).split("\n");

describe("paraMascaraAntares", () => {
  it("recorta o interior da sala", () => {
    expect(paraMascaraAntares(fixtura(), "s2")).toBe("\n...\n...\n...");
    expect(paraMascaraAntares(fixtura(), "s3")).toBe("\n...\n...");
  });

  it("converte a grade inteira com # virando W e só letras do Antares", () => {
    const g = gerarMasmorra({ semente: "antares", salas: 8 });
    const m = paraMascaraAntares(g);
    expect(m.startsWith("\n")).toBe(true);
    const ls = linhas(m);
    expect(ls).toHaveLength(g.altura);
    for (const l of ls) {
      expect(l).toMatch(/^[.WCDHQT]+$/);
      expect(l).toHaveLength(g.largura);
    }
    for (const s of g.salas)
      for (const l of linhas(paraMascaraAntares(g, s.id))) {
        expect(l).toMatch(/^[.WCDHQT]+$/);
        expect(l).toHaveLength(s.retangulo.w);
      }
  });

  it("sala avulsa 12×7 vira um tabuleiro do Antares", () => {
    const ls = linhas(paraMascaraAntares(gerarSala({ semente: "tab", largura: 12, altura: 7 })));
    expect(ls).toHaveLength(7);
    for (const l of ls) expect(l).toMatch(/^[.WCDHQT]{12}$/);
  });

  it("recusa sala inexistente", () => {
    expect(() => paraMascaraAntares(fixtura(), "s9")).toThrow(/não existe/);
  });
});
