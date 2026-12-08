import { CASAS } from "./tipos.js";
import { anelDe, bloqueia, casaEm, casasDe, chave, clonar, dentro, paraMapa, deMapa, proximoId, vizinhos4 } from "./util.js";
import { validarGrade } from "./validar.js";
/**
 * Ajustes puros: nunca mutam a entrada; o resultado é revalidado com `validarGrade` e, se alguma
 * invariante quebrar, volta a grade original com `erro` em pt-BR.
 */
const falha = (g, erro) => ({ grade: g, erro });
function concluir(original, nova) {
    const erros = validarGrade(nova);
    if (erros.length)
        return falha(original, `O ajuste quebraria a masmorra: ${erros.join("; ")}`);
    return { grade: nova };
}
const posValida = (p) => !!p && Number.isInteger(p.x) && Number.isInteger(p.y);
/**
 * Aumenta o interior da sala `casas` casas na direção. A parede daquele lado anda junto; as casas
 * novas (interior e parede) precisam ser rocha `#`. Não dá para empurrar uma parede que tem porta
 * ou passagem: a abertura ficaria dentro da sala.
 */
export function aumentarSala(g, salaId, direcao, casas) {
    const sala = g.salas.find(s => s.id === salaId);
    if (!sala)
        return falha(g, `Sala ${salaId} não existe.`);
    if (!Number.isInteger(casas) || casas < 1)
        return falha(g, "A quantidade de casas precisa ser um inteiro a partir de 1.");
    const r = sala.retangulo;
    const n = { ...r };
    if (direcao === "norte") {
        n.y -= casas;
        n.h += casas;
    }
    else if (direcao === "sul")
        n.h += casas;
    else if (direcao === "oeste") {
        n.x -= casas;
        n.w += casas;
    }
    else if (direcao === "leste")
        n.w += casas;
    else
        return falha(g, `Direção inválida: ${String(direcao)}.`);
    const anelNovo = anelDe(n);
    if (anelNovo.some(p => !dentro(g, p)))
        return falha(g, `A sala ${salaId} sairia da grade ao crescer ${casas} casa(s) para ${direcao}.`);
    const antigas = new Set([...casasDe(r), ...anelDe(r)].map(chave));
    const interiorNovo = casasDe(n);
    const mapa = paraMapa(g.casas);
    for (const p of [...interiorNovo, ...anelNovo]) {
        if (antigas.has(chave(p)))
            continue;
        if (casaEm(g, p) !== "#")
            return falha(g, `A sala ${salaId} esbarraria em outra coisa (${casaEm(g, p)}) em ${chave(p)} ao crescer para ${direcao}.`);
    }
    const interiorAntigo = new Set(casasDe(r).map(chave));
    for (const p of interiorNovo) {
        if (interiorAntigo.has(chave(p)))
            continue;
        // casa da parede antiga que vira interior: só se for parede mesmo (não porta nem passagem)
        if (antigas.has(chave(p)) && casaEm(g, p) !== "W")
            return falha(g, `Há uma porta ou passagem na parede ${direcao} da sala ${salaId}; ela ficaria dentro da sala.`);
        mapa[p.y][p.x] = ".";
    }
    for (const p of anelNovo)
        if (!antigas.has(chave(p)))
            mapa[p.y][p.x] = "W";
    const nova = clonar(g);
    nova.casas = deMapa(mapa);
    const s = nova.salas.find(x => x.id === salaId);
    s.retangulo = n;
    s.casas = interiorNovo;
    return concluir(g, nova);
}
/**
 * Abre uma porta numa casa de parede `W`. A porta liga a sala cujo interior ela toca às outras
 * áreas vizinhas (outra sala ou corredor de outra sala); se só encostar em rocha ou na borda, é uma
 * porta para fora (`salas[1] = null`).
 */
export function colocarPorta(g, pos, secreta) {
    if (!posValida(pos) || !dentro(g, pos))
        return falha(g, "Posição da porta fora da grade.");
    if (g.portas.some(p => p.pos.x === pos.x && p.pos.y === pos.y))
        return falha(g, `Já há uma porta em ${chave(pos)}.`);
    if (casaEm(g, pos) !== "W")
        return falha(g, `Porta só pode ser aberta numa parede (W); em ${chave(pos)} há "${casaEm(g, pos)}".`);
    const viz = new Set(vizinhos4(pos).map(chave));
    const salasViz = g.salas.filter(s => s.casas.some(p => viz.has(chave(p)))).map(s => s.id);
    const principal = salasViz[0];
    if (!principal)
        return falha(g, `A porta em ${chave(pos)} não encosta no interior de nenhuma sala.`);
    const outras = [
        ...salasViz.slice(1),
        ...g.corredores.filter(c => c.sala !== principal && c.casas.some(p => viz.has(chave(p)))).map(c => c.sala),
    ];
    const foraOuRocha = vizinhos4(pos).some(v => !dentro(g, v) || casaEm(g, v) === "#");
    const outra = outras[0] ?? (foraOuRocha ? null : g.corredores.some(c => c.sala === principal && c.casas.some(p => viz.has(chave(p)))) ? principal : undefined);
    if (outra === undefined)
        return falha(g, `A porta em ${chave(pos)} não leva a lugar nenhum.`);
    const nova = clonar(g);
    const mapa = paraMapa(g.casas);
    mapa[pos.y][pos.x] = ".";
    nova.casas = deMapa(mapa);
    nova.portas.push({ id: proximoId("p", g.portas.map(p => p.id)), pos: { x: pos.x, y: pos.y }, salas: [principal, outra], secreta: !!secreta });
    return concluir(g, nova);
}
/** Primeira casa livre da sala a partir do centro (distância, depois linha, depois coluna). */
function casaLivre(g, salaId) {
    const sala = g.salas.find(s => s.id === salaId);
    const r = sala.retangulo;
    const cx = r.x + (r.w - 1) / 2, cy = r.y + (r.h - 1) / 2;
    const ocupadas = new Set(g.objetos.map(o => chave(o.pos)));
    return [...sala.casas]
        .filter(p => casaEm(g, p) === "." && !ocupadas.has(chave(p)))
        .sort((a, b) => Math.abs(a.x - cx) + Math.abs(a.y - cy) - (Math.abs(b.x - cx) + Math.abs(b.y - cy)) || a.y - b.y || a.x - b.x)[0];
}
/** Põe um objeto na sala (em `pos` ou, sem `pos`, na primeira casa livre a partir do centro). */
export function adicionarObjeto(g, tipo, salaId, pos) {
    const t = (tipo ?? "").trim();
    if (!t || t.length > 40 || /[\r\n]/.test(t))
        return falha(g, "Tipo de objeto inválido (1 a 40 caracteres, sem quebra de linha).");
    const sala = g.salas.find(s => s.id === salaId);
    if (!sala)
        return falha(g, `Sala ${salaId} não existe.`);
    let alvo;
    if (pos !== undefined) {
        if (!posValida(pos))
            return falha(g, "Posição do objeto inválida.");
        if (!sala.casas.some(p => p.x === pos.x && p.y === pos.y))
            return falha(g, `A casa ${chave(pos)} não é da sala ${salaId}.`);
        if (bloqueia(casaEm(g, pos)))
            return falha(g, `A casa ${chave(pos)} bloqueia (${casaEm(g, pos)}); objeto só em chão.`);
        if (g.objetos.some(o => o.pos.x === pos.x && o.pos.y === pos.y))
            return falha(g, `A casa ${chave(pos)} já tem objeto.`);
        alvo = { x: pos.x, y: pos.y };
    }
    else {
        alvo = casaLivre(g, salaId);
        if (!alvo)
            return falha(g, `A sala ${salaId} não tem casa livre para o objeto.`);
    }
    const nova = clonar(g);
    nova.objetos.push({ id: proximoId("o", g.objetos.map(o => o.id)), tipo: t, pos: alvo, sala: salaId });
    return concluir(g, nova);
}
export function removerObjeto(g, id) {
    if (!g.objetos.some(o => o.id === id))
        return falha(g, `Objeto ${id} não existe.`);
    const nova = clonar(g);
    nova.objetos = nova.objetos.filter(o => o.id !== id);
    return concluir(g, nova);
}
/** Troca a letra de uma casa (ex.: pôr cobertura `H` numa sala). Rocha não vira chão solto. */
export function mudarCasa(g, pos, casa) {
    if (!posValida(pos) || !dentro(g, pos))
        return falha(g, "Posição fora da grade.");
    if (!CASAS.includes(casa))
        return falha(g, `Casa inválida: "${String(casa)}". Use uma de ${CASAS.join(" ")}.`);
    if (casaEm(g, pos) === casa)
        return { grade: g };
    const mapa = paraMapa(g.casas);
    mapa[pos.y][pos.x] = casa;
    const nova = clonar(g);
    nova.casas = deMapa(mapa);
    return concluir(g, nova);
}
export function renomearSala(g, salaId, nome) {
    if (!g.salas.some(s => s.id === salaId))
        return falha(g, `Sala ${salaId} não existe.`);
    const n = (nome ?? "").trim();
    if (n.length < 1 || n.length > 80)
        return falha(g, "O nome da sala precisa ter de 1 a 80 caracteres.");
    if (/[\r\n]/.test(n))
        return falha(g, "O nome da sala não pode ter quebra de linha.");
    const nova = clonar(g);
    nova.salas.find(s => s.id === salaId).nome = n;
    return concluir(g, nova);
}
