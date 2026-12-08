import { describe, expect, it } from "vitest";
import { hashTexto } from "../../util.js";
import { LIMITE_LADO_V2, type Tamanho } from "../tipos.js";
import { validarMinimo } from "./_construcao.js";
import { gerarVila } from "./vila.js";

const TAMANHOS: Tamanho[] = ["pequeno", "medio", "grande"];

describe("gerarVila", () => {
  it("é válida em 50 sementes × 3 tamanhos", () => {
    for (const tamanho of TAMANHOS) for (let i = 0; i < 50; i++) {
      const m = gerarVila({ cenario: "vila", semente: `v${i}`, tamanho });
      expect(validarMinimo(m), `${tamanho} v${i}`).toEqual([]);
      expect(m.largura).toBeLessThanOrEqual(LIMITE_LADO_V2);
      expect(m.largura).toBeGreaterThanOrEqual(60);
      expect(m.largura).toBeLessThanOrEqual(90);
      const construcoes = m.areas.filter(a => a.tipo === "construcao").length;
      expect(construcoes, `${tamanho} v${i}`).toBeGreaterThanOrEqual(8);
      expect(construcoes).toBeLessThanOrEqual(20);
    }
  });

  it("tem ruas, praça com poço ou fonte e construções com cômodos filhos", () => {
    const m = gerarVila({ cenario: "vila", semente: "x", tamanho: "medio" });
    expect(m.areas.some(a => a.tipo === "rua")).toBe(true);
    const praca = m.areas.find(a => a.tipo === "praca");
    expect(m.objetos.some(o => (o.tipo === "poco" || o.tipo === "fonte") && o.area === praca?.id)).toBe(true);
    for (const mae of m.areas.filter(a => a.tipo === "construcao")) {
      expect(m.areas.some(a => a.pai === mae.id)).toBe(true);
    }
    expect(m.areas.some(a => a.funcao === "taverna")).toBe(true);
  });

  it("respeita a quantidade de construções", () => {
    const m = gerarVila({ cenario: "vila", semente: "q", tamanho: "grande", quantidade: 12 });
    expect(m.areas.filter(a => a.tipo === "construcao").length).toBe(12);
  });

  it("tem casas de formas variadas (algumas em L), hortas e cercas", () => {
    let emL = 0, hortas = 0, cercas = 0;
    const tamanhos = new Set<string>();
    for (let i = 0; i < 10; i++) {
      const m = gerarVila({ cenario: "vila", semente: `forma-${i}`, tamanho: "medio" });
      for (const a of m.areas.filter(x => x.tipo === "construcao")) {
        const xs = a.casas.map(p => p.x), ys = a.casas.map(p => p.y);
        const w = Math.max(...xs) - Math.min(...xs) + 1, h = Math.max(...ys) - Math.min(...ys) + 1;
        if (a.casas.length < w * h) emL++;
        tamanhos.add(`${Math.min(w, h)}x${Math.max(w, h)}`);
      }
      hortas += m.objetos.filter(o => o.tipo === "plantacao").length;
      cercas += m.objetos.filter(o => o.tipo === "cerca").length;
    }
    expect(emL).toBeGreaterThan(5);
    expect(tamanhos.size).toBeGreaterThan(10);
    expect(hortas).toBeGreaterThan(10);
    expect(cercas).toBeGreaterThan(10);
  });

  it("as casas ficam perto das ruas (agrupadas, não espalhadas no vazio)", () => {
    const m = gerarVila({ cenario: "vila", semente: "perto", tamanho: "medio" });
    for (const a of m.areas.filter(x => x.tipo === "construcao")) {
      const perto = a.casas.some(p => {
        for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (m.terreno[p.y + dy]?.[p.x + dx] === "=") return true;
        return false;
      });
      expect(perto, a.nome).toBe(true);
    }
  });

  it("cerca, quando existe, tem 2+ portões", () => {
    let cercadas = 0;
    for (let i = 0; i < 20; i++) {
      const m = gerarVila({ cenario: "vila", semente: `p${i}`, tamanho: "pequeno" });
      const portoes = m.portas.filter(p => p.tipo === "portao").length;
      if (portoes > 0) {
        cercadas++;
        expect(portoes).toBeGreaterThanOrEqual(2);
      }
    }
    expect(cercadas).toBeGreaterThan(0);
  });

  it("é determinística", () => {
    const op = { cenario: "vila" as const, semente: "det", tamanho: "grande" as const };
    expect(JSON.stringify(gerarVila(op))).toBe(JSON.stringify(gerarVila(op)));
  });

  it("tem saída congelada (hash do JSON) para 3 sementes", () => {
    const hashes = [
      { cenario: "vila" as const, semente: "vila-1", tamanho: "pequeno" as const },
      { cenario: "vila" as const, semente: "codice" },
      { cenario: "vila" as const, semente: "antares", tamanho: "grande" as const, quantidade: 18 },
    ].map(op => hashTexto(JSON.stringify(gerarVila(op))));
    expect(hashes).toEqual(["9fde9dfd", "cf7fb8e6", "a3ebb594"]);
  });
});
