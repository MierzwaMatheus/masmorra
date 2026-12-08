import { describe, expect, it } from "vitest";
import { deLinhas, ler } from "../base.js";
import { hashMapa, verificarGerador } from "../teste.fixtura.js";
import { gerarFloresta } from "./floresta.js";

describe("gerarFloresta", () => {
  verificarGerador(gerarFloresta, "floresta");

  it("tem saída congelada (hash do JSON) para 3 sementes", () => {
    const hashes = [
      { cenario: "floresta" as const, semente: "bosque", tamanho: "pequeno" as const },
      { cenario: "floresta" as const, semente: "codice", tema: "acampamento" },
      { cenario: "floresta" as const, semente: "antares", tamanho: "grande" as const, tema: "rio" },
    ].map(op => hashMapa(gerarFloresta(op)));
    expect(hashes).toMatchInlineSnapshot(`
      [
        "40fdf355",
        "b5e2f93d",
        "b7feeaef",
      ]
    `);
  });

  it("tem mata na borda, clareiras, trilha saindo do mapa e muitas árvores", () => {
    for (let s = 0; s < 20; s++) {
      const m = gerarFloresta({ cenario: "floresta", semente: `q-${s}` });
      const g = deLinhas(m.terreno);
      expect(m.areas.filter(a => a.tipo === "clareira").length).toBeGreaterThanOrEqual(1);
      for (const t of m.areas.filter(a => a.tipo === "trilha")) expect(t.pai).toMatch(/^a\d+$/);
      let bordaTrilha = false;
      for (let x = 0; x < m.largura; x++) if (ler(g, x, 0) === "=" || ler(g, x, m.altura - 1) === "=") bordaTrilha = true;
      for (let y = 0; y < m.altura; y++) if (ler(g, 0, y) === "=" || ler(g, m.largura - 1, y) === "=") bordaTrilha = true;
      expect(bordaTrilha).toBe(true);
      const arvores = m.objetos.filter(o => o.tipo === "arvore");
      expect(arvores.length).toBeGreaterThan(80);
      expect(arvores.some(a => a.area === null)).toBe(true);
      for (const a of arvores) if (a.area !== null) expect(["Q", "T"]).toContain(a.cobertura);
    }
  });

  it("acampamento com fogueira, luz, barraca e tronco; riacho com o tema rio", () => {
    const m = gerarFloresta({ cenario: "floresta", semente: "camp", tema: "acampamento" });
    const tipos = m.objetos.filter(o => o.area !== null).map(o => o.tipo);
    expect(tipos).toEqual(expect.arrayContaining(["fogueira", "barraca", "tronco"]));
    expect(m.luzes).toHaveLength(1);
    expect(m.areas.some(a => a.funcao === "acampamento")).toBe(true);
    const r = gerarFloresta({ cenario: "floresta", semente: "camp", tema: "rio" });
    expect(r.terreno.join("")).toContain("~");
  });
});
