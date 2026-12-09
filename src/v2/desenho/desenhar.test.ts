import { describe, expect, it } from "vitest";
import type { Mapa, Objeto, Porta } from "../tipos.js";
import { desenharMapa, tamanhoEmPixelsV2 } from "./desenhar.js";
import { ESTILO_CADERNO, ESTILO_NOTURNO } from "./estilo.js";
import { cadeiasDeParede, lacosContorno } from "./geometria.js";

type Chamada = { nome: string; args: unknown[]; fillStyle: unknown };

/** Contexto 2D falso: registra chamadas (com o fillStyle do momento) e devolve gradientes de mentira. */
function contextoFalso() {
  const chamadas: Chamada[] = [];
  const estado: Record<string, unknown> = { fillStyle: "", strokeStyle: "", lineWidth: 1, globalAlpha: 1 };
  const gradiente = () => ({ addColorStop: (...args: unknown[]) => chamadas.push({ nome: "addColorStop", args, fillStyle: null }) });
  const ctx = new Proxy(estado, {
    get(alvo, p: string) {
      if (p === "createRadialGradient" || p === "createLinearGradient") {
        return (...args: unknown[]) => { chamadas.push({ nome: p, args, fillStyle: null }); return gradiente(); };
      }
      if (p in alvo) return alvo[p];
      return (...args: unknown[]) => { chamadas.push({ nome: p, args, fillStyle: alvo.fillStyle }); };
    },
    set(alvo, p: string, v) { alvo[p] = v; return true; },
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, chamadas };
}

/** Masmorra mínima: duas salas lado a lado ligadas por uma porta secreta, uma porta comum para fora. */
function mapaPequeno(extra: Partial<Mapa> = {}): Mapa {
  // salas: A = (1..2, 1..2), B = (3..4, 1..2), separadas pela borda x=3
  const t = ["######", "#....#", "#....#", "######"];
  const portas: Porta[] = [
    { id: "ps", borda: { x: 3, y: 1, lado: "o" }, areas: ["a", "b"], tipo: "secreta" },
    { id: "pc", borda: { x: 1, y: 3, lado: "n" }, areas: ["a", null], tipo: "porta" },
  ];
  const paredes = [
    { x: 3, y: 2, lado: "o" as const },
    ...[1, 2, 3, 4].flatMap((x) => [{ x, y: 1, lado: "n" as const }, { x, y: 3, lado: "n" as const }]).filter((b) => !(b.x === 1 && b.y === 3)),
    { x: 1, y: 1, lado: "o" as const }, { x: 1, y: 2, lado: "o" as const }, { x: 5, y: 1, lado: "o" as const }, { x: 5, y: 2, lado: "o" as const },
  ];
  return {
    versao: 2, cenario: "masmorra", semente: "teste", largura: 6, altura: 4, terreno: t,
    paredes, portas,
    areas: [
      { id: "a", nome: "A", tipo: "sala", casas: [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }, { x: 2, y: 2 }] },
      { id: "b", nome: "B", tipo: "sala", casas: [{ x: 3, y: 1 }, { x: 4, y: 1 }, { x: 3, y: 2 }, { x: 4, y: 2 }] },
    ],
    objetos: [
      { id: "o1", tipo: "barril", pos: { x: 1.5, y: 1.5 }, tamanho: { w: 1, h: 1 }, rotacao: 0, area: "a", variacao: 0.3 },
      { id: "o2", tipo: "mesa", pos: { x: 4, y: 2 }, tamanho: { w: 2, h: 1 }, rotacao: 90, area: "b", variacao: 0.7 },
    ],
    luzes: [{ pos: { x: 2, y: 2 }, raio: 2, cor: "fogo" }],
    ...extra,
  };
}

const desenhar = (mapa: Mapa, opcoes: Partial<Parameters<typeof desenharMapa>[2]> = {}) => {
  const f = contextoFalso();
  desenharMapa(f.ctx, mapa, { tamanhoCasa: 20, ...opcoes });
  return f.chamadas;
};

describe("desenharMapa", () => {
  it("tamanho em pixels", () => {
    expect(tamanhoEmPixelsV2(mapaPequeno(), 28)).toEqual({ largura: 168, altura: 112 });
  });

  it("é determinístico: mesmo mapa, mesmas chamadas", () => {
    const a = JSON.stringify(desenhar(mapaPequeno()));
    const b = JSON.stringify(desenhar(mapaPequeno()));
    expect(a).toBe(b);
    expect(JSON.stringify(desenhar({ ...mapaPequeno(), semente: "outra" }))).not.toBe(a);
  });

  it("não acessa document nem window", () => {
    const g = globalThis as Record<string, unknown>;
    expect(g.document).toBeUndefined();
    expect(g.window).toBeUndefined();
    expect(() => desenhar(mapaPequeno())).not.toThrow();
  });

  it("véu só nas casas das áreas pedidas", () => {
    const veu = ESTILO_CADERNO.veu;
    const rets = desenhar(mapaPequeno(), { escurecerAreas: new Set(["b"]) })
      .filter((c) => c.nome === "fillRect" && c.fillStyle === veu)
      .map((c) => c.args.join(","));
    expect(rets.sort()).toEqual(["60,20,20,20", "60,40,20,20", "80,20,20,20", "80,40,20,20"]);
    expect(desenhar(mapaPequeno()).some((c) => c.nome === "fillRect" && c.fillStyle === veu)).toBe(false);
  });

  it("porta secreta só aparece com mostrarSecretas (sem isso vira parede)", () => {
    const temS = (cs: Chamada[]) => cs.some((c) => c.nome === "fillText" && c.args[0] === "S");
    expect(temS(desenhar(mapaPequeno()))).toBe(false);
    expect(temS(desenhar(mapaPequeno(), { mostrarSecretas: true }))).toBe(true);
    // a borda da secreta entra na parede: o traço passa por x=3*20 entre y=20 e y=40
    const cadeias = cadeiasDeParede([{ x: 3, y: 1, lado: "o" }, { x: 3, y: 2, lado: "o" }]);
    expect(cadeias).toHaveLength(1);
    expect(cadeias[0]).toEqual([{ x: 3, y: 1 }, { x: 3, y: 2 }, { x: 3, y: 3 }]);
  });

  it("desenha números e nomes das áreas apenas quando mostrarAreas está ativo", () => {
    const textos = (cs: Chamada[]) => cs.filter((c) => c.nome === "fillText").map((c) => c.args[0]);
    expect(textos(desenhar(mapaPequeno()))).not.toContain("1");
    const comAreas = textos(desenhar(mapaPequeno(), { mostrarAreas: true }));
    expect(comAreas).toContain("1");
    expect(comAreas).toContain("2");
    expect(comAreas).toContain("A");
    expect(comAreas).toContain("B");
  });

  it("objeto de tipo desconhecido vira círculo com a inicial e não quebra", () => {
    const estranho: Objeto = { id: "x", tipo: "orbe", pos: { x: 2, y: 2 }, tamanho: { w: 1, h: 1 }, rotacao: 33, area: "a", variacao: 0.5 };
    const cs = desenhar(mapaPequeno({ objetos: [estranho] }));
    expect(cs.some((c) => c.nome === "fillText" && c.args[0] === "O")).toBe(true);
  });

  it("estilo trocável: o noturno muda as cores e não o mapa", () => {
    const m = mapaPequeno();
    const antes = JSON.stringify(m);
    const cs = desenhar(m, { estilo: ESTILO_NOTURNO });
    expect(JSON.stringify(m)).toBe(antes);
    expect(cs.find((c) => c.nome === "fillRect")?.fillStyle).toBe(ESTILO_NOTURNO.papel);
  });

  it("desenha todos os cenários e terrenos sem quebrar", () => {
    for (const cenario of ["masmorra", "caverna", "floresta", "casa", "vila", "cidade", "navio"] as const) {
      const terreno = ["#######", "#.=~WC#", "#.D...#", "#######"];
      const m = mapaPequeno({ cenario, terreno, largura: 7, paredes: [], portas: [] });
      expect(() => desenhar(m, { grade: true })).not.toThrow();
    }
  });
});

describe("contorno", () => {
  it("um laço por região, separando casas na diagonal", () => {
    const m = mapaPequeno({ terreno: ["####", "#.##", "##.#", "####"], largura: 4 });
    const ls = lacosContorno(m);
    expect(ls).toHaveLength(2);
    expect(ls.every((l) => l.pts.length === 4)).toBe(true);
  });
});

describe("fixturas do laboratório", () => {
  it("desenham sem quebrar nos dois estilos", async () => {
    const caminho = "../../../exemplo/v2-fixturas.js";
    let mod: { FIXTURAS: Record<string, () => Mapa> };
    try {
      mod = await import(/* @vite-ignore */ caminho);
    } catch {
      return; // precisa do dist (npm run build); sem ele o teste é pulado
    }
    for (const f of Object.values(mod.FIXTURAS)) {
      const m = f();
      for (const estilo of [ESTILO_CADERNO, ESTILO_NOTURNO]) expect(() => desenhar(m, { estilo, mostrarSecretas: true })).not.toThrow();
    }
  });
});
