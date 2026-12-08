import { describe, expect, it } from "vitest";
import { adicionarObjeto, aumentarSala, colocarPorta, mudarCasa, removerObjeto, renomearSala } from "./ajustes.js";
import { gerarMasmorra } from "./gerar.js";
import { fixtura } from "./teste.fixtura.js";
import type { Casa, Grade, ResultadoAjuste } from "./tipos.js";
import { validarGrade } from "./validar.js";

/** Roda o ajuste e confere que a entrada não mudou. */
function aplicar(ajuste: (g: Grade) => ResultadoAjuste, g: Grade = fixtura()): { antes: Grade; r: ResultadoAjuste } {
  const antes = JSON.parse(JSON.stringify(g)) as Grade;
  const r = ajuste(g);
  expect(g).toEqual(antes);
  return { antes, r };
}
function ok(ajuste: (g: Grade) => ResultadoAjuste, g?: Grade): Grade {
  const { r } = aplicar(ajuste, g);
  expect(r.erro).toBeUndefined();
  expect(validarGrade(r.grade)).toEqual([]);
  return r.grade;
}
function erro(ajuste: (g: Grade) => ResultadoAjuste, padrao: RegExp, g?: Grade): void {
  const { antes, r } = aplicar(ajuste, g);
  expect(r.erro).toMatch(padrao);
  expect(r.grade).toEqual(antes);
}

describe("aumentarSala", () => {
  it("aumenta para oeste e para leste", () => {
    const g = ok(g => aumentarSala(g, "s1", "oeste", 1));
    expect(g.salas[0]?.retangulo).toEqual({ x: 1, y: 2, w: 4, h: 3 });
    expect(g.salas[0]?.casas).toHaveLength(12);
    expect(g.casas[2]).toBe("W....W##W...W##");
    const l = ok(g => aumentarSala(g, "s2", "leste", 2));
    expect(l.casas[1]).toBe("#WWWWW##WWWWWWW");
    expect(l.salas[1]?.retangulo.w).toBe(5);
  });

  it("recusa crescer por cima de outra sala ou corredor", () => {
    erro(g => aumentarSala(g, "s3", "norte", 3), /esbarraria/);
    erro(g => aumentarSala(g, "s1", "sul", 1), /esbarraria/);
  });

  it("recusa sair da grade, sala inexistente e quantidade inválida", () => {
    erro(g => aumentarSala(g, "s1", "norte", 2), /sairia da grade/);
    erro(g => aumentarSala(g, "s2", "leste", 3), /sairia da grade/);
    erro(g => aumentarSala(g, "s9", "norte", 1), /não existe/);
    erro(g => aumentarSala(g, "s1", "oeste", 0), /inteiro/);
  });

  it("recusa empurrar parede com porta", () => {
    // sala s2 sem nada à direita; abre porta para fora na parede leste e tenta crescer para leste
    const g = ok(g => colocarPorta(g, { x: 12, y: 3 }, false));
    erro(x => aumentarSala(x, "s2", "leste", 1), /porta ou passagem/, g);
  });

  it("funciona numa masmorra gerada sem quebrar invariantes", () => {
    const g = gerarMasmorra({ semente: "ajuste", salas: 6 });
    for (const d of ["norte", "leste", "sul", "oeste"] as const)
      for (const s of g.salas) {
        const r = aumentarSala(g, s.id, d, 1);
        expect(validarGrade(r.grade)).toEqual([]);
      }
  });
});

describe("colocarPorta", () => {
  it("abre porta para fora numa parede junto à rocha", () => {
    const g = ok(g => colocarPorta(g, { x: 4, y: 1 }, true));
    expect(g.portas.at(-1)).toEqual({ id: "p3", pos: { x: 4, y: 1 }, salas: ["s1", null], secreta: true });
    expect(g.casas[1]).toBe("#WWW.W##WWWWW##");
  });

  it("recusa rocha, canto, porta existente e fora da grade", () => {
    erro(g => colocarPorta(g, { x: 0, y: 0 }, false), /parede/);
    erro(g => colocarPorta(g, { x: 1, y: 1 }, false), /não encosta/);
    erro(g => colocarPorta(g, { x: 8, y: 3 }, false), /Já há uma porta/);
    erro(g => colocarPorta(g, { x: 99, y: 0 }, false), /fora da grade/);
  });
});

describe("objetos", () => {
  it("adiciona no centro sem posição e na posição pedida", () => {
    const a = ok(g => adicionarObjeto(g, "altar", "s1"));
    expect(a.objetos.at(-1)).toEqual({ id: "o2", tipo: "altar", pos: { x: 3, y: 3 }, sala: "s1" });
    const b = ok(g => adicionarObjeto(g, "barril", "s1"), a);
    expect(b.objetos.at(-1)?.pos).toEqual({ x: 3, y: 2 });
    const c = ok(g => adicionarObjeto(g, "urna", "s2", { x: 10, y: 4 }));
    expect(c.objetos.at(-1)).toMatchObject({ id: "o2", sala: "s2", pos: { x: 10, y: 4 } });
  });

  it("recusa casa de outra sala, ocupada, parede, sala inexistente e tipo vazio", () => {
    erro(g => adicionarObjeto(g, "urna", "s1", { x: 10, y: 3 }), /não é da sala/);
    erro(g => adicionarObjeto(g, "urna", "s1", { x: 2, y: 2 }), /já tem objeto/);
    erro(g => adicionarObjeto(g, "urna", "s9"), /não existe/);
    erro(g => adicionarObjeto(g, " ", "s1"), /Tipo/);
    const comParede = ok(g => mudarCasa(g, { x: 4, y: 4 }, "W"));
    erro(g => adicionarObjeto(g, "urna", "s1", { x: 4, y: 4 }), /bloqueia/, comParede);
  });

  it("remove objeto existente e recusa id desconhecido", () => {
    expect(ok(g => removerObjeto(g, "o1")).objetos).toEqual([]);
    erro(g => removerObjeto(g, "o9"), /não existe/);
  });
});

describe("mudarCasa", () => {
  it("troca chão por cobertura", () => {
    expect(ok(g => mudarCasa(g, { x: 3, y: 3 }, "H")).casas[3]).toBe("#W.H........W##");
  });

  it("recusa desconectar sala, chão solto na rocha, objeto em parede e letra inválida", () => {
    erro(g => mudarCasa(g, { x: 3, y: 6 }, "W"), /não alcançáveis/);
    erro(g => mudarCasa(g, { x: 0, y: 0 }, "."), /sem área/);
    erro(g => mudarCasa(g, { x: 2, y: 2 }, "W"), /bloqueia/);
    erro(g => mudarCasa(g, { x: 8, y: 3 }, "D"), /precisa ser chão/);
    erro(g => mudarCasa(g, { x: 3, y: 3 }, "Z" as Casa), /Casa inválida/);
  });
});

describe("renomearSala", () => {
  it("renomeia e recusa nome vazio, longo ou com quebra de linha", () => {
    expect(ok(g => renomearSala(g, "s2", "  Cripta do Rei ")).salas[1]?.nome).toBe("Cripta do Rei");
    erro(g => renomearSala(g, "s2", ""), /1 a 80/);
    erro(g => renomearSala(g, "s2", "x".repeat(81)), /1 a 80/);
    erro(g => renomearSala(g, "s2", "a\nb"), /quebra de linha/);
    erro(g => renomearSala(g, "s9", "x"), /não existe/);
  });
});
