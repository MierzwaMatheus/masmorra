import { inteiro, pick, shuffle, type Aleatorio } from "./rng.js";
import type { Casa, Pos, Retangulo } from "./tipos.js";
import { bloqueia, casasDe, chave, vizinhos4, type Mapa } from "./util.js";

/** Módulos 3×3 de terreno das Ruínas do Antares (`generateBoard`). `.` deixa a casa como está. */
const MODULOS_RUINAS = [
  [".W.", ".W.", "..."],
  ["...", ".H.", ".H."],
  ["W..", "WH.", "..."],
  [".Q.", "...", "..."],
  ["DD.", "D..", "..."],
  ["...", "HDH", "..."],
  [".W.", "...", ".H."],
  ["..D", ".DD", "..."],
  ["H..", "...", "..H"],
  ["...", "WQ.", "..."],
] as const;

/** Floresta: troncos (T) no lugar das paredes e mais mato (D). */
const MODULOS_FLORESTA = [
  [".T.", "...", "..."],
  ["DD.", "D..", "..."],
  ["...", ".H.", ".D."],
  ["T..", ".D.", "..."],
  ["..D", ".DD", "..."],
  ["H..", "...", "..T"],
] as const;

type Modulo = readonly [string, string, string];

export function modulosDo(bioma?: string): readonly Modulo[] {
  return bioma === "floresta" ? MODULOS_FLORESTA : MODULOS_RUINAS;
}

/** Objetos por tema; tema desconhecido ou ausente usa os genéricos. */
const OBJETOS_POR_TEMA: Record<string, readonly string[]> = {
  cripta: ["sarcofago", "ossos", "urna", "candelabro"],
  caverna: ["cogumelo", "estalagmite", "ossos", "pocas"],
  esgoto: ["grade", "lodo", "barril", "caixote"],
  templo: ["altar", "estatua", "braseiro", "banco"],
  fortaleza: ["barril", "caixote", "armeiro", "mesa"],
  floresta: ["tronco", "pedra", "arbusto"],
};
const OBJETOS_GENERICOS = ["caixote", "barril"] as const;

export function tiposDeObjeto(tema?: string): readonly string[] {
  return (tema && OBJETOS_POR_TEMA[tema.trim().toLowerCase()]) || OBJETOS_GENERICOS;
}

/** BFS no interior: toda casa livre se alcança a partir da primeira, sem sair do retângulo. */
function interiorConexo(mapa: Mapa, r: Retangulo): boolean {
  const livres = casasDe(r).filter(p => !bloqueia(mapa[p.y]?.[p.x]));
  const inicio = livres[0];
  if (!inicio) return false;
  const dentroR = (p: Pos) => p.x >= r.x && p.y >= r.y && p.x < r.x + r.w && p.y < r.y + r.h;
  const visto = new Set([chave(inicio)]);
  const fila = [inicio];
  for (let i = 0; i < fila.length; i++)
    for (const v of vizinhos4(fila[i] as Pos)) {
      if (!dentroR(v) || visto.has(chave(v)) || bloqueia(mapa[v.y]?.[v.x])) continue;
      visto.add(chave(v));
      fila.push(v);
    }
  return visto.size === livres.length;
}

/**
 * Recheia o interior `r` com módulos 3×3 (estilo `generateBoard`: sorteia vagas, módulo e espelho
 * 50%; até 30 tentativas, senão fica sem recheio). Só em salas com pelo menos 5×5: as vagas deixam
 * uma casa de folga junto às paredes. `protegidas` (casas ao lado de portas) ficam livres, e o
 * interior continua todo conexo. Muda `mapa` no lugar (mapa de trabalho do gerador).
 */
export function rechearInterior(mapa: Mapa, r: Retangulo, protegidas: ReadonlySet<string>, random: Aleatorio, modulos: readonly Modulo[]): void {
  const vagas: Pos[] = [];
  for (let y = r.y + 1; y + 3 <= r.y + r.h - 1; y += 3)
    for (let x = r.x + 1; x + 3 <= r.x + r.w - 1; x += 3) vagas.push({ x, y });
  if (vagas.length === 0) return;
  const area = r.w * r.h;
  const quantos = Math.min(vagas.length, Math.floor(area / 35) + inteiro(random, 0, 1));
  if (quantos === 0) return;
  const original = casasDe(r).map(p => ({ p, c: mapa[p.y]?.[p.x] as Casa }));
  for (let tentativa = 0; tentativa < 30; tentativa++) {
    for (const vaga of shuffle(random, vagas).slice(0, quantos)) {
      const modulo = pick(random, modulos);
      const espelho = random() < 0.5;
      modulo.forEach((linha, dy) =>
        [...linha].forEach((c, dx) => {
          const x = vaga.x + (espelho ? 2 - dx : dx);
          const y = vaga.y + dy;
          if (c !== "." && !protegidas.has(chave({ x, y }))) (mapa[y] as Casa[])[x] = c as Casa;
        }),
      );
    }
    if (interiorConexo(mapa, r)) return;
    for (const { p, c } of original) (mapa[p.y] as Casa[])[p.x] = c;
  }
}

/** Sorteia posições de objetos em casas `.` do interior, fora das protegidas. */
export function sortearObjetos(mapa: Mapa, r: Retangulo, protegidas: ReadonlySet<string>, random: Aleatorio, tema?: string): { tipo: string; pos: Pos }[] {
  const livres = casasDe(r).filter(p => mapa[p.y]?.[p.x] === "." && !protegidas.has(chave(p)));
  const quantos = Math.min(livres.length, 4, Math.floor((r.w * r.h) / 30) + inteiro(random, 0, 1));
  const tipos = tiposDeObjeto(tema);
  return shuffle(random, livres)
    .slice(0, quantos)
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map(pos => ({ tipo: pick(random, tipos), pos }));
}
