import { describe, expect, it } from "vitest";
import { andavel, componentes, deLinhas, ler } from "../base.js";
import { hashMapa, verificarGerador } from "../teste.fixtura.js";
import { gerarCaverna } from "./caverna.js";

describe("gerarCaverna", () => {
  verificarGerador(gerarCaverna, "caverna");

  it("tem saída congelada (hash do JSON) para 3 sementes", () => {
    const hashes = [
      { cenario: "caverna" as const, semente: "toca", tamanho: "pequeno" as const },
      { cenario: "caverna" as const, semente: "codice", tema: "acampamento" },
      { cenario: "caverna" as const, semente: "antares", tamanho: "grande" as const, quantidade: 4 },
    ].map(op => hashMapa(gerarCaverna(op)));
    expect(hashes).toMatchInlineSnapshot(`
      [
        "eafbc3e0",
        "e3f4c544",
        "093244ed",
      ]
    `);
  });

  it("forma uma região andável única, sem paredes, com 1–4 grutas cobrindo todo o chão", () => {
    for (let s = 0; s < 20; s++) {
      const m = gerarCaverna({ cenario: "caverna", semente: `q-${s}`, quantidade: (s % 4) + 1 });
      const g = deLinhas(m.terreno);
      // conta "W" como andável só para a forma: a região inteira é uma peça
      expect(componentes(g, (x, y) => ler(g, x, y) !== "#")).toHaveLength(1);
      expect(m.paredes).toEqual([]);
      expect(m.portas).toEqual([]);
      expect(m.areas.length).toBeGreaterThanOrEqual(1);
      expect(m.areas.length).toBeLessThanOrEqual(4);
      expect(m.areas.every(a => a.tipo === "gruta")).toBe(true);
      const total = m.areas.reduce((n, a) => n + a.casas.length, 0);
      let chao = 0;
      for (let y = 0; y < m.altura; y++) for (let x = 0; x < m.largura; x++) if (ler(g, x, y) !== "#") chao++;
      expect(total).toBe(chao);
      expect(andavel(ler(g, 0, 0))).toBe(false);
    }
  });

  it("o tema acampamento põe fogueira com luz numa gruta", () => {
    let com = 0;
    for (let s = 0; s < 10; s++) {
      const m = gerarCaverna({ cenario: "caverna", semente: `a-${s}`, tema: "acampamento" });
      const f = m.objetos.find(o => o.tipo === "fogueira");
      if (!f) continue;
      com++;
      expect(m.areas.find(a => a.id === f.area)!.funcao).toBe("acampamento");
      expect(m.luzes.some(l => l.pos.x === f.pos.x && l.pos.y === f.pos.y)).toBe(true);
    }
    expect(com).toBeGreaterThanOrEqual(8);
  });
});
