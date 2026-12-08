import { describe, expect, it } from "vitest";
import { fixtura } from "./teste.fixtura.js";
import type { Grade } from "./tipos.js";
import { validarGrade } from "./validar.js";

const com = (mudar: (g: Grade) => void): Grade => {
  const g = fixtura();
  mudar(g);
  return g;
};
const trocar = (g: Grade, x: number, y: number, c: string) => {
  const linha = g.casas[y] as string;
  g.casas[y] = linha.slice(0, x) + c + linha.slice(x + 1);
};

describe("validarGrade", () => {
  it("aceita a fixtura", () => {
    expect(validarGrade(fixtura())).toEqual([]);
  });

  it("acusa dimensões e letras erradas", () => {
    expect(validarGrade(com(g => { g.altura = 12; })).join()).toMatch(/linhas/);
    expect(validarGrade(com(g => trocar(g, 0, 0, "Z"))).join()).toMatch(/letras inválidas/);
    expect(validarGrade(com(g => { g.casas[0] = "##"; })).join()).toMatch(/linha 0/);
  });

  it("acusa chão sem área e casa em duas áreas", () => {
    expect(validarGrade(com(g => trocar(g, 13, 10, "."))).join()).toMatch(/sem área/);
    expect(validarGrade(com(g => g.corredores[0]?.casas.push({ x: 2, y: 3 }))).join()).toMatch(/mais de uma área/);
  });

  it("acusa porta que não encosta na sala que declara", () => {
    expect(validarGrade(com(g => { (g.portas[0] as { salas: [string, string | null] }).salas = ["s2", "s3"]; })).join()).toMatch(/não encosta na sala s3/);
    expect(validarGrade(com(g => { (g.portas[0] as { salas: [string, string | null] }).salas = ["s2", null]; })).join()).toMatch(/para fora/);
    expect(validarGrade(com(g => trocar(g, 8, 3, "D"))).join()).toMatch(/precisa ser chão/);
  });

  it("acusa sala inalcançável", () => {
    const erros = validarGrade(com(g => trocar(g, 3, 6, "W")));
    expect(erros.join()).toMatch(/não alcançáveis a partir de s1: s3/);
  });

  it("acusa objeto fora da sala, em parede ou repetido e ids repetidos", () => {
    expect(validarGrade(com(g => { (g.objetos[0] as { sala: string }).sala = "s2"; })).join()).toMatch(/fora da sala/);
    expect(validarGrade(com(g => trocar(g, 2, 2, "W"))).join()).toMatch(/bloqueia/);
    expect(validarGrade(com(g => g.objetos.push({ id: "o2", tipo: "x", pos: { x: 2, y: 2 }, sala: "s1" }))).join()).toMatch(/já tem objeto/);
    expect(validarGrade(com(g => g.objetos.push({ id: "s1", tipo: "x", pos: { x: 3, y: 2 }, sala: "s1" }))).join()).toMatch(/ids repetidos/);
  });
});
