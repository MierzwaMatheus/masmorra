import { describe, expect, it } from "vitest";
import { COR_VEU, desenhar, resolverCasa, tamanhoEmPixels } from "./desenhar.js";
import { tilesetCores } from "./cores.js";
import type { Tileset } from "./tileset.js";
import { contextoFalso, montarGrade } from "./util-teste";

const conta = (c: { nome: string }[], n: string) => c.filter((x) => x.nome === n).length;

describe("tamanhoEmPixels", () => {
  it("multiplica pela casa", () => {
    expect(tamanhoEmPixels(montarGrade(["...", "..."]), 10)).toEqual({ largura: 30, altura: 20 });
  });
});

describe("desenhar", () => {
  const g = montarGrade(["#W#", "W.W", "#W#"]);

  it("tileset de cores: um fillRect por casa, sem drawImage", () => {
    const { ctx, chamadas, estado } = contextoFalso();
    desenhar(ctx, g, tilesetCores, { tamanhoCasa: 10, grade: false });
    expect(conta(chamadas, "clearRect")).toBe(1);
    expect(conta(chamadas, "fillRect")).toBe(9);
    expect(conta(chamadas, "drawImage")).toBe(0);
    expect(conta(chamadas, "strokeRect")).toBe(4); // contorno das 4 paredes
    expect(estado.imageSmoothingEnabled).toBe(false);
  });

  it("tileset com imagem: um drawImage por casa com recorte", () => {
    const ts: Tileset = {
      ...tilesetCores,
      imagem: {} as CanvasImageSource,
      casas: { ".": { x: 0, y: 0, w: 16, h: 16 }, W: { x: 16, y: 0, w: 16, h: 16 }, "#": "#000" },
    };
    const { ctx, chamadas } = contextoFalso();
    desenhar(ctx, g, ts, { tamanhoCasa: 10, grade: false });
    expect(conta(chamadas, "drawImage")).toBe(5);
    expect(conta(chamadas, "fillRect")).toBe(4);
  });

  it("linhas da grade ligadas por padrão e desligáveis", () => {
    const a = contextoFalso();
    desenhar(a.ctx, g, tilesetCores, { tamanhoCasa: 10 });
    expect(conta(a.chamadas, "stroke")).toBe(1);
    expect(conta(a.chamadas, "lineTo")).toBe(8);
    const b = contextoFalso();
    desenhar(b.ctx, g, tilesetCores, { tamanhoCasa: 10, grade: false });
    expect(conta(b.chamadas, "stroke")).toBe(0);
  });

  it("portas e objetos entram depois das casas", () => {
    const gg = montarGrade(["...", "...", "..."], {
      portas: [{ id: "p1", pos: { x: 1, y: 0 }, salas: ["s1", null], secreta: true }],
      objetos: [{ id: "o1", tipo: "bau", pos: { x: 2, y: 2 }, sala: "s1" }],
    });
    const { ctx, chamadas } = contextoFalso();
    desenhar(ctx, gg, tilesetCores, { tamanhoCasa: 10, grade: false });
    expect(conta(chamadas, "fillRect")).toBe(11);
    expect(chamadas.find((c) => c.nome === "fillText")?.args[0]).toBe("B");
    expect(conta(chamadas, "setLineDash")).toBe(2);
  });

  it("escurecer aplica véu só nas casas da sala indicada", () => {
    const gg = montarGrade(["...", "...", "..."], {
      salas: [
        { id: "a", nome: "A", retangulo: { x: 0, y: 0, w: 1, h: 2 }, casas: [{ x: 0, y: 0 }, { x: 0, y: 1 }] },
        { id: "b", nome: "B", retangulo: { x: 2, y: 0, w: 1, h: 1 }, casas: [{ x: 2, y: 0 }] },
      ],
    });
    const { ctx, chamadas } = contextoFalso();
    desenhar(ctx, gg, tilesetCores, { tamanhoCasa: 10, grade: false, escurecerSalas: new Set(["a"]) });
    const veus = chamadas.filter((c) => c.nome === "fillRect" && c.fillStyle === COR_VEU);
    expect(veus.map((v) => v.args)).toEqual([[0, 0, 10, 10], [0, 10, 10, 10]]);
  });

  it("sem escurecerSalas não há véu", () => {
    const { ctx, chamadas } = contextoFalso();
    desenhar(ctx, g, tilesetCores, { tamanhoCasa: 10, grade: false });
    expect(chamadas.some((c) => c.fillStyle === COR_VEU)).toBe(false);
  });

  it("'#' é desenhada como rocha, não como chão", () => {
    const { ctx, chamadas } = contextoFalso();
    desenhar(ctx, montarGrade(["#"]), tilesetCores, { tamanhoCasa: 10, grade: false });
    expect(chamadas.find((c) => c.nome === "fillRect")?.fillStyle).toBe(tilesetCores.casas["#"]);
    expect(tilesetCores.casas["#"]).not.toBe(tilesetCores.casas["."]);
  });
});

describe("resolverCasa", () => {
  const r = (n: number) => ({ x: n * 16, y: 0, w: 16, h: 16 });
  it("variações são determinísticas pela posição e variam no espaço", () => {
    const ts: Tileset = { ...tilesetCores, casas: { ".": [r(0), r(1), r(2), r(3)] } };
    const g = montarGrade(["........", "........", "........", "........"]);
    const escolhas = new Set<unknown>();
    for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) {
      const a = resolverCasa(g, ts, { x, y }, ".");
      expect(resolverCasa(g, ts, { x, y }, ".")).toBe(a);
      escolhas.add(a);
    }
    expect(escolhas.size).toBeGreaterThan(1);
  });
  it("porMascara escolhe pelo encaixe", () => {
    const porMascara: Record<number, ReturnType<typeof r>> = {};
    for (let m = 0; m < 16; m++) porMascara[m] = r(m);
    const ts: Tileset = { ...tilesetCores, casas: { W: { porMascara } } };
    const g = montarGrade(["WW", ".."]);
    expect(resolverCasa(g, ts, { x: 0, y: 0 }, "W")).toBe(porMascara[2]);
    expect(resolverCasa(g, ts, { x: 1, y: 0 }, "W")).toBe(porMascara[8]);
  });
});
