import { describe, expect, it } from "vitest";
import { DESENHISTAS } from "../desenho/objetos.js";
import { LIMITE_LADO_V2, type Mapa, type Tamanho } from "../tipos.js";
import { validarMinimo } from "./_construcao.js";
import { gerarCemiterio } from "./cemiterio.js";

const TAMANHOS: Tamanho[] = ["pequeno", "medio", "grande"];
const conta = (m: Mapa, tipo: string) => m.objetos.filter(o => o.tipo === tipo).length;

describe("gerarCemiterio", () => {
  it("é válido em 40 sementes × 3 tamanhos", () => {
    for (const tamanho of TAMANHOS) for (let i = 0; i < 40; i++) {
      const m = gerarCemiterio({ cenario: "cemiterio", semente: `c${i}`, tamanho });
      expect(validarMinimo(m), `${tamanho} c${i}`).toEqual([]);
      expect(m.largura).toBeLessThanOrEqual(LIMITE_LADO_V2);
      expect(m.cenario).toBe("cemiterio");
    }
  });

  it("tem muro com portão, caminho, quadras de túmulos e mausoléu com câmara", () => {
    const m = gerarCemiterio({ cenario: "cemiterio", semente: "x", tamanho: "medio" });
    expect(m.paredes.length).toBeGreaterThan(40);
    expect(m.portas.some(p => p.tipo === "portao")).toBe(true);
    expect(m.areas.some(a => a.tipo === "rua" && a.nome === "Caminho")).toBe(true);
    const quadras = m.areas.filter(a => a.tipo === "patio");
    expect(quadras.length).toBeGreaterThanOrEqual(4);
    expect(quadras.every(q => q.nome.startsWith("Quadra "))).toBe(true);
    const mausoleus = m.areas.filter(a => a.tipo === "construcao" && a.funcao === "mausoleu");
    expect(mausoleus.length).toBeGreaterThanOrEqual(1);
    for (const mae of mausoleus) expect(m.areas.some(a => a.pai === mae.id && a.funcao === "mausoleu")).toBe(true);
  });

  it("enche as quadras de lápides e túmulos, com covas abertas e ciprestes", () => {
    const m = gerarCemiterio({ cenario: "cemiterio", semente: "tumulos", tamanho: "medio" });
    expect(conta(m, "lapide") + conta(m, "tumulo")).toBeGreaterThan(30);
    expect(conta(m, "cova")).toBeGreaterThanOrEqual(2);
    expect(conta(m, "arvore")).toBeGreaterThan(5);
    const quadras = new Set(m.areas.filter(a => a.tipo === "patio").map(a => a.id));
    const naQuadra = m.objetos.filter(o => (o.tipo === "lapide" || o.tipo === "tumulo") && o.area !== null && quadras.has(o.area));
    expect(naQuadra.length).toBeGreaterThan(30);
  });

  it("o mausoléu principal tem sarcófago e a escada que desce para a cripta", () => {
    const m = gerarCemiterio({ cenario: "cemiterio", semente: "desce", tamanho: "pequeno" });
    const camaras = new Set(m.areas.filter(a => a.tipo === "comodo" && a.funcao === "mausoleu").map(a => a.id));
    expect(m.objetos.some(o => o.tipo === "sarcofago" && o.area !== null && camaras.has(o.area))).toBe(true);
    expect(m.objetos.filter(o => o.tipo === "escada" && o.area !== null && camaras.has(o.area)).length).toBe(1);
  });

  it("respeita a quantidade de mausoléus", () => {
    const m = gerarCemiterio({ cenario: "cemiterio", semente: "q", tamanho: "grande", quantidade: 3 });
    expect(m.areas.filter(a => a.funcao === "mausoleu" && a.tipo === "construcao").length).toBe(3);
  });

  it("é determinístico", () => {
    const a = gerarCemiterio({ cenario: "cemiterio", semente: "d", tamanho: "medio" });
    const b = gerarCemiterio({ cenario: "cemiterio", semente: "d", tamanho: "medio" });
    expect(a).toEqual(b);
  });

  it("lápide, túmulo e cova têm desenho próprio", () => {
    for (const tipo of ["lapide", "tumulo", "cova"]) expect(DESENHISTAS[tipo], tipo).toBeDefined();
  });
});
