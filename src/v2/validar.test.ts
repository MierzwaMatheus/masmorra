import { describe, expect, it } from "vitest";
import { fixtura } from "./teste.fixtura.js";
import { validarMapa } from "./validar.js";

describe("validarMapa", () => {
  it("aceita a fixtura", () => {
    expect(validarMapa(fixtura())).toEqual([]);
  });

  it("acusa dimensões e letras", () => {
    expect(validarMapa({ ...fixtura(), terreno: ["...#..", ".......", "...#..."] })[0]).toMatch(/linha 0/);
    expect(validarMapa({ ...fixtura(), terreno: ["...#..x", ".......", "...#..."] })[0]).toMatch(/desconhecida/);
    expect(validarMapa({ ...fixtura(), largura: 0 })[0]).toMatch(/dimensões/);
  });

  it("acusa casa em duas áreas folha e parede dentro da área", () => {
    const m = fixtura();
    m.areas[2]!.casas.push({ x: 4, y: 1 });
    expect(validarMapa(m).join("\n")).toMatch(/mais de uma área folha/);
    const n = fixtura();
    n.paredes.push({ x: 1, y: 1, lado: "o" });
    expect(validarMapa(n).join("\n")).toMatch(/dentro da área s1/);
  });

  it("acusa porta na borda errada e área inalcançável", () => {
    const m = fixtura();
    m.portas[0]!.borda = { x: 1, y: 1, lado: "o" };
    m.paredes.push({ x: 3, y: 1, lado: "o" });
    const erros = validarMapa(m).join("\n");
    expect(erros).toMatch(/p1 .* não separa s1 de c1/);
    expect(erros).toMatch(/inalcançável/);
  });

  it("conta a porta secreta como aberta", () => {
    expect(validarMapa(fixtura())).toEqual([]);
    const m = fixtura();
    m.portas = [m.portas[0]!];
    m.paredes.push({ x: 4, y: 1, lado: "o" });
    expect(validarMapa(m).join("\n")).toMatch(/s2 inalcançável/);
  });

  it("acusa ids repetidos e objeto em área inexistente ou fora do mapa", () => {
    const m = fixtura();
    m.objetos[1]!.id = "p1";
    m.objetos[0]!.area = "zz";
    m.objetos[0]!.pos = { x: 9, y: 1 };
    const erros = validarMapa(m).join("\n");
    expect(erros).toMatch(/id repetido: p1/);
    expect(erros).toMatch(/área inexistente zz/);
    expect(erros).toMatch(/fora do mapa/);
  });
});
