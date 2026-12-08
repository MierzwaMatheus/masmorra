import { expect, it } from "vitest";
import { hashTexto } from "../util.js";
import { chaveBorda, contornoDeArea } from "./base.js";
import { recortarMapaParaJogador } from "./recorte.js";
import { LIMITE_LADO_V2, type Area, type Cenario, type Mapa, type OpcoesMapa, type Pos, type Tamanho } from "./tipos.js";
import { validarMapa } from "./validar.js";

const TAMANHOS: Tamanho[] = ["pequeno", "medio", "grande"];

/** Bateria comum dos geradores: invariantes em 50 sementes × 3 tamanhos e recorte sem vazamento. */
export function verificarGerador(gerar: (op: OpcoesMapa) => Mapa, cenario: Cenario): void {
  it("respeita as invariantes em 50 sementes × 3 tamanhos", () => {
    for (const tamanho of TAMANHOS)
      for (let s = 0; s < 50; s++) {
        const m = gerar({ cenario, semente: `inv-${s}`, tamanho });
        const erros = validarMapa(m);
        if (erros.length) throw new Error(`${cenario}/${tamanho}/inv-${s}: ${erros.slice(0, 5).join("; ")}`);
        expect(m.cenario).toBe(cenario);
        expect(m.largura).toBeLessThanOrEqual(LIMITE_LADO_V2);
        expect(m.altura).toBeLessThanOrEqual(LIMITE_LADO_V2);
        expect(m.areas.length).toBeGreaterThan(0);
      }
  }, 120000);

  it("é determinístico e não depende de chamadas anteriores", () => {
    const op = { cenario, semente: "det", tamanho: "medio" as const };
    const a = JSON.stringify(gerar(op));
    gerar({ cenario, semente: "outra" });
    expect(JSON.stringify(gerar(op))).toBe(a);
    expect(JSON.stringify(gerar({ ...op, semente: "det2" }))).not.toBe(a);
  });

  it("o recorte da primeira área (e filhas) não vaza ids nem nomes das ocultas", () => {
    for (let s = 0; s < 10; s++) {
      const m = gerar({ cenario, semente: `rec-${s}`, tamanho: "medio" });
      const primeira = m.areas[0] as Area;
      const vis = new Set([primeira.id, ...m.areas.filter(a => a.pai === primeira.id).map(a => a.id)]);
      const r = recortarMapaParaJogador(m, vis, new Set());
      const json = JSON.stringify(r);
      for (const a of m.areas) {
        if (vis.has(a.id)) continue;
        expect(json).not.toContain(`"${a.id}"`);
        expect(json).not.toContain(`"${a.nome}"`);
      }
      expect(r.areas.map(a => a.id).sort()).toEqual([...vis].sort());
      expect(r.objetos.every(o => o.area !== null && vis.has(o.area))).toBe(true);
      expect(r.semente).toBe("");
    }
  });
}

export const hashMapa = (m: Mapa): string => hashTexto(JSON.stringify(m));

const ret = (x0: number, x1: number, y0: number, y1: number): Pos[] => {
  const r: Pos[] = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) r.push({ x, y });
  return r;
};

/** Duas salas 3×3 ligadas por um corredor de uma casa, com portas. */
export function fixtura(): Mapa {
  const areas = [
    { id: "s1", nome: "Sala 1", tipo: "sala" as const, casas: ret(0, 2, 0, 2) },
    { id: "s2", nome: "Sala 2", tipo: "sala" as const, funcao: "cripta", casas: ret(4, 6, 0, 2) },
    { id: "c1", nome: "Corredor 1", tipo: "corredor" as const, pai: "s1", casas: [{ x: 3, y: 1 }] },
  ];
  const portas = [
    { id: "p1", borda: { x: 3, y: 1, lado: "o" as const }, areas: ["s1", "c1"] as [string, string], tipo: "porta" as const },
    { id: "p2", borda: { x: 4, y: 1, lado: "o" as const }, areas: ["c1", "s2"] as [string, string], tipo: "secreta" as const },
  ];
  const abertas = new Set(portas.map(p => chaveBorda(p.borda)));
  const vistas = new Set<string>();
  const paredes = areas
    .flatMap(a => contornoDeArea(a.casas))
    .filter(b => {
      const k = chaveBorda(b);
      if (abertas.has(k) || vistas.has(k)) return false;
      vistas.add(k);
      return true;
    });
  return {
    versao: 2,
    cenario: "masmorra",
    semente: "fixa",
    largura: 7,
    altura: 3,
    terreno: ["...#...", ".......", "...#.D."],
    paredes,
    portas,
    areas,
    objetos: [
      { id: "o1", tipo: "bau", pos: { x: 1.5, y: 1.5 }, tamanho: { w: 1, h: 1 }, rotacao: 0, area: "s1", cobertura: "H", variacao: 0.3 },
      { id: "o2", tipo: "sarcofago", pos: { x: 5.5, y: 1 }, tamanho: { w: 1, h: 2 }, rotacao: 0, area: "s2", variacao: 0.7 },
    ],
    luzes: [
      { pos: { x: 0.5, y: 0.5 }, raio: 3, cor: "fogo" },
      { pos: { x: 6.5, y: 0.5 }, raio: 3, cor: "magia" },
    ],
  };
}
