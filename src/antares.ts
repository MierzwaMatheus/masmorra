import type { Grade } from "./tipos.js";

/**
 * Recorte no formato `mapMask` do Antares: `'\n' + linhas.join('\n')`.
 * Com `salaId`, só o interior (retângulo) da sala; sem, a grade inteira. A rocha `#` vira parede
 * `W` (o Antares não conhece rocha). Lança erro se a sala não existir.
 */
export function paraMascaraAntares(g: Grade, salaId?: string): string {
  let r = { x: 0, y: 0, w: g.largura, h: g.altura };
  if (salaId !== undefined) {
    const sala = g.salas.find(s => s.id === salaId);
    if (!sala) throw new Error(`Sala ${salaId} não existe.`);
    r = sala.retangulo;
  }
  const linhas: string[] = [];
  for (let y = r.y; y < r.y + r.h; y++) linhas.push((g.casas[y] ?? "").slice(r.x, r.x + r.w).replace(/#/g, "W"));
  return "\n" + linhas.join("\n");
}
