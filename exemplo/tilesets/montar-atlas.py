"""Monta os atlas de exemplo a partir dos pacotes CC0 (só usa Pillow).

Uso: python3 -I montar-atlas.py <pasta kenney-scribble extraído> <pasta sbs-top-down extraído>
Gera, ao lado deste script:
  kenney-scribble/atlas.png + atlas.json  (peças 64 px; paredes montadas a partir de wall.png)
  sbs-pedra/atlas.png + atlas.json        (folhas de chão/parede de pedra + peças lisas de apoio)
"""
import json, os, sys
from PIL import Image, ImageStat

aqui = os.path.dirname(os.path.abspath(__file__))
kdir, sdir = sys.argv[1], sys.argv[2]

# ---------- Kenney ----------
pasta = os.path.join(kdir, "PNG", "Default (64px)")
usadas = ["tiles", "tile", "tiles_cracked", "floor_plants", "floor_crate_small", "floor_barrels_stacked",
          "floor_tree", "wood", "coffin", "planks", "barrel", "campfire", "crate", "barrels_stacked", "chest",
          "trap", "table", "dragon", "stairs_down", "chair", "trapdoor_square", "puddle", "cart", "plants",
          "crate_small", "trapdoor_round"]
nomes, imgs = [], []
for n in usadas:
    nomes.append(n)
    imgs.append(Image.open(os.path.join(pasta, n + ".png")).convert("RGBA"))
barra = Image.open(os.path.join(pasta, "wall.png")).convert("RGBA")
rot = {1: barra, 2: barra.rotate(-90), 4: barra.rotate(180), 8: barra.rotate(90)}  # N L S O
for mk in range(16):
    t = Image.new("RGBA", (64, 64), (96, 100, 112, 255))
    for bit, b in rot.items():
        if not (mk & bit):  # sem vizinho de parede desse lado: barra com contorno
            t.alpha_composite(b)
    nomes.append(f"parede{mk}")
    imgs.append(t)
cols = 8
atlas = Image.new("RGBA", (cols * 64, ((len(imgs) + cols - 1) // cols) * 64), (0, 0, 0, 0))
mapa = {}
for i, (n, im) in enumerate(zip(nomes, imgs)):
    x, y = (i % cols) * 64, (i // cols) * 64
    atlas.alpha_composite(im, (x, y))
    mapa[n] = {"x": x, "y": y, "w": 64, "h": 64}
atlas.save(os.path.join(aqui, "kenney-scribble", "atlas.png"))
json.dump(mapa, open(os.path.join(aqui, "kenney-scribble", "atlas.json"), "w"), indent=1)


# ---------- SBS ----------
def tiles(im):
    g = im.convert("L")
    return [g.crop((c * 64, r * 64, c * 64 + 64, r * 64 + 64)) for r in range(g.height // 64) for c in range(g.width // 64)]


def med(t, box):
    return ImageStat.Stat(t.crop(box)).mean[0]


def feat(t, b=8):
    ref = med(t, (20, 20, 44, 44))
    lados = [med(t, (12, 0, 52, b)), med(t, (64 - b, 12, 64, 52)), med(t, (12, 64 - b, 52, 64)), med(t, (0, 12, b, 52))]  # N L S O
    cant = [med(t, (0, 0, 14, 14)), med(t, (50, 0, 64, 14)), med(t, (50, 50, 64, 64)), med(t, (0, 50, 14, 64))]  # NO NE SE SO
    return ref, [ref - v for v in lados], [ref - v for v in cant]


def mascaras(im):
    fs = [feat(t) for t in tiles(im)]
    refs = sorted(f[0] for f in fs)
    mediana = refs[len(refs) // 2]
    out = {}
    for mk in range(16):
        melhor = None
        for i, (ref, l, c) in enumerate(fs):
            if abs(ref - mediana) > 0.15 * mediana:
                continue
            escuro = [v > 50 for v in l]
            if escuro != [not (mk & b) for b in (1, 2, 4, 8)]:
                continue
            pen = 0  # canto escuro sem lado escuro que o explique = recorte diagonal indesejado
            for k, (a, b) in enumerate([(0, 3), (0, 1), (2, 1), (2, 3)]):
                if not escuro[a] and not escuro[b]:
                    pen += max(0, c[k])
            if melhor is None or pen < melhor[0]:
                melhor = (pen, i)
        out[mk] = melhor[1] if melhor else None
    return out


fl = Image.open(os.path.join(sdir, "Tiles", "Floors", "Floor-Stone_01-64x64.png")).convert("RGB")
pa = Image.open(os.path.join(sdir, "Tiles", "Walls", "Wall-Stone_01-64x64.png")).convert("RGB")
extras = {
    "chao_terra": os.path.join(sdir, "Tiles", "Floors", "Floor-Dirt_01-64x64.png"),
    "chao_madeira": os.path.join(sdir, "Tiles", "Floors", "Floor-Wood_01-64x64.png"),
    "parede_tijolo": os.path.join(sdir, "Tiles", "Walls", "Wall-Brick_01-64x64.png"),
    "parede_metal": os.path.join(sdir, "Tiles", "Walls", "Wall-Metal_01-64x64.png"),
}
atl = Image.new("RGBA", (512, 384 * 2 + 64), (0, 0, 0, 0))
atl.paste(fl, (0, 0))
atl.paste(pa, (0, 384))
mp = {"chaoMascara": {}, "paredeMascara": {}, "extras": {}}


def rec(i, y0):
    return {"x": (i % 8) * 64, "y": y0 + (i // 8) * 64, "w": 64, "h": 64}


for mk, i in mascaras(fl).items():
    mp["chaoMascara"][mk] = rec(i, 0)
for mk, i in mascaras(pa).items():
    mp["paredeMascara"][mk] = rec(i, 384)
for k, (nome, caminho) in enumerate(extras.items()):
    im = Image.open(caminho).convert("RGB")
    i = mascaras(im)[15]
    atl.paste(im.crop(((i % 8) * 64, (i // 8) * 64, (i % 8) * 64 + 64, (i // 8) * 64 + 64)), (k * 64, 768))
    mp["extras"][nome] = {"x": k * 64, "y": 768, "w": 64, "h": 64}
atl.save(os.path.join(aqui, "sbs-pedra", "atlas.png"))
json.dump(mp, open(os.path.join(aqui, "sbs-pedra", "atlas.json"), "w"), indent=1)
print({k: (v["x"], v["y"]) for k, v in mp["chaoMascara"].items()})
print({k: (v["x"], v["y"]) for k, v in mp["paredeMascara"].items()})
print(mp["extras"])
