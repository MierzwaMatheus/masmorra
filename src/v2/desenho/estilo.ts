/**
 * Estilo do traço: só cores e espessuras. Trocar o estilo não muda nada do mapa.
 * Espessuras são frações do lado da casa (0.1 = 10% de `tamanhoCasa`).
 */
export type EstiloTraco = {
  nome: string;
  /** Papel de fundo (fora das áreas andáveis) e manchas de variação. */
  papel: string;
  papelMancha: string;
  /** Chão andável (mais claro que o papel no "caderno"). */
  chao: string;
  /** Tinta principal (paredes, contornos, objetos). */
  tinta: string;
  /** Tinta fraca: hachura, grade, detalhes. */
  tintaFraca: string;
  /** Preenchimento claro dos objetos (madeira, pano, pedra). */
  preenchimento: string;
  preenchimentoEscuro: string;
  /** Sombra projetada (translúcida). */
  sombra: string;
  /** Copas das árvores. */
  copa: string;
  copaClara: string;
  /** Água (lavada translúcida) e abismo. */
  agua: string;
  aguaFunda: string;
  abismo: string;
  /** Terra da trilha/caminho. */
  terra: string;
  /** Grama do lado de fora (casa, vila). */
  grama: string;
  /** Mar em volta do navio. */
  mar: string;
  /** Luz: cor do centro do brilho por tipo e modo de composição. */
  luzFogo: string;
  luzMagia: string;
  luzDia: string;
  luzComposicao: GlobalCompositeOperation;
  /** Véu sobre as áreas escurecidas (o mestre vê o que está oculto). */
  veu: string;
  /** Espessuras (fração da casa). */
  espParede: number;
  espContorno: number;
  espObjeto: number;
  espDetalhe: number;
  espGrade: number;
  /** Fonte para letras (porta secreta, objeto desconhecido). */
  fonte: string;
};

export const ESTILO_CADERNO: EstiloTraco = {
  nome: "caderno",
  papel: "#e6dcc6",
  papelMancha: "rgba(150,120,80,0.07)",
  chao: "#f7f0de",
  tinta: "#211b16",
  tintaFraca: "rgba(45,36,28,0.55)",
  preenchimento: "#efe4c9",
  preenchimentoEscuro: "#cdbd98",
  sombra: "rgba(60,45,30,0.22)",
  copa: "#d9cfa6",
  copaClara: "#ece3bf",
  agua: "rgba(110,150,165,0.32)",
  aguaFunda: "rgba(70,110,135,0.45)",
  abismo: "#2a241f",
  terra: "rgba(150,118,72,0.26)",
  grama: "rgba(120,140,80,0.10)",
  mar: "#d2d4c4",
  luzFogo: "rgba(240,150,50,0.42)",
  luzMagia: "rgba(120,120,240,0.32)",
  luzDia: "rgba(255,235,160,0.35)",
  luzComposicao: "multiply",
  veu: "rgba(25,20,16,0.62)",
  espParede: 0.16,
  espContorno: 0.12,
  espObjeto: 0.055,
  espDetalhe: 0.03,
  espGrade: 0.022,
  fonte: "Georgia, 'Times New Roman', serif",
};

export const ESTILO_NOTURNO: EstiloTraco = {
  nome: "noturno",
  papel: "#14181f",
  papelMancha: "rgba(90,120,160,0.06)",
  chao: "#232a35",
  tinta: "#e9e2cf",
  tintaFraca: "rgba(215,208,190,0.45)",
  preenchimento: "#2f3744",
  preenchimentoEscuro: "#404a59",
  sombra: "rgba(0,0,0,0.45)",
  copa: "#2b3b36",
  copaClara: "#36493f",
  agua: "rgba(80,140,190,0.30)",
  aguaFunda: "rgba(60,110,170,0.45)",
  abismo: "#050608",
  terra: "rgba(140,110,80,0.22)",
  grama: "rgba(90,140,100,0.08)",
  mar: "#0e1a26",
  luzFogo: "rgba(255,160,60,0.40)",
  luzMagia: "rgba(130,140,255,0.38)",
  luzDia: "rgba(255,240,190,0.25)",
  luzComposicao: "screen",
  veu: "rgba(0,0,0,0.66)",
  espParede: 0.16,
  espContorno: 0.12,
  espObjeto: 0.055,
  espDetalhe: 0.03,
  espGrade: 0.022,
  fonte: "Georgia, 'Times New Roman', serif",
};
