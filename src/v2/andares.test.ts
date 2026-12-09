import { describe, expect, it } from "vitest";
import { gerarMapa } from "./gerar.js";
import { validarMapa } from "./validar.js";

describe("múltiplos andares v2", () => {
  it("torre gera exatamente a quantidade de andares pedida com escada alinhada", () => {
    const m1 = gerarMapa({ cenario: "torre", semente: "t1", tamanho: "medio", andares: 1 });
    expect(m1.andares).toBeUndefined();
    expect(validarMapa(m1)).toEqual([]);

    const m4 = gerarMapa({ cenario: "torre", semente: "t4", tamanho: "medio", andares: 4 });
    expect(m4.andares?.map(a => a.rotulo)).toEqual(["3", "2", "1", "T"]);
    const escadas = m4.andares!.map(a => {
      expect(validarMapa(a.mapa), a.rotulo).toEqual([]);
      const esc = a.mapa.objetos.find(o => o.tipo === "escada");
      expect(esc, `escada em ${a.rotulo}`).toBeDefined();
      return `${esc!.pos.x},${esc!.pos.y}`;
    });
    expect(new Set(escadas).size).toBe(1);
  });

  it("taverna gera T, 1 e -1 conforme andares pedido com escada alinhada", () => {
    const m3 = gerarMapa({ cenario: "taverna", semente: "tav3", tamanho: "medio", andares: 3 });
    expect(m3.andares?.map(a => a.rotulo)).toEqual(["1", "T", "-1"]);
    const escadas = m3.andares!.map(a => {
      expect(validarMapa(a.mapa), a.rotulo).toEqual([]);
      const esc = a.mapa.objetos.find(o => o.tipo === "escada");
      expect(esc, `escada em ${a.rotulo}`).toBeDefined();
      return `${esc!.pos.x},${esc!.pos.y}`;
    });
    expect(new Set(escadas).size).toBe(1);
  });

  it("navio gera T e conveses inferiores (-1, -2) com mastros e escada alinhados", () => {
    const m3 = gerarMapa({ cenario: "navio", semente: "nav3", tamanho: "medio", tema: "galeao", andares: 3 });
    expect(m3.andares?.map(a => a.rotulo)).toEqual(["T", "-1", "-2"]);
    for (const a of m3.andares!) {
      expect(validarMapa(a.mapa), a.rotulo).toEqual([]);
    }
    const mastrosT = m3.andares![0]!.mapa.objetos.filter(o => o.tipo === "mastro").map(o => `${o.pos.x},${o.pos.y}`);
    const mastrosSub = m3.andares![1]!.mapa.objetos.filter(o => o.tipo === "mastro").map(o => `${o.pos.x},${o.pos.y}`);
    expect(mastrosSub).toEqual(mastrosT);
  });

  it("masmorra gera níveis subterrâneos (-1, -2, -3) quando andares > 1", () => {
    const m3 = gerarMapa({ cenario: "masmorra", semente: "d3", tamanho: "pequeno", andares: 3 });
    expect(m3.andares?.map(a => a.rotulo)).toEqual(["-1", "-2", "-3"]);
    for (const a of m3.andares!) {
      expect(validarMapa(a.mapa), a.rotulo).toEqual([]);
      expect(a.mapa.objetos.some(o => o.tipo === "escada")).toBe(true);
    }
  });
});
