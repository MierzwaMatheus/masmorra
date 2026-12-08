import { describe, expect, it } from "vitest";
import { hashTexto } from "../../util.js";
import { LIMITE_LADO_V2, type Tamanho } from "../tipos.js";
import { validarMinimo } from "./_construcao.js";
import { gerarCidade } from "./cidade.js";

const TAMANHOS: Tamanho[] = ["pequeno", "medio", "grande"];

describe("gerarCidade", () => {
  it("é válida em 50 sementes × 3 tamanhos", () => {
    for (const tamanho of TAMANHOS) for (let i = 0; i < 50; i++) {
      const m = gerarCidade({ cenario: "cidade", semente: `k${i}`, tamanho });
      expect(validarMinimo(m), `${tamanho} k${i}`).toEqual([]);
      expect(m.largura).toBeLessThanOrEqual(LIMITE_LADO_V2);
      expect(m.altura).toBeLessThanOrEqual(LIMITE_LADO_V2);
      expect(m.largura).toBeGreaterThanOrEqual(70);
      expect(m.largura).toBeLessThanOrEqual(110);
    }
  }, 30000);

  it("tem muralha com torres e portões, praça, ruas e funções variadas", () => {
    const m = gerarCidade({ cenario: "cidade", semente: "x", tamanho: "medio" });
    expect(m.portas.filter(p => p.tipo === "portao").length).toBeGreaterThanOrEqual(4);
    expect(m.objetos.filter(o => o.tipo === "torre").length).toBeGreaterThanOrEqual(4);
    expect(m.areas.some(a => a.tipo === "praca")).toBe(true);
    expect(m.areas.filter(a => a.tipo === "rua").length).toBeGreaterThanOrEqual(4);
    const funcoes = new Set(m.areas.filter(a => a.tipo === "construcao").map(a => a.funcao));
    for (const f of ["casa", "taverna", "ferreiro", "templo", "loja"]) expect(funcoes.has(f), f).toBe(true);
    for (const mae of m.areas.filter(a => a.tipo === "construcao")) expect(m.areas.some(a => a.pai === mae.id)).toBe(true);
  });

  it("construções do quarteirão são geminadas (compartilham parede)", () => {
    const m = gerarCidade({ cenario: "cidade", semente: "g", tamanho: "pequeno" });
    const dona = new Map<string, string>();
    for (const a of m.areas) if (a.tipo === "comodo" && a.pai) for (const p of a.casas) dona.set(`${p.x},${p.y}`, a.pai);
    const geminadas = m.paredes.some(b => {
      const a = b.lado === "o" ? `${b.x - 1},${b.y}` : `${b.x},${b.y - 1}`;
      const d1 = dona.get(a), d2 = dona.get(`${b.x},${b.y}`);
      return d1 !== undefined && d2 !== undefined && d1 !== d2;
    });
    expect(geminadas).toBe(true);
  });

  it("tem becos, pátios internos, rua torta, quarteirões desiguais e praça fora do centro", () => {
    let becos = 0, internos = 0, tortas = 0, fora = 0;
    for (let i = 0; i < 10; i++) {
      const m = gerarCidade({ cenario: "cidade", semente: `irr-${i}`, tamanho: "medio" });
      const bs = m.areas.filter(a => a.nome.startsWith("Beco"));
      becos += bs.length;
      for (const b of bs) expect(new Set(b.casas.map(p => p.x)).size).toBe(1);
      internos += m.areas.filter(a => a.nome.startsWith("Pátio interno")).length;
      const torta = m.areas.find(a => a.nome === "Rua Torta");
      if (torta) {
        tortas++;
        const xs = torta.casas.map(p => p.x);
        expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThanOrEqual(3);
      }
      const praca = m.areas.find(a => a.tipo === "praca");
      const px = praca!.casas.reduce((s, p) => s + p.x, 0) / praca!.casas.length;
      const py = praca!.casas.reduce((s, p) => s + p.y, 0) / praca!.casas.length;
      if (Math.hypot(px - m.largura / 2, py - m.altura / 2) > 6) fora++;
    }
    expect(becos).toBeGreaterThan(5);
    expect(internos).toBeGreaterThan(3);
    expect(tortas).toBeGreaterThan(5);
    expect(fora).toBeGreaterThan(5);
  });

  it("respeita a quantidade de construções (o resto vira pátio)", () => {
    const m = gerarCidade({ cenario: "cidade", semente: "q", tamanho: "pequeno", quantidade: 20 });
    expect(m.areas.filter(a => a.tipo === "construcao").length).toBe(20);
    expect(m.areas.some(a => a.tipo === "patio")).toBe(true);
    expect(validarMinimo(m)).toEqual([]);
  });

  it("é determinística", () => {
    const op = { cenario: "cidade" as const, semente: "det", tamanho: "grande" as const };
    expect(JSON.stringify(gerarCidade(op))).toBe(JSON.stringify(gerarCidade(op)));
  });

  it("tem saída congelada (hash do JSON) para 3 sementes", () => {
    const hashes = [
      { cenario: "cidade" as const, semente: "cidade-1", tamanho: "pequeno" as const },
      { cenario: "cidade" as const, semente: "codice" },
      { cenario: "cidade" as const, semente: "antares", tamanho: "grande" as const, quantidade: 60 },
    ].map(op => hashTexto(JSON.stringify(gerarCidade(op))));
    expect(hashes).toEqual(["0566d89f", "52963d6a", "285c980f"]);
  });
});
