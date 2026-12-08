import { desenharMapa, tamanhoEmPixelsV2, ESTILO_CADERNO, ESTILO_NOTURNO } from "../dist/v2/desenho/index.js";
import { FIXTURAS } from "./v2-fixturas.js";

const TAMANHO_CASA = 28;
const ESTILOS = { caderno: ESTILO_CADERNO, noturno: ESTILO_NOTURNO };
const $ = (id) => document.getElementById(id);

// a página aceita ?estilo=noturno&fixtura=casa&secretas=1&veu=1 para abrir direto numa combinação
const busca = new URLSearchParams(location.search);
for (const nome of Object.keys(FIXTURAS)) $("fixtura").append(new Option(nome, nome));
if (busca.get("estilo")) $("estilo").value = busca.get("estilo");
if (busca.get("fixtura")) $("fixtura").value = busca.get("fixtura");
if (busca.get("secretas")) $("secretas").checked = true;
if (busca.get("veu")) $("veu").checked = true;

const mapas = Object.fromEntries(Object.entries(FIXTURAS).map(([nome, f]) => [nome, f()]));

function desenhar() {
  const alvo = $("mapas");
  alvo.replaceChildren();
  $("erro").textContent = "";
  const estilos = $("estilo").value === "ambos" ? ["caderno", "noturno"] : [$("estilo").value];
  const nomes = $("fixtura").value === "todas" ? Object.keys(mapas) : [$("fixtura").value];
  for (const nome of nomes) {
    for (const est of estilos) {
      const mapa = mapas[nome];
      const fig = document.createElement("figure");
      const cap = document.createElement("figcaption");
      const canvas = document.createElement("canvas");
      const { largura, altura } = tamanhoEmPixelsV2(mapa, TAMANHO_CASA);
      canvas.width = largura;
      canvas.height = altura;
      canvas.id = `${nome}-${est}`;
      const veu = $("veu").checked && mapa.areas[1] ? new Set([mapa.areas[1].id]) : new Set();
      const t0 = performance.now();
      try {
        desenharMapa(canvas.getContext("2d"), mapa, {
          tamanhoCasa: TAMANHO_CASA,
          estilo: ESTILOS[est],
          grade: $("grade").checked,
          mostrarSecretas: $("secretas").checked,
          escurecerAreas: veu,
        });
      } catch (e) {
        $("erro").textContent += `${nome}/${est}: ${e.stack ?? e}\n`;
      }
      cap.textContent = `${nome} · ${est} · ${mapa.largura}×${mapa.altura} · ${mapa.objetos.length} objetos · ${(performance.now() - t0).toFixed(0)} ms`;
      fig.append(cap, canvas);
      alvo.append(fig);
    }
  }
}

for (const id of ["estilo", "fixtura", "grade", "secretas", "veu"]) $(id).addEventListener("change", desenhar);
desenhar();
