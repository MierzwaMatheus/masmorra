import { describe, expect, it } from "vitest";
import { recortarMapaParaJogador } from "./recorte.js";
import { fixtura } from "./teste.fixtura.js";

describe("recortarMapaParaJogador", () => {
  it("só s1: terreno oculto vira rocha e nada de s2/c1 vaza", () => {
    const m = fixtura();
    const r = recortarMapaParaJogador(m, new Set(["s1"]), new Set());
    expect(r.semente).toBe("");
    expect(r.terreno).toEqual(["...####", "...####", "...####"]);
    expect(r.areas.map(a => a.id)).toEqual(["s1"]);
    expect(r.objetos.map(o => o.id)).toEqual(["o1"]);
    expect(r.luzes).toHaveLength(1);
    // porta comum p1 visível, com o corredor oculto como null; secreta p2 fora
    expect(r.portas).toEqual([{ id: "p1", borda: { x: 3, y: 1, lado: "o" }, areas: ["s1", null], tipo: "porta" }]);
    // só paredes que tocam s1
    expect(r.paredes.every(b => (b.lado === "o" ? b.x <= 3 : b.x <= 2))).toBe(true);
    const json = JSON.stringify(r);
    for (const oculto of ["s2", "c1", "cripta", "Sala 2", "Corredor 1", "fixa", "sarcofago"]) expect(json).not.toContain(oculto);
  });

  it("revela a secreta só quando listada e não muta a entrada", () => {
    const m = fixtura();
    const antes = JSON.stringify(m);
    const sem = recortarMapaParaJogador(m, new Set(["s2"]), new Set());
    expect(sem.portas).toEqual([]);
    const com = recortarMapaParaJogador(m, new Set(["s2"]), new Set(["p2"]));
    expect(com.portas).toEqual([{ id: "p2", borda: { x: 4, y: 1, lado: "o" }, areas: [null, "s2"], tipo: "secreta" }]);
    expect(JSON.stringify(m)).toBe(antes);
  });

  it("a filha visível não leva o id da mãe oculta", () => {
    const r = recortarMapaParaJogador(fixtura(), new Set(["c1"]), new Set());
    expect(r.areas).toEqual([{ id: "c1", nome: "Corredor 1", tipo: "corredor", casas: [{ x: 3, y: 1 }] }]);
    expect(JSON.stringify(r)).not.toContain("s1");
  });
});
