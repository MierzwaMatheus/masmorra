// Exemplo estático: rode `npm run build` antes e sirva a raiz do repo
// (ex.: `npx serve .` ou `python3 -m http.server`), abrindo /exemplo/index.html.
import { desenhar, tamanhoEmPixels, tilesetCores } from "../dist/desenho/index.js";

// Grade montada à mão: 2 salas (a e b), 1 corredor, 2 portas (1 secreta).
const casas = [
  "################",
  "#WWWWWW#WWWWWW##",
  "#W....W#W..H.W##",
  "#W.DD......Q.W##",
  "#W....WWW..T.W##",
  "#W....W#W....W##",
  "#WWWDWW#WWWWWW##",
  "#######C########",
];
const larg = 16;
const norm = casas.map((l) => l.padEnd(larg, "#").slice(0, larg));

const pos = (x, y) => ({ x, y });
const grade = {
  versao: 1,
  semente: "exemplo",
  largura: larg,
  altura: norm.length,
  casas: norm,
  salas: [
    { id: "a", nome: "Cripta", retangulo: { x: 2, y: 2, w: 4, h: 4 },
      casas: [2, 3, 4, 5].flatMap((y) => [2, 3, 4, 5].map((x) => pos(x, y))) },
    { id: "b", nome: "Ossuário", retangulo: { x: 9, y: 2, w: 4, h: 4 },
      casas: [2, 3, 4, 5].flatMap((y) => [9, 10, 11, 12].map((x) => pos(x, y))) },
  ],
  corredores: [{ id: "c1", sala: "a", casas: [pos(6, 3), pos(7, 3), pos(8, 3)] }],
  portas: [
    { id: "p1", pos: pos(6, 3), salas: ["a", "b"], secreta: false },
    { id: "p2", pos: pos(4, 6), salas: ["a", null], secreta: true },
  ],
  objetos: [
    { id: "o1", tipo: "bau", pos: pos(2, 2), sala: "a" },
    { id: "o2", tipo: "altar", pos: pos(5, 5), sala: "a" },
    { id: "o3", tipo: "armadilha", pos: pos(10, 4), sala: "b" },
    { id: "o4", tipo: "tocha", pos: pos(12, 2), sala: "b" },
  ],
};

const tamanhoCasa = 40;
const canvas = document.getElementById("mapa");
const { largura, altura } = tamanhoEmPixels(grade, tamanhoCasa);
canvas.width = largura;
canvas.height = altura;
const ctx = canvas.getContext("2d");
const opcoes = { tamanhoCasa, grade: true, escurecerSalas: new Set(["b"]) };

const caixa = document.getElementById("escurecer");
const redesenhar = () => {
  opcoes.escurecerSalas = caixa.checked ? new Set(["b"]) : new Set();
  desenhar(ctx, grade, tilesetCores, opcoes);
};
caixa.addEventListener("change", redesenhar);
redesenhar();
