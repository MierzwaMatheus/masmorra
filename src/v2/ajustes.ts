/**
 * Ajustes pontuais do `Mapa` v2: renomear área, pôr/tirar objeto, mudar o terreno de uma casa, pôr/tirar porta.
 * Puro: não muta a entrada. Todo resultado é revalidado com `validarMapa`; se quebrar, devolve o mapa original e `erro`.
 */
import { hashTexto } from "../util.js";
import { andavel, bordaValida, casasDaBorda, chave, chaveBorda, dentro, r2 } from "./base.js";
import { TERRENOS, type AcaoAjuste, type Area, type Borda, type Luz, type Mapa, type Objeto, type Porta, type Pos, type ResultadoAjusteV2 } from "./tipos.js";
import { validarMapa } from "./validar.js";

const clonar = (m: Mapa): Mapa => JSON.parse(JSON.stringify(m)) as Mapa;
const falha = (original: Mapa, erro: string): ResultadoAjusteV2 => ({ mapa: original, erro });
const fmtPos = (p: Pos) => `(${p.x},${p.y})`;
const fmtBorda = (b: Borda) => `(${b.x},${b.y},${b.lado})`;

/** Próximo id no padrão já usado pela coleção (prefixo mais comum + maior número + 1), único no mapa todo. */
function proximoIdV2(idsDaColecao: readonly string[], todos: ReadonlySet<string>, padrao: string): string {
  const contagem = new Map<string, number>();
  const maior = new Map<string, number>();
  for (const id of idsDaColecao) {
    const m = /^(.*?)(\d+)$/.exec(id);
    if (!m) continue;
    const prefixo = m[1] as string;
    contagem.set(prefixo, (contagem.get(prefixo) ?? 0) + 1);
    maior.set(prefixo, Math.max(maior.get(prefixo) ?? 0, Number(m[2])));
  }
  let prefixo = padrao;
  let melhor = 0;
  for (const [p, n] of contagem) if (n > melhor || (n === melhor && p < prefixo)) [prefixo, melhor] = [p, n];
  let n = (maior.get(prefixo) ?? 0) + 1;
  while (todos.has(`${prefixo}${n}`)) n++;
  return `${prefixo}${n}`;
}

const todosIds = (m: Mapa): Set<string> =>
  new Set([...m.areas.map(a => a.id), ...m.portas.map(p => p.id), ...m.objetos.map(o => o.id)]);

/** Área folha de uma casa (a que não é mãe de outra que também contém a casa); null = fora de qualquer área. */
function folhaDaCasa(m: Mapa, p: Pos): string | null {
  const k = chave(p);
  const lista = m.areas.filter(a => a.casas.some(c => chave(c) === k));
  if (lista.length === 0) return null;
  const folha = lista.find(a => !lista.some(o => o.pai === a.id)) ?? lista[0];
  return (folha as Area).id;
}

const letra = (m: Mapa, p: Pos): string | undefined =>
  dentro(m, p.x, p.y) ? m.terreno[p.y]?.[p.x] : undefined;

/** O objeto ocupa a casa? (retângulo girado aproximado pelo retângulo alinhado, com folga). */
function ocupa(o: Objeto, c: Pos): boolean {
  const giro = Math.abs(Math.round(o.rotacao / 90)) % 2 === 1;
  const w = giro ? o.tamanho.h : o.tamanho.w;
  const h = giro ? o.tamanho.w : o.tamanho.h;
  const sx = Math.min(o.pos.x + w / 2, c.x + 1) - Math.max(o.pos.x - w / 2, c.x);
  const sy = Math.min(o.pos.y + h / 2, c.y + 1) - Math.max(o.pos.y - h / 2, c.y);
  return sx > 0.15 && sy > 0.15;
}

function adicionarObjeto(m: Mapa, acao: Extract<AcaoAjuste, { acao: "adicionar_objeto" }>): Mapa | string {
  const area = m.areas.find(a => a.id === acao.area);
  if (!area) return `área ${acao.area} não existe`;
  if (!acao.tipo.trim()) return "o objeto precisa de um tipo";
  const tamanho = acao.tamanho ?? { w: 1, h: 1 };
  if (!(tamanho.w > 0 && tamanho.h > 0)) return "tamanho do objeto inválido";
  let pos: Pos;
  if (acao.pos) {
    const casa = { x: Math.floor(acao.pos.x), y: Math.floor(acao.pos.y) };
    if (!area.casas.some(c => c.x === casa.x && c.y === casa.y)) return `a posição ${fmtPos(acao.pos)} fica fora da área ${area.id}`;
    pos = { x: r2(acao.pos.x), y: r2(acao.pos.y) };
  } else {
    // Casas encostadas numa porta ficam livres para não bloquear a passagem.
    const juntoPorta = new Set(m.portas.flatMap(p => casasDaBorda(p.borda).map(chave)));
    const livres = area.casas.filter(
      c => andavel(letra(m, c)) && !juntoPorta.has(chave(c)) && !m.objetos.some(o => ocupa(o, c)),
    );
    if (livres.length === 0) return `não há casa livre na área ${area.id}`;
    const base = area.casas.filter(c => andavel(letra(m, c)));
    const cx = base.reduce((s, c) => s + c.x + 0.5, 0) / base.length;
    const cy = base.reduce((s, c) => s + c.y + 0.5, 0) / base.length;
    const d = (c: Pos) => (c.x + 0.5 - cx) ** 2 + (c.y + 0.5 - cy) ** 2;
    const melhor = [...livres].sort((a, b) => d(a) - d(b) || a.y - b.y || a.x - b.x)[0] as Pos;
    pos = { x: melhor.x + 0.5, y: melhor.y + 0.5 };
  }
  const id = proximoIdV2(m.objetos.map(o => o.id), todosIds(m), "o");
  const variacao = r2((parseInt(hashTexto(`${m.semente}:${id}`).slice(0, 8), 16) % 1000) / 1000);
  const objeto: Objeto = {
    id,
    tipo: acao.tipo,
    pos,
    tamanho: { w: r2(tamanho.w), h: r2(tamanho.h) },
    rotacao: Math.round(acao.rotacao ?? 0),
    area: area.id,
    ...(acao.cobertura ? { cobertura: acao.cobertura } : {}),
    variacao,
  };
  m.objetos.push(objeto);
  return m;
}

function mudarTerreno(m: Mapa, pos: Pos, terreno: string): Mapa | string {
  if (!TERRENOS.includes(terreno as never)) return `terreno desconhecido "${terreno}"`;
  if (!Number.isInteger(pos.x) || !Number.isInteger(pos.y) || !dentro(m, pos.x, pos.y)) return `casa ${fmtPos(pos)} fora do mapa`;
  const k = chave(pos);
  const naArea = m.areas.some(a => a.casas.some(c => chave(c) === k));
  if (andavel(terreno)) {
    if (!naArea) return `a casa ${fmtPos(pos)} ficaria andável fora de qualquer área`;
  } else {
    for (const a of m.areas) a.casas = a.casas.filter(c => chave(c) !== k);
    const vazia = m.areas.find(a => a.casas.length === 0);
    if (vazia) return `a área ${vazia.id} ficaria sem casas`;
  }
  const linha = m.terreno[pos.y] as string;
  m.terreno[pos.y] = linha.slice(0, pos.x) + terreno + linha.slice(pos.x + 1);
  return m;
}

function colocarPorta(m: Mapa, borda: Borda, tipo: Porta["tipo"]): Mapa | string {
  if (!bordaValida(m, borda)) return `borda ${fmtBorda(borda)} inválida`;
  const kb = chaveBorda(borda);
  if (m.portas.some(p => chaveBorda(p.borda) === kb)) return `já existe porta na borda ${fmtBorda(borda)}`;
  const [c1, c2] = casasDaBorda(borda);
  const lados = [c1, c2].map(c => (dentro(m, c.x, c.y) ? folhaDaCasa(m, c) : null)) as [string | null, string | null];
  if (lados[0] === lados[1])
    return lados[0] === null
      ? `a borda ${fmtBorda(borda)} não toca nenhuma área`
      : `a borda ${fmtBorda(borda)} fica dentro da área ${lados[0]}`;
  for (const c of [c1, c2])
    if (dentro(m, c.x, c.y) && !andavel(letra(m, c))) return `a porta ${fmtBorda(borda)} daria em casa bloqueada ${fmtPos(c)}`;
  const id = proximoIdV2(m.portas.map(p => p.id), todosIds(m), "p");
  m.paredes = m.paredes.filter(b => chaveBorda(b) !== kb);
  m.portas.push({ id, borda: { x: borda.x, y: borda.y, lado: borda.lado }, areas: lados, tipo });
  return m;
}

function removerPorta(m: Mapa, id: string): Mapa | string {
  const porta = m.portas.find(p => p.id === id);
  if (!porta) return `porta ${id} não existe`;
  m.portas = m.portas.filter(p => p.id !== id);
  const kb = chaveBorda(porta.borda);
  if (!m.paredes.some(b => chaveBorda(b) === kb)) m.paredes.push({ ...porta.borda });
  return m;
}

const CORES_LUZ: readonly Luz["cor"][] = ["fogo", "magia", "dia"];

function colocarParede(m: Mapa, borda: Borda): Mapa | string {
  if (!bordaValida(m, borda)) return `borda ${fmtBorda(borda)} inválida`;
  const kb = chaveBorda(borda);
  if (m.paredes.some(b => chaveBorda(b) === kb)) return `já existe parede na borda ${fmtBorda(borda)}`;
  m.portas = m.portas.filter(p => chaveBorda(p.borda) !== kb);
  m.paredes.push({ x: borda.x, y: borda.y, lado: borda.lado });
  return m;
}

function removerParede(m: Mapa, borda: Borda): Mapa | string {
  if (!bordaValida(m, borda)) return `borda ${fmtBorda(borda)} inválida`;
  const kb = chaveBorda(borda);
  if (!m.paredes.some(b => chaveBorda(b) === kb)) return `não existe parede na borda ${fmtBorda(borda)}`;
  m.paredes = m.paredes.filter(b => chaveBorda(b) !== kb);
  return m;
}

function adicionarLuz(m: Mapa, acao: Extract<AcaoAjuste, { acao: "adicionar_luz" }>): Mapa | string {
  if (!CORES_LUZ.includes(acao.cor)) return `cor de luz desconhecida "${acao.cor}"`;
  if (!(acao.raio > 0 && Number.isFinite(acao.raio))) return "raio de luz inválido";
  if (!(acao.pos.x >= 0 && acao.pos.y >= 0 && acao.pos.x <= m.largura && acao.pos.y <= m.altura))
    return `posição ${fmtPos(acao.pos)} fora do mapa`;
  m.luzes.push({ pos: { x: r2(acao.pos.x), y: r2(acao.pos.y) }, raio: r2(acao.raio), cor: acao.cor });
  return m;
}

function removerLuz(m: Mapa, indice: number): Mapa | string {
  if (!Number.isInteger(indice) || indice < 0 || indice >= m.luzes.length) return `luz ${indice} não existe`;
  m.luzes.splice(indice, 1);
  return m;
}

function aplicar(m: Mapa, acao: AcaoAjuste): Mapa | string {
  switch (acao.acao) {
    case "renomear_area": {
      const area = m.areas.find(a => a.id === acao.area);
      if (!area) return `área ${acao.area} não existe`;
      if (!acao.nome.trim()) return "o nome não pode ficar vazio";
      area.nome = acao.nome.trim();
      return m;
    }
    case "adicionar_objeto":
      return adicionarObjeto(m, acao);
    case "remover_objeto": {
      if (!m.objetos.some(o => o.id === acao.objeto)) return `objeto ${acao.objeto} não existe`;
      m.objetos = m.objetos.filter(o => o.id !== acao.objeto);
      return m;
    }
    case "mudar_terreno":
      return mudarTerreno(m, acao.pos, acao.terreno);
    case "colocar_porta":
      return colocarPorta(m, acao.borda, acao.tipo);
    case "remover_porta":
      return removerPorta(m, acao.porta);
    case "colocar_parede":
      return colocarParede(m, acao.borda);
    case "remover_parede":
      return removerParede(m, acao.borda);
    case "adicionar_luz":
      return adicionarLuz(m, acao);
    case "remover_luz":
      return removerLuz(m, acao.indice);
    default:
      return `ação desconhecida: ${(acao as { acao: string }).acao}`;
  }
}

/** Aplica um ajuste pontual. Com `erro`, `mapa` é o original, sem mudança. */
export function ajustarMapa(mapa: Mapa, acao: AcaoAjuste): ResultadoAjusteV2 {
  const r = aplicar(clonar(mapa), acao);
  if (typeof r === "string") return falha(mapa, r);
  const erros = validarMapa(r);
  if (erros.length) return falha(mapa, `o ajuste quebraria o mapa: ${erros.slice(0, 5).join("; ")}`);
  return { mapa: r };
}
