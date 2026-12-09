import { describe, expect, it } from "vitest";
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

  it("tem mar em volta, convés, cabines com porta para o convés e mastros", () => {
    const m = gerarNavio({ cenario: "navio", semente: "x", tamanho: "medio", tema: "galeao" });
    expect(m.terreno[0]).toMatch(/^#+$/);
    const conves = m.areas.find(a => a.tipo === "conves");
    const cabines = m.areas.filter(a => a.tipo === "cabine");
    expect(cabines.length).toBeGreaterThanOrEqual(2);
    for (const cab of cabines) expect(m.portas.some(p => p.areas.includes(cab.id) && p.areas.includes(conves?.id ?? ""))).toBe(true);
    expect(m.objetos.filter(o => o.tipo === "mastro").every(o => o.cobertura === "T")).toBe(true);
    expect(m.objetos.some(o => o.tipo === "leme")).toBe(true);
  });

  it("o casco contra o mar não tem parede", () => {
    for (const tamanho of TAMANHOS) {
      const m = gerarNavio({ cenario: "navio", semente: `casco-${tamanho}`, tamanho });
      const mar = (x: number, y: number) => (m.terreno[y]?.[x] ?? "#") === "#";
      for (const b of m.paredes) {
        const outra = b.lado === "n" ? { x: b.x, y: b.y - 1 } : { x: b.x - 1, y: b.y };
        expect(mar(b.x, b.y) || mar(outra.x, outra.y), `parede no mar (${b.x},${b.y},${b.lado})`).toBe(false);
      }
    }
  });

  it("gera arquétipos distintos entre sementes diferentes", () => {
    const perfis = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const m = gerarNavio({ cenario: "navio", semente: `var-${i}`, tamanho: "medio" });
      const cab = m.areas.filter(a => a.tipo === "cabine").length;
      const mastros = m.objetos.filter(o => o.tipo === "mastro").length;
      const agua = m.terreno.some(l => l.includes("~"));
      perfis.add(`${cab}:${mastros}:${agua}`);
    }
    expect(perfis.size).toBeGreaterThanOrEqual(4);
  });

  it("o tema pirata acrescenta canhões", () => {
    const conta = (tema?: string) => gerarNavio({ cenario: "navio", semente: "p", tamanho: "grande", tema }).objetos.filter(o => o.tipo === "canhao").length;
    expect(conta("pirata")).toBeGreaterThan(conta("mercante"));
  });

  it("é determinístico", () => {
    const op = { cenario: "navio" as const, semente: "det", tamanho: "grande" as const };
    expect(JSON.stringify(gerarNavio(op))).toBe(JSON.stringify(gerarNavio(op)));
  });
});
