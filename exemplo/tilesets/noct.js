// Antares V2 (arte do Noct), em 4 cenários: ruinas, casa, caverna, floresta.
// Os PNGs vêm do link simbólico ./noct-assets (fora do git). Em tempo de execução os arquivos são
// montados num atlas único em canvas (o Tileset aceita uma só imagem).
//
// Decisões e limitações:
// - As peças de parede/terreno/cobertura do Noct são transparentes e de contorno irregular; como o
//   `desenhar` pinta uma camada só por casa, o piso (ou a cor de "fora", sob as paredes) é "assado"
//   por baixo de cada peça no atlas.
// - D (terreno difícil): o atlas de 47 quadros precisa dos 8 vizinhos; o `desenhar` só dá 4. Usamos
//   os 16 primeiros quadros (máscara 0..15, cantos "recortados"): bom em manchas pequenas, mas um
//   bloco 2x2 ficaria com entalhes nos cantos internos.
// - Portas: sem orientação no contrato. Usamos a variante "-v" (parede vertical), que é a da
//   maioria das portas da masmorra de exemplo; nas paredes horizontais ela fica de lado.
// - Objetos sem arte própria no pacote usam o sprite mais próximo (anotado em cada cenário).
const RAIZ = new URL("./noct-assets/", import.meta.url);

async function img(caminho) {
  const i = new Image();
  i.src = new URL(caminho, RAIZ).href;
  await i.decode();
  return i;
}
async function json(caminho) {
  return (await fetch(new URL(caminho, RAIZ))).json();
}

const PAREDE_RUINAS = {
  0: "isolada", 1: "ponta-norte", 2: "ponta", 3: "canto-nordeste", 4: "ponta-sul", 5: "reta-vertical",
  6: "canto", 7: "t-leste", 8: "ponta-oeste", 9: "canto-noroeste", 10: "reta", 11: "t-norte",
  12: "canto-sudoeste", 13: "t-oeste", 14: "t", 15: "cruz",
};

const CENARIOS = {
  ruinas: {
    nome: "noct-ruinas",
    fora: "#0a0c10",
    pisos: ["piso/laje.png", "piso/laje.png", "piso/laje-gasta.png", "piso/laje-musgo.png"],
    parede: { pecas: PAREDE_RUINAS },
    terreno: "terreno-dificil/destrocos-conectado",
    H: "coberturas/barricada-baixa.png",
    Q: "coberturas/barricada-alta.png",
    T: "coberturas/coluna.png",
    porta: "terreno-tatico/porta-madeira-aberta-v.png",
    secreta: "terreno-tatico/porta-pedra-fechada-v.png",
    objetos: {
      sarcofago: "ambiente/cenario/sarcofago.png", ossos: "ambiente/cenario/ossadas.png",
      urna: "ambiente/cenario/saco.png", candelabro: "ambiente/cenario/velas.png",
      braseiro: "ambiente/cenario/braseiro-aceso.png", tocha: "ambiente/cenario/tocha-acesa.png",
      altar: "ambiente/cenario/altar.png", estatua: "ambiente/cenario/estatua.png",
      banco: "ambiente/cenario/mesa-tombada.png", grade: "ambiente/arquitetura/grade-fechada.png",
      lodo: "ambiente/pisos/cascalho-ralo.png", barril: "terreno-tatico/barril.png",
      caixote: "terreno-tatico/caixote.png", armeiro: "ambiente/cenario/estante.png",
      mesa: "ambiente/cenario/mesa.png", bau: "ambiente/cenario/bau.png",
    },
    padrao: "ambiente/cenario/caixas.png",
  },
  casa: {
    nome: "noct-casa",
    fora: "#1a120b",
    pisos: ["ambiente/pisos/madeira.png", "ambiente/pisos/madeira.png", "ambiente/pisos/madeira-gasta.png"],
    parede: { atlas: "biomas/casa/paredes" },
    terreno: "biomas/casa/moveis-quebrados-conectado",
    H: "biomas/casa/mesa.png",
    Q: "biomas/casa/armario.png",
    T: "biomas/casa/estante.png",
    porta: "terreno-tatico/porta-madeira-aberta-v.png",
    secreta: "biomas/casa/estante.png",
    objetos: {
      barril: "terreno-tatico/barril.png", caixote: "terreno-tatico/caixote.png",
      armeiro: "biomas/casa/armario.png", mesa: "biomas/casa/mesa.png",
      sarcofago: "ambiente/cenario/caixa.png", ossos: "ambiente/cenario/livros.png",
      urna: "ambiente/cenario/saco.png", candelabro: "ambiente/cenario/vela.png",
      braseiro: "ambiente/cenario/fogueira.png", altar: "biomas/casa/tapete.png",
      estatua: "ambiente/cenario/estandarte.png", banco: "ambiente/cenario/mesa-tombada.png",
      bau: "ambiente/cenario/bau.png", tocha: "ambiente/cenario/vela.png",
    },
    padrao: "ambiente/cenario/caixas.png",
  },
  caverna: {
    nome: "noct-caverna",
    fora: "biomas/caverna/rocha.png",
    pisos: ["ambiente/pisos/terra.png", "ambiente/pisos/terra-pisada.png", "ambiente/pisos/cascalho-ralo.png"],
    parede: { atlas: "biomas/caverna/paredoes" },
    terreno: "biomas/caverna/pedras-soltas-conectado",
    H: "biomas/caverna/pedra-baixa.png",
    Q: "biomas/caverna/estalagmite.png",
    T: "biomas/caverna/macico-rochoso.png",
    porta: "terreno-tatico/porta-pedra-aberta-v.png",
    secreta: "biomas/caverna/rocha-umida.png",
    objetos: {
      cogumelo: "biomas/floresta/toco.png", estalagmite: "biomas/caverna/estalagmite.png",
      ossos: "ambiente/cenario/ossadas.png", pocas: "ambiente/pisos/cascalho-ralo.png",
      barril: "terreno-tatico/barril.png", caixote: "terreno-tatico/caixote.png",
      sarcofago: "ambiente/cenario/ossadas.png", urna: "ambiente/cenario/saco.png",
      candelabro: "ambiente/cenario/tocha-acesa.png", braseiro: "ambiente/cenario/fogueira.png",
    },
    padrao: "biomas/caverna/pedra-baixa.png",
  },
  floresta: {
    nome: "noct-floresta",
    fora: "biomas/floresta/folhagem.png",
    pisos: ["ambiente/pisos/terra.png", "ambiente/pisos/terra.png", "ambiente/pisos/terra-pisada.png"],
    parede: { atlas: "biomas/floresta/sebe" },
    terreno: "biomas/floresta/raizes-e-espinhos-conectado",
    H: "biomas/floresta/toco.png",
    Q: "biomas/floresta/tronco.png",
    T: "biomas/floresta/arvore.png",
    porta: "terreno-tatico/porta-madeira-aberta-v.png",
    secreta: "biomas/floresta/folhagem.png",
    objetos: {
      tronco: "biomas/floresta/tronco.png", pedra: "biomas/caverna/pedra-baixa.png",
      arbusto: "biomas/floresta/raizes-e-espinhos.png", barril: "terreno-tatico/barril.png",
      caixote: "terreno-tatico/caixote.png", ossos: "ambiente/cenario/ossadas.png",
      sarcofago: "ambiente/cenario/sarcofago.png", urna: "ambiente/cenario/saco.png",
      candelabro: "ambiente/cenario/fogueira.png",
    },
    padrao: "biomas/floresta/toco.png",
  },
};

/** @param {"ruinas"|"casa"|"caverna"|"floresta"} cenario */
export async function carregar(cenario) {
  const cfg = CENARIOS[cenario];
  if (!cfg) throw new Error(`cenário desconhecido: ${cenario}`);
  const cache = new Map();
  const pegar = (c) => {
    if (!cache.has(c)) cache.set(c, img(c));
    return cache.get(c);
  };

  const canvas = document.createElement("canvas");
  const COLS = 16;
  canvas.width = COLS * 32;
  canvas.height = 64 * 32;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  let n = 0;
  /** Camada: [imagem, sx, sy] ou cor CSS. Devolve o Recorte no atlas. */
  const compor = (...camadas) => {
    const x = (n % COLS) * 32, y = Math.floor(n / COLS) * 32;
    n++;
    for (const c of camadas) {
      if (typeof c === "string") { ctx.fillStyle = c; ctx.fillRect(x, y, 32, 32); }
      else ctx.drawImage(c[0], c[1] ?? 0, c[2] ?? 0, 32, 32, x, y, 32, 32);
    }
    return { x, y, w: 32, h: 32 };
  };
  const doAtlas = (r) => [canvas, r.x, r.y]; // camada tirada do próprio atlas

  // "#" (fora): cor ou textura
  let fora;
  if (cfg.fora.startsWith("#")) fora = compor(cfg.fora);
  else fora = compor([await pegar(cfg.fora)], "rgba(0,0,0,0.55)"); // textura escurecida

  // pisos
  const pisos = [];
  for (const p of cfg.pisos) pisos.push(compor([await pegar(p)]));
  const base = pisos[0];

  // paredes por máscara (base = "fora" por baixo)
  const porMascara = {};
  if (cfg.parede.pecas) {
    for (let m = 0; m < 16; m++) porMascara[m] = compor(doAtlas(fora), [await pegar(`estruturas/parede-${cfg.parede.pecas[m]}.png`)]);
  } else {
    const png = await pegar(cfg.parede.atlas + ".png");
    const j = await json(cfg.parede.atlas + ".json");
    for (let m = 0; m < 16; m++) {
      const f = j.frames["frame_" + j.meta.autotile.frameByMask[m]];
      porMascara[m] = compor(doAtlas(fora), [png, f.x, f.y]);
    }
  }

  // terreno difícil: quadros 0..15 do atlas de 47 (4 vizinhos), sobre o piso
  const dpng = await pegar(cfg.terreno + ".png");
  const dj = await json(cfg.terreno + ".json");
  const dMascara = {};
  for (let m = 0; m < 16; m++) {
    const f = dj.frames["frame_" + dj.meta.autotile.frameByMask[m]];
    dMascara[m] = compor(doAtlas(base), [dpng, f.x, f.y]);
  }

  const cobertura = async (c) => compor(doAtlas(base), [await pegar(c)]);
  const H = await cobertura(cfg.H), Q = await cobertura(cfg.Q), T = await cobertura(cfg.T);

  // abismo: fundo escuro (bordas exigiriam 8 vizinhos)
  const C = compor([await pegar("ambiente/abismo/fundo.png")]);

  // portas e objetos: transparentes, o `desenhar` já pinta sobre o piso da casa
  const solto = async (c) => compor([await pegar(c)]);
  const aberta = await solto(cfg.porta);
  const secreta = await solto(cfg.secreta);
  const objetos = {};
  for (const [tipo, c] of Object.entries(cfg.objetos)) objetos[tipo] = await solto(c);
  const padrao = await solto(cfg.padrao);

  return {
    nome: cfg.nome,
    tamanhoTile: 32,
    imagem: canvas,
    casas: { ".": pisos, "#": fora, W: { porMascara }, C, D: { porMascara: dMascara }, H, Q, T },
    portas: { aberta, secreta },
    objetos,
    objetoPadrao: padrao,
  };
}
