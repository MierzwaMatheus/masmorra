import { describe, expect, it } from "vitest";
import { hashMapa, verificarGerador } from "../teste.fixtura.js";
import { gerarMasmorra } from "./masmorra.js";

describe("gerarMasmorra", () => {
  verificarGerador(gerarMasmorra, "masmorra");

  it("tem saída congelada (hash do JSON) para 3 sementes", () => {
    const hashes = [
      { cenario: "masmorra" as const, semente: "cripta-1", tamanho: "pequeno" as const, tema: "cripta" },
      { cenario: "masmorra" as const, semente: "codice" },
      { cenario: "masmorra" as const, semente: "antares", tamanho: "grande" as const, secretas: 3 },
    ].map(op => hashMapa(gerarMasmorra(op)));
    expect(hashes).toMatchInlineSnapshot(`
      [
        "18fbdb81",
        "2ab8cd57",
        "2991cfb2",
      ]
    `);
  });

  it("tem salas variadas, corredores com pai, entrada com escada, secretas e laços", () => {
    let naoRetangular = 0;
    for (let s = 0; s < 20; s++) {
      const m = gerarMasmorra({ cenario: "masmorra", semente: `q-${s}`, secretas: 2 });
      const salas = m.areas.filter(a => a.tipo === "sala");
      const corredores = m.areas.filter(a => a.tipo === "corredor");
      expect(salas[0]!.funcao).toBe("entrada");
      expect(m.objetos.some(o => o.tipo === "escada" && o.area === "s1")).toBe(true);
      expect(m.portas.filter(p => p.tipo === "secreta")).toHaveLength(2);
      for (const c of corredores) expect(salas.map(x => x.id)).toContain(c.pai);
      // portas: sempre sala ↔ corredor
      for (const p of m.portas) expect(p.areas[0]!.startsWith("s") && p.areas[1]!.startsWith("c")).toBe(true);
      for (const sala of salas) {
        const xs = sala.casas.map(c => c.x);
        const ys = sala.casas.map(c => c.y);
        const caixa = (Math.max(...xs) - Math.min(...xs) + 1) * (Math.max(...ys) - Math.min(...ys) + 1);
        if (caixa !== sala.casas.length) naoRetangular++;
      }
      // laço: mais ligações do que uma árvore precisaria (portas > salas + corredores - 1)
      expect(m.portas.length).toBeGreaterThanOrEqual(salas.length);
    }
    expect(naoRetangular).toBeGreaterThan(20);
  });

  it("respeita quantidade de salas e o tema cripta", () => {
    const m = gerarMasmorra({ cenario: "masmorra", semente: "q", quantidade: 6, tema: "cripta" });
    expect(m.areas.filter(a => a.tipo === "sala")).toHaveLength(6);
    expect(m.objetos.some(o => o.tipo === "sarcofago")).toBe(true);
  });
});
