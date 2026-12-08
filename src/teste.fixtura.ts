import type { Grade } from "./tipos.js";
import { casasDe } from "./util.js";

/**
 * Masmorra montada à mão para os testes (fora do build).
 * s1 em cima à esquerda, s2 à direita, s3 embaixo; os dois corredores são de s1
 * (passagem aberta na parede de s1, porta na parede da outra sala).
 */
export function fixtura(): Grade {
  return {
    versao: 1,
    semente: "fixtura",
    largura: 15,
    altura: 13,
    casas: [
      "###############",
      "#WWWWW##WWWWW##",
      "#W...W##W...W##",
      "#W..........W##",
      "#W...W##W...W##",
      "#WW.WW##WWWWW##",
      "###.###########",
      "###.###########",
      "#WW.WW#########",
      "#W...W#########",
      "#W...W#########",
      "#WWWWW#########",
      "###############",
    ],
    salas: [
      { id: "s1", nome: "Sala 1", retangulo: { x: 2, y: 2, w: 3, h: 3 }, casas: casasDe({ x: 2, y: 2, w: 3, h: 3 }) },
      { id: "s2", nome: "Sala 2", retangulo: { x: 9, y: 2, w: 3, h: 3 }, casas: casasDe({ x: 9, y: 2, w: 3, h: 3 }) },
      { id: "s3", nome: "Sala 3", retangulo: { x: 2, y: 9, w: 3, h: 2 }, casas: casasDe({ x: 2, y: 9, w: 3, h: 2 }) },
    ],
    corredores: [
      { id: "c1", sala: "s1", casas: [{ x: 5, y: 3 }, { x: 6, y: 3 }, { x: 7, y: 3 }] },
      { id: "c2", sala: "s1", casas: [{ x: 3, y: 5 }, { x: 3, y: 6 }, { x: 3, y: 7 }] },
    ],
    portas: [
      { id: "p1", pos: { x: 8, y: 3 }, salas: ["s2", "s1"], secreta: false },
      { id: "p2", pos: { x: 3, y: 8 }, salas: ["s3", "s1"], secreta: true },
    ],
    objetos: [{ id: "o1", tipo: "caixote", pos: { x: 2, y: 2 }, sala: "s1" }],
  };
}
