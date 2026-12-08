import { describe, expect, it } from "vitest";
import type { Grade } from "../tipos";
import { hashPos, mascaraVizinhos } from "./mascara.js";

export function grade(casas: string[]): Grade {
  return {
    versao: 1, semente: "t", largura: casas[0]!.length, altura: casas.length,
    casas, salas: [], corredores: [], portas: [], objetos: [],
  };
}

describe("mascaraVizinhos", () => {
  const g = grade(["WWW", "W.W", "WWW"]);
  it("canto superior esquerdo: só leste e sul", () => {
    expect(mascaraVizinhos(g, { x: 0, y: 0 }, "W")).toBe(2 | 4);
  });
  it("canto inferior direito: só norte e oeste", () => {
    expect(mascaraVizinhos(g, { x: 2, y: 2 }, "W")).toBe(1 | 8);
  });
  it("borda de cima no meio: leste e oeste (sul é chão)", () => {
    expect(mascaraVizinhos(g, { x: 1, y: 0 }, "W")).toBe(2 | 8);
  });
  it('chão isolado: nenhum vizinho "."', () => {
    expect(mascaraVizinhos(g, { x: 1, y: 1 }, ".")).toBe(0);
  });
  it("todos os quatro vizinhos = 15", () => {
    expect(mascaraVizinhos(grade([".W.", "WWW", ".W."]), { x: 1, y: 1 }, "W")).toBe(15);
  });
  it("grade 1x1 não tem vizinhos", () => {
    expect(mascaraVizinhos(grade(["#"]), { x: 0, y: 0 }, "#")).toBe(0);
  });
});

describe("hashPos", () => {
  it("é determinístico e varia com a posição", () => {
    expect(hashPos(3, 4)).toBe(hashPos(3, 4));
    const vals = new Set<number>();
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) vals.add(hashPos(x, y));
    expect(vals.size).toBeGreaterThan(20);
  });
});
