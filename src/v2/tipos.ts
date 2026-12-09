/**
 * Contrato v2 do mapa. Mudanças só com o principal.
 *
 * Diferenças da v1:
 * - um gerador por CENÁRIO (masmorra, caverna, floresta, casa, vila, cidade, navio, cemiterio);
 * - paredes e portas ficam nas BORDAS entre casas (parede fina), não ocupam casa;
 * - "área" no lugar de "sala": sala, cômodo, clareira, rua, praça, construção, convés…; áreas podem ter pai
 *   (cômodo dentro de construção), e é a unidade que o mestre revela;
 * - objetos com posição fracionária, tamanho, rotação e efeito tático (cobertura) — árvore, mesa, cama, baú, fogueira;
 * - luzes (brilho de fogueira, lareira, vela).
 * O desenho é feito por código (traço), sem tileset obrigatório.
 */

export type Cenario =
  | "masmorra" | "caverna" | "floresta" | "casa" | "vila" | "cidade" | "navio" | "cemiterio"
  | "estrada" | "acampamento" | "ruinas" | "templo" | "taverna" | "torre"
  | "pantano" | "costa" | "deserto" | "oasis" | "desfiladeiro"
  | "mina" | "esgoto" | "forte" | "arena";
export const CENARIOS: readonly Cenario[] = [
  "masmorra", "caverna", "floresta", "casa", "vila", "cidade", "navio", "cemiterio",
  "estrada", "acampamento", "ruinas", "templo", "taverna", "torre",
  "pantano", "costa", "deserto", "oasis", "desfiladeiro",
  "mina", "esgoto", "forte", "arena",
];

/**
 * Terreno de cada casa:
 *   "#" fora/maciço (rocha da caverna, mata fechada, mar em volta do navio, fora dos muros)
 *   "." chão andável       "=" caminho/rua/estrada (andável)     "~" água rasa (difícil)
 *   "W" água funda (bloqueia)   "C" abismo (bloqueia)   "D" terreno difícil (entulho, raízes, cascalho)
 */
export type Terreno = "#" | "." | "=" | "~" | "W" | "C" | "D";
export const TERRENOS: readonly Terreno[] = ["#", ".", "=", "~", "W", "C", "D"];

export type Pos = { x: number; y: number };

/**
 * Borda de uma casa. Forma canônica: só "n" (borda de cima) e "o" (borda da esquerda) da casa (x, y).
 * A borda de baixo de (x, y) é a "n" de (x, y+1); a da direita é a "o" de (x+1, y).
 * x vai até `largura` (borda direita da grade) e y até `altura` (borda de baixo).
 */
export type Borda = { x: number; y: number; lado: "n" | "o" };

export type TipoArea =
  | "sala" | "corredor" | "comodo" | "clareira" | "trilha" | "gruta"
  | "rua" | "praca" | "construcao" | "conves" | "cabine" | "porao" | "patio";

export type Area = {
  id: string;
  nome: string;
  tipo: TipoArea;
  /** Função opcional para mobiliar e nomear: "quarto", "cozinha", "taverna", "ferreiro", "templo", "acampamento"… */
  funcao?: string;
  /** Área-mãe (cômodo → construção). Revelar a mãe NÃO revela as filhas. */
  pai?: string;
  casas: Pos[];
};

export type Porta = {
  id: string;
  borda: Borda;
  /** As duas áreas que a porta liga; null = lado de fora/nenhuma área. */
  areas: [string | null, string | null];
  tipo: "porta" | "secreta" | "arco" | "portao" | "escada";
};

/** Efeito tático (letras do Antares): H meia, Q três quartos, T total (bloqueia visão e passagem). */
export type Cobertura = "H" | "Q" | "T";

export type Objeto = {
  id: string;
  /** Catálogo aberto: "arvore", "arbusto", "tronco", "toco", "pedra", "rocha", "fogueira", "barraca", "mesa", "cadeira",
   *  "cama", "bau", "barril", "caixote", "estante", "lareira", "altar", "sarcofago", "ossos", "pilar", "estatua",
   *  "poco", "fonte", "carroca", "mastro", "leme", "canhao", "escada", "alcapao", "corda", "entulho"… */
  tipo: string;
  /** Centro em unidades de casa (fracionário permitido). */
  pos: Pos;
  /** Tamanho em casas (largura, altura) antes da rotação. */
  tamanho: { w: number; h: number };
  /** Graus, sentido horário. */
  rotacao: number;
  /** Área que contém o objeto (para o recorte); null = fora de qualquer área (ex.: árvore da mata). */
  area: string | null;
  cobertura?: Cobertura;
  /** Variação visual estável (0..1), sorteada pela semente. */
  variacao: number;
};

export type Luz = { pos: Pos; raio: number; cor: "fogo" | "magia" | "dia" };

export type AndarMapa = {
  /** 0 = Térreo (T), positivo = acima (1, 2, 3…), negativo = subsolo (-1, -2, -3…). */
  nivel: number;
  /** Rótulo curto para UI ("T", "1", "2", "-1"…). */
  rotulo: string;
  /** Nome descritivo do pavimento ("Térreo", "1º Andar — Quartos", "Porão"…). */
  nome: string;
  /** Mapa completo daquele pavimento (mesmas dimensões, escadas alinhadas). */
  mapa: Mapa;
};

export type Mapa = {
  versao: 2;
  cenario: Cenario;
  semente: string;
  largura: number;
  altura: number;
  /** `altura` linhas de `largura` letras de `Terreno`. */
  terreno: string[];
  paredes: Borda[];
  portas: Porta[];
  areas: Area[];
  objetos: Objeto[];
  luzes: Luz[];
  /** Presente quando o mapa possui camadas/pavimentos (inclui o pavimento principal). */
  andares?: AndarMapa[];
};

export const CENARIOS_MULTI_ANDAR: readonly Cenario[] = ["torre", "taverna", "navio", "masmorra"];

export type FaixaQuantidade = { min: number; max: number };

/** Limites mínimo e máximo de `quantidade` por cenário e tamanho; null = cenário não usa quantidade. */
export const LIMITES_QUANTIDADE: Record<Cenario, Record<Tamanho, FaixaQuantidade> | null> = {
  masmorra: { pequeno: { min: 2, max: 7 }, medio: { min: 3, max: 11 }, grande: { min: 4, max: 16 } },
  caverna: { pequeno: { min: 1, max: 2 }, medio: { min: 1, max: 3 }, grande: { min: 1, max: 4 } },
  floresta: { pequeno: { min: 1, max: 3 }, medio: { min: 2, max: 4 }, grande: { min: 3, max: 6 } },
  casa: { pequeno: { min: 1, max: 6 }, medio: { min: 2, max: 9 }, grande: { min: 3, max: 12 } },
  vila: { pequeno: { min: 2, max: 10 }, medio: { min: 4, max: 16 }, grande: { min: 6, max: 22 } },
  cidade: { pequeno: { min: 15, max: 90 }, medio: { min: 30, max: 140 }, grande: { min: 50, max: 210 } },
  cemiterio: { pequeno: { min: 1, max: 3 }, medio: { min: 1, max: 5 }, grande: { min: 1, max: 7 } },
  acampamento: { pequeno: { min: 2, max: 6 }, medio: { min: 3, max: 9 }, grande: { min: 4, max: 12 } },
  ruinas: { pequeno: { min: 2, max: 4 }, medio: { min: 3, max: 6 }, grande: { min: 4, max: 8 } },
  pantano: { pequeno: { min: 2, max: 5 }, medio: { min: 3, max: 8 }, grande: { min: 4, max: 10 } },
  oasis: { pequeno: { min: 1, max: 3 }, medio: { min: 1, max: 4 }, grande: { min: 2, max: 6 } },
  mina: { pequeno: { min: 2, max: 5 }, medio: { min: 3, max: 8 }, grande: { min: 4, max: 12 } },
  navio: null,
  estrada: null,
  templo: null,
  taverna: null,
  torre: null,
  costa: null,
  deserto: null,
  desfiladeiro: null,
  esgoto: null,
  forte: null,
  arena: null,
};

export function limitesQuantidade(cenario: Cenario, tamanho: Tamanho = "medio"): FaixaQuantidade | null {
  const porTamanho = LIMITES_QUANTIDADE[cenario];
  return porTamanho ? porTamanho[tamanho] : null;
}

export function rotuloNivel(nivel: number): string {
  return nivel === 0 ? "T" : String(nivel);
}

export const LIMITE_LADO_V2 = 120;

export type Tamanho = "pequeno" | "medio" | "grande";

export type OpcoesMapa = {
  cenario: Cenario;
  semente: string;
  tamanho?: Tamanho;
  /** Dica de quantidade principal: salas da masmorra, cômodos da casa, construções da vila/cidade, clareiras da floresta, mausoléus do cemitério. */
  quantidade?: number;
  /** Tema livre que ajusta mobília/objetos: "cripta", "acampamento", "taverna", "pirata"… */
  tema?: string;
  secretas?: number;
  /** Quantidade de andares/camadas (mínimo 1) para cenários multi-andar (torre, taverna, navio, masmorra). */
  andares?: number;
};

/**
 * Ajustes pontuais (pacote: `ajustarMapa(mapa, acao): ResultadoAjusteV2` em `src/v2/ajustes.ts`).
 * Puro, não muta a entrada; revalida com `validarMapa` e, se quebrar, devolve `erro` e o mapa original.
 */
export type AcaoAjuste =
  | { acao: "renomear_area"; area: string; nome: string }
  | { acao: "adicionar_objeto"; tipo: string; area: string; pos?: Pos; tamanho?: { w: number; h: number }; rotacao?: number; cobertura?: Cobertura }
  | { acao: "remover_objeto"; objeto: string }
  | { acao: "mudar_terreno"; pos: Pos; terreno: Terreno }
  | { acao: "colocar_porta"; borda: Borda; tipo: Porta["tipo"] }
  | { acao: "remover_porta"; porta: string }
  | { acao: "colocar_parede"; borda: Borda }
  | { acao: "remover_parede"; borda: Borda }
  | { acao: "adicionar_luz"; pos: Pos; raio: number; cor: Luz["cor"] }
  | { acao: "remover_luz"; indice: number };

export type ResultadoAjusteV2 = { mapa: Mapa; erro?: string };
