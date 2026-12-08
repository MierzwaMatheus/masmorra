import { describe, expect, it } from "vitest";
import { gerarMasmorra, gerarSala } from "./gerar.js";
import { LIMITE_LADO, type Tamanho } from "./tipos.js";
import { hashTexto } from "./util.js";
import { validarGrade } from "./validar.js";

const TAMANHOS: Tamanho[] = ["pequena", "media", "grande"];

describe("gerarMasmorra", () => {
  it("é determinística", () => {
    const op = { semente: "det", salas: 9, tema: "cripta", secretas: 2 };
    expect(JSON.stringify(gerarMasmorra(op))).toBe(JSON.stringify(gerarMasmorra(op)));
  });

  it("tem saída congelada (hash do JSON) para 3 sementes", () => {
    const hashes = [
      { semente: "cripta-1", salas: 6, tema: "cripta", tamanho: "pequena" as const, secretas: 1 },
      { semente: "codice", salas: 10 },
      { semente: "antares", salas: 20, tamanho: "grande" as const, secretas: 3 },
    ].map(op => hashTexto(JSON.stringify(gerarMasmorra(op))));
    expect(hashes).toMatchInlineSnapshot(`
      [
        "9cce8dba",
        "95092826",
        "ba8657c9",
      ]
    `);
  });

  it("respeita as invariantes em 100 sementes × 3 tamanhos × vários números de salas", () => {
    for (const tamanho of TAMANHOS)
      for (const salas of [3, 7, 12, 20])
        for (let s = 0; s < 100; s++) {
          const g = gerarMasmorra({ semente: `inv-${s}`, salas, tamanho, secretas: s % 3 });
          const erros = validarGrade(g);
          if (erros.length) throw new Error(`${tamanho}/${salas}/inv-${s}: ${erros.join("; ")}`);
          expect(g.salas).toHaveLength(salas);
          expect(g.largura).toBeLessThanOrEqual(LIMITE_LADO);
          expect(g.altura).toBeLessThanOrEqual(LIMITE_LADO);
        }
  }, 60000);

  it("usa ids estáveis, nomes padrão e marca as secretas pedidas", () => {
    const g = gerarMasmorra({ semente: "ids", salas: 8, secretas: 2 });
    expect(g.salas.map(s => s.id)).toEqual(["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8"]);
    expect(g.salas.map(s => s.nome)).toEqual(g.salas.map((_, i) => `Sala ${i + 1}`));
    expect(g.corredores.map(c => c.id)).toEqual(g.corredores.map((_, i) => `c${i + 1}`));
    expect(g.portas.map(p => p.id)).toEqual(g.portas.map((_, i) => `p${i + 1}`));
    expect(g.objetos.map(o => o.id)).toEqual(g.objetos.map((_, i) => `o${i + 1}`));
    expect(g.portas.filter(p => p.secreta)).toHaveLength(2);
    // árvore (7 ligações) + 1–2 extras
    expect(g.portas.length).toBeGreaterThanOrEqual(8);
    expect(g.portas.length).toBeLessThanOrEqual(9);
  });

  it("tem tamanhos aproximados e muda entre sementes", () => {
    expect(gerarMasmorra({ semente: "t", salas: 5, tamanho: "pequena" }).largura).toBe(30);
    expect(gerarMasmorra({ semente: "t", salas: 5 }).largura).toBe(48);
    expect(gerarMasmorra({ semente: "t", salas: 5, tamanho: "grande" }).largura).toBe(64);
    const casas = new Set(Array.from({ length: 20 }, (_, i) => gerarMasmorra({ semente: `v${i}`, salas: 6 }).casas.join("")));
    expect(casas.size).toBe(20);
  });

  it("põe objetos do tema em casas livres da sala, nunca em porta", () => {
    const g = gerarMasmorra({ semente: "tema", salas: 8, tema: "cripta" });
    expect(g.objetos.length).toBeGreaterThan(0);
    for (const o of g.objetos) expect(["sarcofago", "ossos", "urna", "candelabro"]).toContain(o.tipo);
    const portas = new Set(g.portas.map(p => `${p.pos.x},${p.pos.y}`));
    for (const o of g.objetos) expect(portas.has(`${o.pos.x},${o.pos.y}`)).toBe(false);
    const sem = gerarMasmorra({ semente: "tema", salas: 8 });
    for (const o of sem.objetos) expect(["caixote", "barril"]).toContain(o.tipo);
  });

  it("recusa número de salas fora de 3..20 com erro claro", () => {
    expect(() => gerarMasmorra({ semente: "x", salas: 2 })).toThrow(/3 a 20/);
    expect(() => gerarMasmorra({ semente: "x", salas: 21 })).toThrow(/3 a 20/);
    expect(() => gerarMasmorra({ semente: "x", salas: 4.5 })).toThrow(/inteiro/);
    expect(() => gerarMasmorra({ semente: "x", salas: 4, secretas: -1 })).toThrow(/secretas/);
  });
});

describe("gerarSala", () => {
  it("gera uma sala só, sem rocha, válida e determinística", () => {
    const g = gerarSala({ semente: "sala", largura: 12, altura: 7 });
    expect(validarGrade(g)).toEqual([]);
    expect(g.salas).toHaveLength(1);
    expect(g.salas[0]?.casas).toHaveLength(84);
    expect(g.casas.join("")).not.toContain("#");
    expect(JSON.stringify(gerarSala({ semente: "sala", largura: 12, altura: 7 }))).toBe(JSON.stringify(g));
    expect(hashTexto(JSON.stringify(g))).toMatchInlineSnapshot(`"a18c8a4d"`);
  });

  it("fica válida em várias sementes e tamanhos e usa o bioma", () => {
    for (let s = 0; s < 50; s++)
      for (const [w, h] of [[3, 3], [12, 7], [20, 15], [40, 30]] as const) {
        const g = gerarSala({ semente: `sa${s}`, largura: w, altura: h, bioma: s % 2 ? "floresta" : undefined });
        expect(validarGrade(g)).toEqual([]);
      }
    const floresta = gerarSala({ semente: "f", largura: 30, altura: 20, bioma: "floresta" });
    expect(floresta.casas.join("")).not.toContain("W");
  });

  it("recusa tamanho inválido", () => {
    expect(() => gerarSala({ semente: "x", largura: 2, altura: 5 })).toThrow(/3 a 80/);
    expect(() => gerarSala({ semente: "x", largura: 81, altura: 5 })).toThrow(/3 a 80/);
  });
});
