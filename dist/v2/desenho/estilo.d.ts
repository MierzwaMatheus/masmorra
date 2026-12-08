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
export declare const ESTILO_CADERNO: EstiloTraco;
export declare const ESTILO_NOTURNO: EstiloTraco;
