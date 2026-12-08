import { planejar, REGIAO_MIN, type Planta } from "./planta.js";
import { modulosDo, rechearInterior, sortearObjetos } from "./recheio.js";
import { seededRandom, shuffle } from "./rng.js";
import { LIMITE_LADO, type Grade, type Objeto, type OpcoesMasmorra, type OpcoesSala, type Pos, type Retangulo, type Tamanho } from "./tipos.js";
import { anelDe, casasDe, chave, deMapa, vizinhos4, type Mapa } from "./util.js";

const LADO_BASE: Record<Tamanho, number> = { pequena: 30, media: 48, grande: 64 };
export const SALAS_MIN = 3;
export const SALAS_MAX = 20;
const TENTATIVAS = 40;

/** Lado mínimo para caber `n` regiões BSP com folga. */
const ladoParaSalas = (n: number) => Math.ceil(Math.sqrt(n) * (REGIAO_MIN + 1));

/** Casas do interior encostadas numa abertura do anel (porta ou passagem): ficam sempre livres. */
function protegidasDe(mapa: Mapa, r: Retangulo): Set<string> {
  const out = new Set<string>();
  const dentroR = (p: Pos) => p.x >= r.x && p.y >= r.y && p.x < r.x + r.w && p.y < r.y + r.h;
  for (const p of anelDe(r)) if (mapa[p.y]?.[p.x] === ".") for (const v of vizinhos4(p)) if (dentroR(v)) out.add(chave(v));
  return out;
}

/**
 * Gera uma masmorra determinística: mesma `semente` e opções, mesma grade.
 * Tamanho: pequena ~30, media ~48 (padrão), grande ~64 de lado; cresce sozinho (até
 * `LIMITE_LADO`) se as salas pedidas não couberem.
 */
export function gerarMasmorra(opcoes: OpcoesMasmorra): Grade {
  const { semente, tema } = opcoes;
  const n = opcoes.salas;
  if (!Number.isInteger(n) || n < SALAS_MIN || n > SALAS_MAX)
    throw new Error(`Número de salas inválido (${String(n)}): use um inteiro de ${SALAS_MIN} a ${SALAS_MAX}.`);
  const secretas = opcoes.secretas ?? 0;
  if (!Number.isInteger(secretas) || secretas < 0) throw new Error(`Número de portas secretas inválido (${String(secretas)}): use um inteiro a partir de 0.`);
  const tamanho = opcoes.tamanho ?? "media";
  if (!(tamanho in LADO_BASE)) throw new Error(`Tamanho inválido (${String(tamanho)}): use pequena, media ou grande.`);

  let lado = Math.min(LIMITE_LADO, Math.max(LADO_BASE[tamanho], ladoParaSalas(n)));
  let planta: Planta | null = null;
  for (let tentativa = 0; tentativa < TENTATIVAS && !planta; tentativa++) {
    if (tentativa > 0 && tentativa % 8 === 0) lado = Math.min(LIMITE_LADO, lado + 4);
    planta = planejar(lado, n, seededRandom(`${semente}:planta:${tentativa}`));
  }
  if (!planta) throw new Error(`Não foi possível gerar ${n} salas em ${lado}×${lado}; tente outra semente ou um tamanho maior.`);

  const { mapa, salas: retangulos, ligacoes } = planta;
  const id = (i: number) => `s${i + 1}`;

  const recheio = seededRandom(`${semente}:recheio`);
  const sorteioObjetos = seededRandom(`${semente}:objetos`);
  const objetos: Objeto[] = [];
  const modulos = modulosDo();
  for (const [i, r] of retangulos.entries()) {
    const protegidas = protegidasDe(mapa, r);
    rechearInterior(mapa, r, protegidas, recheio, modulos);
    for (const o of sortearObjetos(mapa, r, protegidas, sorteioObjetos, tema))
      objetos.push({ id: `o${objetos.length + 1}`, tipo: o.tipo, pos: o.pos, sala: id(i) });
  }

  const secretasIdx = new Set(shuffle(seededRandom(`${semente}:secretas`), ligacoes.map((_, i) => i)).slice(0, secretas));
  return {
    versao: 1,
    semente,
    largura: mapa[0]?.length ?? 0,
    altura: mapa.length,
    casas: deMapa(mapa),
    salas: retangulos.map((r, i) => ({ id: id(i), nome: `Sala ${i + 1}`, retangulo: r, casas: casasDe(r) })),
    corredores: ligacoes.map((l, i) => ({ id: `c${i + 1}`, sala: id(l.a), casas: l.casas })),
    portas: ligacoes.map((l, i) => ({ id: `p${i + 1}`, pos: l.porta, salas: [id(l.b), id(l.a)], secreta: secretasIdx.has(i) })),
    objetos,
  };
}

/**
 * Sala avulsa (tabuleiro tático, fase 2 do Antares): uma sala `s1` ocupando a grade inteira,
 * sem rocha nem parede de contorno, recheada com módulos 3×3 e objetos do `bioma`.
 */
export function gerarSala(opcoes: OpcoesSala): Grade {
  const { semente, largura, altura, bioma } = opcoes;
  const ok = (v: number) => Number.isInteger(v) && v >= 3 && v <= LIMITE_LADO;
  if (!ok(largura) || !ok(altura)) throw new Error(`Tamanho de sala inválido (${String(largura)}×${String(altura)}): use inteiros de 3 a ${LIMITE_LADO}.`);
  const mapa: Mapa = Array.from({ length: altura }, () => Array.from({ length: largura }, () => "." as const));
  const r: Retangulo = { x: 0, y: 0, w: largura, h: altura };
  const nada = new Set<string>();
  rechearInterior(mapa, r, nada, seededRandom(`${semente}:recheio`), modulosDo(bioma));
  const objetos = sortearObjetos(mapa, r, nada, seededRandom(`${semente}:objetos`), bioma).map((o, i) => ({
    id: `o${i + 1}`,
    tipo: o.tipo,
    pos: o.pos,
    sala: "s1",
  }));
  return {
    versao: 1,
    semente,
    largura,
    altura,
    casas: deMapa(mapa),
    salas: [{ id: "s1", nome: "Sala 1", retangulo: r, casas: casasDe(r) }],
    corredores: [],
    portas: [],
    objetos,
  };
}
