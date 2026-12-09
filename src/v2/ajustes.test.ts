import { describe, expect, it } from "vitest";
import { ajustarMapa } from "./ajustes.js";
import { chaveBorda } from "./base.js";
import { gerarMapa } from "./gerar.js";
import { fixtura } from "./teste.fixtura.js";
import type { AcaoAjuste, Mapa } from "./tipos.js";
import { validarMapa } from "./validar.js";

function aplicar(acao: AcaoAjuste, m: Mapa = fixtura()) {
  const antes = JSON.stringify(m);
  const r = ajustarMapa(m, acao);
  expect(JSON.stringify(m)).toBe(antes);
  return r;
}
function ok(acao: AcaoAjuste, m?: Mapa): Mapa {
  const r = aplicar(acao, m);
  expect(r.erro).toBeUndefined();
  expect(validarMapa(r.mapa)).toEqual([]);
  return r.mapa;
}
function erro(acao: AcaoAjuste, padrao: RegExp, m: Mapa = fixtura()): void {
  const r = aplicar(acao, m);
  expect(r.erro).toMatch(padrao);
  expect(r.mapa).toBe(m);
}

describe("ajustarMapa", () => {
  it("renomeia área", () => {
    expect(ok({ acao: "renomear_area", area: "s2", nome: "Cripta" }).areas[1]!.nome).toBe("Cripta");
    erro({ acao: "renomear_area", area: "zz", nome: "X" }, /não existe/);
    erro({ acao: "renomear_area", area: "s1", nome: "  " }, /vazio/);
  });

  it("adiciona objeto na casa livre mais central, longe de portas, com id estável", () => {
    const m = ok({ acao: "adicionar_objeto", tipo: "vela", area: "s1" });
    const novo = m.objetos.at(-1)!;
    expect(novo.id).toBe("o3");
    expect(novo.area).toBe("s1");
    // centro (1,1) já tem o baú; a casa vizinha da porta p1 é (2,1) — fica livre
    expect(novo.pos).not.toEqual({ x: 1.5, y: 1.5 });
    expect(novo.pos).not.toEqual({ x: 2.5, y: 1.5 });
    expect(novo.pos.x).toBeGreaterThanOrEqual(0.5);
    // mesma entrada, mesma saída
    expect(JSON.stringify(ok({ acao: "adicionar_objeto", tipo: "vela", area: "s1" }))).toBe(JSON.stringify(m));
    // segunda vez: id seguinte
    expect(ok({ acao: "adicionar_objeto", tipo: "vela", area: "s1" }, m).objetos.at(-1)!.id).toBe("o4");
  });

  it("adiciona objeto em posição dada e recusa posição fora da área", () => {
    const m = ok({ acao: "adicionar_objeto", tipo: "mesa", area: "s2", pos: { x: 4.5, y: 0.5 }, tamanho: { w: 1, h: 1 }, cobertura: "H" });
    expect(m.objetos.at(-1)).toMatchObject({ pos: { x: 4.5, y: 0.5 }, cobertura: "H", area: "s2" });
    erro({ acao: "adicionar_objeto", tipo: "mesa", area: "s2", pos: { x: 0.5, y: 0.5 } }, /fora da área/);
    erro({ acao: "adicionar_objeto", tipo: "mesa", area: "zz" }, /não existe/);
  });

  it("mantém o prefixo de id do mapa", () => {
    const m = fixtura();
    m.objetos = m.objetos.map((o, i) => ({ ...o, id: `obj-${i + 7}` }));
    expect(ok({ acao: "adicionar_objeto", tipo: "barril", area: "s2" }, m).objetos.at(-1)!.id).toBe("obj-9");
  });

  it("remove objeto", () => {
    expect(ok({ acao: "remover_objeto", objeto: "o1" }).objetos.map(o => o.id)).toEqual(["o2"]);
    erro({ acao: "remover_objeto", objeto: "o9" }, /não existe/);
  });

  it("muda terreno dentro da área e recusa casa andável fora de área", () => {
    expect(ok({ acao: "mudar_terreno", pos: { x: 1, y: 1 }, terreno: "~" }).terreno[1]).toBe(".~.....");
    erro({ acao: "mudar_terreno", pos: { x: 3, y: 0 }, terreno: "." }, /fora de qualquer área/);
    erro({ acao: "mudar_terreno", pos: { x: 9, y: 0 }, terreno: "." }, /fora do mapa/);
  });

  it("bloquear casa tira ela da área e revalida o alcance", () => {
    const m = ok({ acao: "mudar_terreno", pos: { x: 0, y: 0 }, terreno: "#" });
    expect(m.areas[0]!.casas.some(c => c.x === 0 && c.y === 0)).toBe(false);
    // o corredor de uma casa só: a área ficaria vazia
    erro({ acao: "mudar_terreno", pos: { x: 3, y: 1 }, terreno: "W" }, /sem casas/);
  });

  it("coloca porta tirando a parede da borda e recusa borda dentro de área", () => {
    // parede entre s1 (2,0) e fora (3,0) é maciço: recusa por casa bloqueada
    erro({ acao: "colocar_porta", borda: { x: 3, y: 0, lado: "o" }, tipo: "porta" }, /bloqueada/);
    erro({ acao: "colocar_porta", borda: { x: 1, y: 1, lado: "o" }, tipo: "porta" }, /dentro da área s1/);
    erro({ acao: "colocar_porta", borda: { x: 3, y: 1, lado: "o" }, tipo: "porta" }, /já existe/);
    // borda de fora da grade (s1 → fora)
    const m = ok({ acao: "colocar_porta", borda: { x: 0, y: 1, lado: "o" }, tipo: "arco" });
    const p = m.portas.at(-1)!;
    expect(p).toMatchObject({ id: "p3", areas: [null, "s1"], tipo: "arco" });
    expect(m.paredes.some(b => chaveBorda(b) === "0,1,o")).toBe(false);
  });

  it("remove porta virando parede e recusa se isolar área", () => {
    const m = ok({ acao: "colocar_porta", borda: { x: 0, y: 1, lado: "o" }, tipo: "arco" });
    const sem = ok({ acao: "remover_porta", porta: "p3" }, m);
    expect(sem.paredes.some(b => chaveBorda(b) === "0,1,o")).toBe(true);
    erro({ acao: "remover_porta", porta: "p1" }, /inalcançável/);
    erro({ acao: "remover_porta", porta: "p9" }, /não existe/);
  });

  it("funciona em mapas gerados (porta entre cômodo e construção usa as folhas)", () => {
    const m = gerarMapa({ cenario: "casa", semente: "aj", tamanho: "medio" });
    const r = ok({ acao: "adicionar_objeto", tipo: "vela", area: m.areas.at(-1)!.id }, m);
    expect(r.objetos.length).toBe(m.objetos.length + 1);
    const porta = m.portas[0]!;
    const sem = aplicar({ acao: "remover_porta", porta: porta.id }, m);
    if (!sem.erro) expect(validarMapa(sem.mapa)).toEqual([]);
  });

  it("coloca e remove parede respeitando os invariantes do mapa", () => {
    const bordaExterna = { x: 0, y: 1, lado: "o" as const };
    const semParede = ok({ acao: "remover_parede", borda: bordaExterna });
    expect(semParede.paredes.some(b => chaveBorda(b) === "0,1,o")).toBe(false);
    erro({ acao: "remover_parede", borda: bordaExterna }, /não existe/, semParede);

    const comParede = ok({ acao: "colocar_parede", borda: bordaExterna }, semParede);
    expect(comParede.paredes.some(b => chaveBorda(b) === "0,1,o")).toBe(true);
    erro({ acao: "colocar_parede", borda: bordaExterna }, /já existe/, comParede);

    // parede dentro da mesma área folha é recusada pelo validarMapa
    erro({ acao: "colocar_parede", borda: { x: 1, y: 1, lado: "o" } }, /dentro da área s1/);
    // fechar a única passagem entre s1 e c1 isola áreas
    erro({ acao: "colocar_parede", borda: { x: 3, y: 1, lado: "o" } }, /inalcançável/);
  });

  it("adiciona e remove luzes", () => {
    const m = ok({ acao: "adicionar_luz", pos: { x: 1.5, y: 1.5 }, raio: 3.5, cor: "magia" });
    expect(m.luzes.at(-1)).toEqual({ pos: { x: 1.5, y: 1.5 }, raio: 3.5, cor: "magia" });
    const removida = ok({ acao: "remover_luz", indice: m.luzes.length - 1 }, m);
    expect(removida.luzes.length).toBe(fixtura().luzes.length);

    erro({ acao: "adicionar_luz", pos: { x: 99, y: 1 }, raio: 3, cor: "fogo" }, /fora do mapa/);
    erro({ acao: "adicionar_luz", pos: { x: 1, y: 1 }, raio: 0, cor: "fogo" }, /raio/);
    erro({ acao: "remover_luz", indice: 99 }, /não existe/);
  });
});
