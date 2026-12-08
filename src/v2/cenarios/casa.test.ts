import { describe, expect, it } from "vitest";
import { hashTexto } from "../../util.js";
import { LIMITE_LADO_V2, type Tamanho } from "../tipos.js";
import { validarMinimo } from "./_construcao.js";
import { gerarCasa } from "./casa.js";

const TAMANHOS: Tamanho[] = ["pequeno", "medio", "grande"];

describe("gerarCasa", () => {
  it("é válida em 50 sementes × 3 tamanhos", () => {
    for (const tamanho of TAMANHOS) for (let i = 0; i < 50; i++) {
      const m = gerarCasa({ cenario: "casa", semente: `c${i}`, tamanho, tema: i % 7 === 0 ? "taverna" : undefined });
      expect(validarMinimo(m), `${tamanho} c${i}`).toEqual([]);
      expect(m.largura).toBeLessThanOrEqual(LIMITE_LADO_V2);
      expect(m.largura).toBeGreaterThanOrEqual(18);
      expect(m.largura).toBeLessThanOrEqual(42);
    }
  });

  it("tem construção mãe com cômodos filhos, entrada para fora e lareira com luz", () => {
    const m = gerarCasa({ cenario: "casa", semente: "x", tamanho: "medio" });
    const mae = m.areas.find(a => a.tipo === "construcao");
    expect(mae).toBeDefined();
    const filhos = m.areas.filter(a => a.pai === mae?.id);
    expect(filhos.length).toBe(6);
    expect(mae?.casas.length).toBe(filhos.reduce((s, a) => s + a.casas.length, 0));
    expect(m.portas.some(p => p.areas.includes(null))).toBe(true);
    expect(m.objetos.some(o => o.tipo === "lareira")).toBe(true);
    expect(m.luzes.length).toBeGreaterThan(0);
  });

  it("respeita quantidade de cômodos e o tema taverna", () => {
    const m = gerarCasa({ cenario: "casa", semente: "t", tamanho: "grande", quantidade: 5, tema: "taverna" });
    expect(m.areas.filter(a => a.tipo === "comodo").length).toBe(5);
    expect(m.areas.some(a => a.funcao === "taverna")).toBe(true);
    expect(m.objetos.some(o => o.tipo === "balcao")).toBe(true);
  });

  it("é determinística", () => {
    const op = { cenario: "casa" as const, semente: "det", tamanho: "grande" as const };
    expect(JSON.stringify(gerarCasa(op))).toBe(JSON.stringify(gerarCasa(op)));
  });

  it("tem saída congelada (hash do JSON) para 3 sementes", () => {
    const hashes = [
      { cenario: "casa" as const, semente: "casa-1", tamanho: "pequeno" as const },
      { cenario: "casa" as const, semente: "codice" },
      { cenario: "casa" as const, semente: "taverna", tamanho: "grande" as const, tema: "taverna" },
    ].map(op => hashTexto(JSON.stringify(gerarCasa(op))));
    expect(hashes).toEqual(["51e5d843", "d3a52a14", "aac7623b"]);
  });
});
