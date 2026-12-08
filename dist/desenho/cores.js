/** Tileset sem imagem: só cores chapadas, com bom contraste. */
export const tilesetCores = {
    nome: "cores",
    tamanhoTile: 16,
    casas: {
        ".": "#cfc8b8", // chão: pedra clara
        "#": "#0d0d10", // rocha, quase preta
        W: "#6b6f78", // parede cinza (o contorno é desenhado por cima)
        C: "#0a1022", // abismo preto azulado
        D: "#7a5230", // terreno difícil: marrom
        H: "#a9b98a", // meia cobertura: verde claro
        Q: "#6f9a6a", // três quartos: verde médio
        T: "#3d6b4a", // cobertura total: verde escuro
    },
    portas: { aberta: "#d98a1e", secreta: "#5b2a86" },
    objetos: {
        bau: "#c9a227",
        armadilha: "#b3261e",
        altar: "#4a6fa5",
        tocha: "#e8742a",
        estatua: "#8d8d99",
        mesa: "#8a5a2b",
        barril: "#7b4a1e",
        escada: "#2f8f83",
    },
    objetoPadrao: "#7d4fa8",
};
