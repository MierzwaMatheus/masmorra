// Kenney Scribble Dungeons (CC0). Atlas montado por montar-atlas.py a partir de PNG/Default (64px).
// Letras: "." tiles (variações) · "#" cor de papel · W parede montada por máscara (corpo cinza + barras
// do wall.png nos lados sem parede) · C cor · D plantas · H caixote pequeno · Q barris empilhados · T árvore.
// Portas: aberta = tábuas (wood, serve em parede horizontal ou vertical); secreta = piso rachado.
// Objetos: peças transparentes (desenhadas por cima do chão).
async function img(url) {
  const i = new Image();
  i.src = url;
  await i.decode();
  return i;
}
export async function carregar() {
  const imagem = await img(new URL("./kenney-scribble/atlas.png", import.meta.url));
  const a = await (await fetch(new URL("./kenney-scribble/atlas.json", import.meta.url))).json();
  const porMascara = {};
  for (let m = 0; m < 16; m++) porMascara[m] = a["parede" + m];
  return {
    nome: "kenney-scribble",
    tamanhoTile: 64,
    imagem,
    casas: {
      ".": [a.tiles, a.tiles, a.tiles, a.tile, a.tiles_cracked],
      "#": "#cfcabb",
      W: { porMascara },
      C: "#3b3f55",
      D: a.floor_plants,
      H: a.floor_crate_small,
      Q: a.floor_barrels_stacked,
      T: a.floor_tree,
    },
    portas: { aberta: a.wood, secreta: a.tiles_cracked },
    objetos: {
      sarcofago: a.coffin, ossos: a.planks, urna: a.barrel, candelabro: a.campfire, braseiro: a.campfire,
      tocha: a.campfire, caixote: a.crate, barril: a.barrels_stacked, bau: a.chest, armadilha: a.trap,
      altar: a.table, mesa: a.table, estatua: a.dragon, escada: a.stairs_down, banco: a.chair,
      grade: a.trapdoor_square, lodo: a.puddle, pocas: a.puddle, armeiro: a.cart, cogumelo: a.plants,
      arbusto: a.plants, estalagmite: a.crate_small, tronco: a.planks, pedra: a.barrel,
    },
    objetoPadrao: a.trapdoor_round,
  };
}
