import { describe, expect, it } from "vitest";
import { hashTexto } from "../../util.js";
import { LIMITE_LADO_V2, type Tamanho } from "../tipos.js";
import { validarMinimo } from "./_construcao.js";
import { gerarNavio } from "./navio.js";

const TAMANHOS: Tamanho[] = ["pequeno", "medio", "grande"];

describe("gerarNavio", () => {
  it("é válido em 50 sementes × 3 tamanhos", () => {
    for (const tamanho of TAMANHOS) for (let i = 0; i < 50; i++) {
      const m = gerarNavio({ cenario: "navio", semente: `n${i}`, tamanho, tema: i % 5 === 0 ? "pirata" : undefined });
      expect(validarMinimo(m), `${tamanho} n${i}`).toEqual([]);
      expect(m.largura).toBeLessThanOrEqual(LIMITE_LADO_V2);
      expect(m.largura).toBeGreaterThanOrEqual(50);
      expect(m.largura).toBeLessThanOrEqual(80);
      expect(m.altura).toBeGreaterThanOrEqual(20);
      expect(m.altura).toBeLessThanOrEqual(30);
    }
  });

  it("tem mar em volta, convés, cabines com porta para o convés, mastros, leme e canhões", () => {
    const m = gerarNavio({ cenario: "navio", semente: "x", tamanho: "medio" });
    expect(m.terreno[0]).toMatch(/^#+$/);
    const conves = m.areas.find(a => a.tipo === "conves");
    const cabines = m.areas.filter(a => a.tipo === "cabine");
    expect(cabines.length).toBeGreaterThanOrEqual(4);
    for (const cab of cabines) expect(m.portas.some(p => p.areas.includes(cab.id) && p.areas.includes(conves?.id ?? ""))).toBe(true);
    expect(m.objetos.filter(o => o.tipo === "mastro").every(o => o.cobertura === "T")).toBe(true);
    expect(m.objetos.some(o => o.tipo === "leme")).toBe(true);
    expect(m.objetos.filter(o => o.tipo === "canhao").length).toBeGreaterThanOrEqual(4);
  });

  it("o tema pirata acrescenta canhões", () => {
    const conta = (tema?: string) => gerarNavio({ cenario: "navio", semente: "p", tamanho: "grande", tema }).objetos.filter(o => o.tipo === "canhao").length;
    expect(conta("pirata")).toBeGreaterThan(conta());
  });

  it("é determinístico", () => {
    const op = { cenario: "navio" as const, semente: "det", tamanho: "grande" as const };
    expect(JSON.stringify(gerarNavio(op))).toBe(JSON.stringify(gerarNavio(op)));
  });

  it("tem saída congelada (hash do JSON) para 3 sementes", () => {
    const hashes = [
      { cenario: "navio" as const, semente: "navio-1", tamanho: "pequeno" as const },
      { cenario: "navio" as const, semente: "codice" },
      { cenario: "navio" as const, semente: "antares", tamanho: "grande" as const, tema: "pirata" },
    ].map(op => hashTexto(JSON.stringify(gerarNavio(op))));
    expect(hashes).toEqual(["5457530a", "c085522c", "99425e31"]);
  });
});
