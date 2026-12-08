import { describe, expect, it } from "vitest";
import { adicionarObjeto, renomearSala } from "./ajustes.js";
import { gerarMasmorra } from "./gerar.js";
import { recortarParaJogador } from "./recorte.js";
import { fixtura } from "./teste.fixtura.js";
import type { Grade } from "./tipos.js";

describe("recortarParaJogador", () => {
  it("mostra só s1, seus corredores e a porta para s2 sem o id de s2", () => {
    const g = fixtura();
    const r = recortarParaJogador(g, new Set(["s1"]), new Set());
    expect(r.casas).toEqual([
      "###############",
      "#WWWWW#########",
      "#W...W#########",
      "#W.......######",
      "#W...W#########",
      "#WW.WW#########",
      "###.###########",
      "###.###########",
      "###############",
      "###############",
      "###############",
      "###############",
      "###############",
    ]);
    expect(r.salas.map(s => s.id)).toEqual(["s1"]);
    expect(r.corredores.map(c => c.id)).toEqual(["c1", "c2"]);
    expect(r.portas).toEqual([{ id: "p1", pos: { x: 8, y: 3 }, salas: ["s1", null], secreta: false }]);
    expect(r.objetos.map(o => o.id)).toEqual(["o1"]);
    expect(r.semente).toBe("");
    expect(g).toEqual(fixtura());
  });

  it("esconde a porta secreta como parede até ser liberada", () => {
    const g = fixtura();
    const oculta = recortarParaJogador(g, new Set(["s3"]), new Set());
    expect(oculta.casas[8]).toBe("#WWWWW#########");
    expect(oculta.portas).toEqual([]);
    expect(oculta.corredores).toEqual([]);
    expect(oculta.objetos).toEqual([]);
    const liberada = recortarParaJogador(g, new Set(["s3"]), new Set(["p2"]));
    expect(liberada.casas[8]).toBe("#WW.WW#########");
    expect(liberada.portas).toEqual([{ id: "p2", pos: { x: 3, y: 8 }, salas: ["s3", null], secreta: true }]);
  });

  it("não vaza id, nome nem objeto de sala oculta (canário)", () => {
    let g: Grade = gerarMasmorra({ semente: "segredo-da-mesa", salas: 10, tema: "cripta", secretas: 3 });
    for (const s of g.salas.slice(1)) {
      g = renomearSala(g, s.id, `CANARIO-${s.id}`).grade;
      g = adicionarObjeto(g, `CANARIO-OBJ`, s.id).grade;
    }
    const secretas = g.portas.filter(p => p.secreta).map(p => p.id);
    expect(secretas).toHaveLength(3);
    const r = recortarParaJogador(g, new Set(["s1"]), new Set());
    const json = JSON.stringify(r);
    expect(json).not.toContain("CANARIO");
    expect(json).not.toContain("segredo-da-mesa");
    for (const s of g.salas.slice(1)) expect(json).not.toContain(`"${s.id}"`);
    for (const id of secretas) expect(json).not.toContain(`"${id}"`);
    expect(r.salas.map(s => s.id)).toEqual(["s1"]);
    // todas as casas fora das áreas visíveis viraram rocha ou parede
    const visiveis = new Set(r.salas[0]!.casas.map(p => `${p.x},${p.y}`));
    for (const c of r.corredores) for (const p of c.casas) visiveis.add(`${p.x},${p.y}`);
    for (const p of r.portas) visiveis.add(`${p.pos.x},${p.pos.y}`);
    r.casas.forEach((linha, y) =>
      [...linha].forEach((c, x) => {
        if (!visiveis.has(`${x},${y}`)) expect(["#", "W"]).toContain(c);
      }),
    );
  });

  it("com todas as salas e secretas visíveis mantém a grade (menos a semente)", () => {
    const g = gerarMasmorra({ semente: "tudo", salas: 7, secretas: 2 });
    const r = recortarParaJogador(g, new Set(g.salas.map(s => s.id)), new Set(g.portas.map(p => p.id)));
    expect({ ...r, semente: g.semente }).toEqual(g);
  });
});
