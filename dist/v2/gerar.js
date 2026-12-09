/** Entrada única da v2: despacha para o gerador do cenário. */
import { gerarCasa } from "./cenarios/casa.js";
import { gerarCemiterio } from "./cenarios/cemiterio.js";
import { gerarCaverna } from "./cenarios/caverna.js";
import { gerarCidade } from "./cenarios/cidade.js";
import { gerarFloresta } from "./cenarios/floresta.js";
import { gerarMasmorra } from "./cenarios/masmorra.js";
import { gerarNavio } from "./cenarios/navio.js";
import { gerarVila } from "./cenarios/vila.js";
import { gerarAcampamento, gerarEstrada, gerarRuinas, gerarTaverna, gerarTemplo, gerarTorre, } from "./cenarios/classicos.js";
import { gerarCosta, gerarDeserto, gerarDesfiladeiro, gerarOasis, gerarPantano } from "./cenarios/biomas.js";
import { gerarArena, gerarEsgoto, gerarForte, gerarMina } from "./cenarios/subterraneo.js";
import { limitesQuantidade, rotuloNivel } from "./tipos.js";
import { ajustarMapa } from "./ajustes.js";
const GERADORES = {
    masmorra: gerarMasmorra,
    caverna: gerarCaverna,
    floresta: gerarFloresta,
    casa: gerarCasa,
    vila: gerarVila,
    cidade: gerarCidade,
    navio: gerarNavio,
    cemiterio: gerarCemiterio,
    estrada: gerarEstrada,
    acampamento: gerarAcampamento,
    ruinas: gerarRuinas,
    templo: gerarTemplo,
    taverna: gerarTaverna,
    torre: gerarTorre,
    pantano: gerarPantano,
    costa: gerarCosta,
    deserto: gerarDeserto,
    oasis: gerarOasis,
    desfiladeiro: gerarDesfiladeiro,
    mina: gerarMina,
    esgoto: gerarEsgoto,
    forte: gerarForte,
    arena: gerarArena,
};
function casaLivreParaEscada(m, evitar) {
    const salas = m.areas.filter(a => a.tipo === "sala" && a.casas.length >= 4);
    const pool = salas.length > 0 ? salas : m.areas;
    for (const area of pool) {
        for (const casa of area.casas) {
            if (evitar && Math.abs(casa.x - evitar.x) + Math.abs(casa.y - evitar.y) < 4)
                continue;
            const ter = m.terreno[casa.y]?.[casa.x];
            if (ter !== ".")
                continue;
            const temObj = m.objetos.some(o => Math.floor(o.pos.x) === casa.x && Math.floor(o.pos.y) === casa.y);
            if (!temObj)
                return { pos: casa, areaId: area.id };
        }
    }
    return null;
}
function gerarMasmorraMultiAndar(opcoes) {
    const nAndares = Math.max(1, Math.min(6, Math.round(opcoes.andares ?? 1)));
    if (nAndares <= 1)
        return gerarMasmorra(opcoes);
    const andares = [];
    let escadaEntrada;
    for (let i = 0; i < nAndares; i++) {
        const nivel = -(i + 1);
        let m = gerarMasmorra({
            ...opcoes,
            semente: i === 0 ? opcoes.semente : `${opcoes.semente}:nivel${nivel}`,
        });
        // Se vem de um nível superior, tenta alinhar a escada na mesma coordenada (se for chão de uma área)
        if (escadaEntrada) {
            const areaAlinhada = m.areas.find(a => a.casas.some(c => c.x === escadaEntrada.x && c.y === escadaEntrada.y));
            if (areaAlinhada) {
                const res = ajustarMapa(m, {
                    acao: "adicionar_objeto",
                    tipo: "escada",
                    area: areaAlinhada.id,
                    pos: { x: escadaEntrada.x + 0.5, y: escadaEntrada.y + 0.5 },
                });
                if (!res.erro)
                    m = res.mapa;
            }
            else {
                // Procura a casa livre mais próxima da coordenada da escada superior
                let melhor = null;
                for (const a of m.areas) {
                    for (const casa of a.casas) {
                        if (m.terreno[casa.y]?.[casa.x] !== ".")
                            continue;
                        const d = Math.hypot(casa.x - escadaEntrada.x, casa.y - escadaEntrada.y);
                        if (!melhor || d < melhor.dist)
                            melhor = { pos: casa, areaId: a.id, dist: d };
                    }
                }
                if (melhor) {
                    const res = ajustarMapa(m, {
                        acao: "adicionar_objeto",
                        tipo: "escada",
                        area: melhor.areaId,
                        pos: { x: melhor.pos.x + 0.5, y: melhor.pos.y + 0.5 },
                    });
                    if (!res.erro)
                        m = res.mapa;
                }
            }
        }
        // Se há nível abaixo, coloca escada de descida e guarda coordenada para o próximo nível
        if (i < nAndares - 1) {
            const descida = casaLivreParaEscada(m, escadaEntrada);
            if (descida) {
                const res = ajustarMapa(m, {
                    acao: "adicionar_objeto",
                    tipo: "escada",
                    area: descida.areaId,
                    pos: { x: descida.pos.x + 0.5, y: descida.pos.y + 0.5 },
                });
                if (!res.erro)
                    m = res.mapa;
                escadaEntrada = descida.pos;
            }
        }
        andares.push({
            nivel,
            rotulo: rotuloNivel(nivel),
            nome: `Nível ${nivel} — Subterrâneo`,
            mapa: m,
        });
    }
    const primeiro = andares[0].mapa;
    return { ...primeiro, andares };
}
/** Gera o mapa do cenário pedido. Determinístico: mesmas opções, mesmo mapa. */
export function gerarMapa(opcoes) {
    const lim = limitesQuantidade(opcoes.cenario, opcoes.tamanho ?? "medio");
    const ajustadas = opcoes.quantidade !== undefined && lim
        ? { ...opcoes, quantidade: Math.max(lim.min, Math.min(lim.max, Math.round(opcoes.quantidade))) }
        : opcoes;
    if (ajustadas.cenario === "masmorra" && (ajustadas.andares ?? 1) > 1) {
        return gerarMasmorraMultiAndar(ajustadas);
    }
    const gerar = GERADORES[ajustadas.cenario];
    if (!gerar)
        throw new Error(`cenário desconhecido: ${String(ajustadas.cenario)}`);
    return gerar(ajustadas);
}
