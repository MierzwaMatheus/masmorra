import { describe, expect, it } from "vitest";
import {
  alcance,
  bordaEntre,
  bordaValida,
  casasDaBorda,
  chaveBorda,
  componentes,
  contornoDeArea,
  criarGrade,
  deLinhas,
  escrever,
  floodFill,
  ler,
  normalizarBorda,
  paraLinhas,
} from "./base.js";

describe("bordas canônicas", () => {
  it("normaliza sul e leste para norte e oeste da vizinha", () => {
    expect(normalizarBorda(2, 3, "s")).toEqual({ x: 2, y: 4, lado: "n" });
    expect(normalizarBorda(2, 3, "l")).toEqual({ x: 3, y: 3, lado: "o" });
    expect(normalizarBorda(2, 3, "n")).toEqual({ x: 2, y: 3, lado: "n" });
    expect(normalizarBorda(2, 3, "o")).toEqual({ x: 2, y: 3, lado: "o" });
  });

  it("a borda entre duas casas é a mesma nos dois sentidos", () => {
    const a = { x: 4, y: 4 };
    for (const b of [{ x: 5, y: 4 }, { x: 3, y: 4 }, { x: 4, y: 5 }, { x: 4, y: 3 }])
      expect(bordaEntre(a, b)).toEqual(bordaEntre(b, a));
    expect(bordaEntre(a, { x: 5, y: 4 })).toEqual(normalizarBorda(4, 4, "l"));
    expect(bordaEntre(a, { x: 4, y: 5 })).toEqual(normalizarBorda(4, 4, "s"));
    expect(() => bordaEntre(a, { x: 5, y: 5 })).toThrow();
  });

  it("casasDaBorda devolve as duas casas separadas", () => {
    expect(casasDaBorda({ x: 2, y: 3, lado: "n" })).toEqual([{ x: 2, y: 2 }, { x: 2, y: 3 }]);
    expect(casasDaBorda({ x: 2, y: 3, lado: "o" })).toEqual([{ x: 1, y: 3 }, { x: 2, y: 3 }]);
  });

  it("aceita as bordas externas da direita e de baixo", () => {
    const g = { largura: 4, altura: 3 };
    expect(bordaValida(g, { x: 4, y: 0, lado: "o" })).toBe(true);
    expect(bordaValida(g, { x: 0, y: 3, lado: "n" })).toBe(true);
    expect(bordaValida(g, { x: 4, y: 0, lado: "n" })).toBe(false);
    expect(bordaValida(g, { x: 0, y: 3, lado: "o" })).toBe(false);
  });
});

describe("grade", () => {
  it("lê fora da grade como maciço e converte de/para linhas", () => {
    const g = criarGrade(3, 2, ".");
    escrever(g, 1, 1, "~");
    expect(ler(g, -1, 0)).toBe("#");
    expect(paraLinhas(g)).toEqual(["...", ".~."]);
    expect(deLinhas(paraLinhas(g))).toEqual(g);
  });

  it("flood fill e componentes em 4-vizinhança", () => {
    const g = deLinhas(["..#.", "#.#.", "..#."]);
    const passa = (x: number, y: number) => ler(g, x, y) === ".";
    expect(floodFill(g, { x: 0, y: 0 }, passa).size).toBe(5);
    expect(componentes(g, passa).map(c => c.length)).toEqual([5, 3]);
  });
});

describe("alcance (BFS com paredes nas bordas)", () => {
  const g = deLinhas(["....", "....", "...W"]);

  it("parede numa borda corta a passagem só ali", () => {
    // parede vertical inteira entre x=1 e x=2
    const paredes = new Set([0, 1, 2].map(y => chaveBorda({ x: 2, y, lado: "o" })));
    const r = alcance(g, { x: 0, y: 0 }, paredes);
    expect(r.size).toBe(6);
    // abre uma passagem (porta) no meio
    paredes.delete(chaveBorda({ x: 2, y: 1, lado: "o" }));
    expect(alcance(g, { x: 0, y: 0 }, paredes).size).toBe(11); // a água funda bloqueia
  });

  it("contorno de área cobre as bordas para fora, inclusive a borda da grade", () => {
    const b = contornoDeArea([{ x: 0, y: 0 }, { x: 1, y: 0 }]);
    expect(b).toHaveLength(6);
    expect(b.map(chaveBorda)).toContain("2,0,o");
    expect(b.map(chaveBorda)).toContain("0,1,n");
  });
});
