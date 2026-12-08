import type { Grade } from "../tipos";

export function montarGrade(casas: string[], extra: Partial<Grade> = {}): Grade {
  return {
    versao: 1, semente: "t", largura: casas[0]!.length, altura: casas.length,
    casas, salas: [], corredores: [], portas: [], objetos: [], ...extra,
  };
}

export type Chamada = { nome: string; args: unknown[]; fillStyle: unknown };

/** Contexto 2D falso que registra as chamadas. */
export function contextoFalso() {
  const chamadas: Chamada[] = [];
  const estado: Record<string, unknown> = { fillStyle: "" };
  const alvo = new Proxy(estado, {
    get(t, p: string) {
      if (p in t) return t[p];
      return (...args: unknown[]) => { chamadas.push({ nome: p, args, fillStyle: t.fillStyle }); };
    },
    set(t, p: string, v) { t[p] = v; return true; },
  });
  return { ctx: alvo as unknown as CanvasRenderingContext2D, chamadas, estado };
}
