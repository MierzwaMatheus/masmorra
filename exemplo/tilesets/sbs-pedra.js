// Screaming Brain Studios Top Down Dungeon Pack (CC0): chão e parede de pedra, 64 px, com sombras por máscara.
// "." chão de pedra com sombra nos lados sem chão · W parede de pedra com chanfro nos lados sem parede
// "#" cor escura · C cor · D terra · H madeira · Q parede de tijolo · T parede de metal.
// O pacote não tem portas nem objetos: portas e objetos são cores chapadas (mesma paleta do tileset de cores).
async function img(url) {
  const i = new Image();
  i.src = url;
  await i.decode();
  return i;
}
export async function carregar() {
  const imagem = await img(new URL("./sbs-pedra/atlas.png", import.meta.url));
  const a = await (await fetch(new URL("./sbs-pedra/atlas.json", import.meta.url))).json();
  return {
    nome: "sbs-pedra",
    tamanhoTile: 64,
    imagem,
    casas: {
      ".": { porMascara: a.chaoMascara },
      "#": "#0d0d10",
      W: { porMascara: a.paredeMascara },
      C: "#0a1022",
      D: a.extras.chao_terra,
      H: a.extras.chao_madeira,
      Q: a.extras.parede_tijolo,
      T: a.extras.parede_metal,
    },
    portas: { aberta: "#d98a1e", secreta: "#5b2a86" },
    objetos: {
      sarcofago: "#e8e0d0", ossos: "#f2efe6", urna: "#4a6fa5", candelabro: "#e8742a", braseiro: "#e8742a",
      tocha: "#e8742a", caixote: "#8a5a2b", barril: "#7b4a1e", bau: "#c9a227", armadilha: "#b3261e",
      altar: "#4a6fa5", mesa: "#8a5a2b", estatua: "#8d8d99", escada: "#2f8f83", banco: "#6b4a2b",
      grade: "#555a66", lodo: "#4b5a2a", pocas: "#2a4a7a", armeiro: "#7a7f8a", cogumelo: "#b05aa0",
      arbusto: "#3d6b4a", estalagmite: "#9a9488", tronco: "#6b4a2b", pedra: "#8d8d99",
    },
    objetoPadrao: "#7d4fa8",
  };
}
