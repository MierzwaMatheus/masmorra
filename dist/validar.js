import { CASAS, LIMITE_LADO } from "./tipos.js";
import { bloqueia, chave, dentro, ehChao, vizinhos4 } from "./util.js";
const LIMITE_LISTA = 5;
const resumo = (itens) => itens.length > LIMITE_LISTA ? `${itens.slice(0, LIMITE_LISTA).join(", ")} e mais ${itens.length - LIMITE_LISTA}` : itens.join(", ");
/**
 * Lista as violações das invariantes da grade (lista vazia = grade válida).
 *
 * Áreas: cada casa de chão (`.`, `D`, `H`, `Q`, `T`) pertence a exatamente uma área — o interior
 * de uma sala, um trecho de corredor ou uma porta (a casa da porta não entra em sala nem corredor).
 * A "área de uma sala X", para conferir portas, é o interior de X mais os corredores cujo dono é X.
 * Alcance: andando em 4 direções a partir da primeira casa livre de `s1`, toda casa de chão é
 * alcançável; `W`, `C` e `#` bloqueiam, `D/H/Q/T` não (como no Antares).
 */
export function validarGrade(g) {
    const erros = [];
    if (g.versao !== 1)
        erros.push(`versão ${String(g.versao)} desconhecida (esperado 1)`);
    const ladoOk = (n) => Number.isInteger(n) && n >= 1 && n <= LIMITE_LADO;
    if (!ladoOk(g.largura) || !ladoOk(g.altura)) {
        erros.push(`dimensões ${g.largura}×${g.altura} fora de 1..${LIMITE_LADO}`);
        return erros;
    }
    if (!Array.isArray(g.casas) || g.casas.length !== g.altura) {
        erros.push(`a grade tem ${g.casas?.length ?? 0} linhas, esperado ${g.altura}`);
        return erros;
    }
    const letras = new Set(CASAS);
    g.casas.forEach((linha, y) => {
        if (linha.length !== g.largura)
            erros.push(`linha ${y} tem ${linha.length} casas, esperado ${g.largura}`);
        const ruins = [...new Set([...linha].filter(c => !letras.has(c)))];
        if (ruins.length)
            erros.push(`linha ${y} tem letras inválidas: ${ruins.join("")}`);
    });
    if (erros.length)
        return erros;
    const casa = (p) => g.casas[p.y]?.[p.x];
    // ids únicos
    const vistos = new Set();
    const repetidos = new Set();
    for (const id of [...g.salas.map(s => s.id), ...g.corredores.map(c => c.id), ...g.portas.map(p => p.id), ...g.objetos.map(o => o.id)]) {
        if (vistos.has(id))
            repetidos.add(id);
        vistos.add(id);
    }
    if (repetidos.size)
        erros.push(`ids repetidos: ${resumo([...repetidos])}`);
    const salaIds = new Set(g.salas.map(s => s.id));
    if (g.salas.length === 0)
        erros.push("a grade não tem salas");
    // donos de cada casa
    const donos = new Map();
    const marcar = (p, dono) => {
        const k = chave(p);
        const lista = donos.get(k);
        if (lista)
            lista.push(dono);
        else
            donos.set(k, [dono]);
    };
    /** Casas da "área" de cada sala: interior + corredores dela. */
    const areaDe = new Map();
    for (const s of g.salas)
        areaDe.set(s.id, new Set());
    for (const s of g.salas) {
        if (!s.nome || s.nome.length > 80 || /[\r\n]/.test(s.nome))
            erros.push(`sala ${s.id}: nome inválido`);
        const r = s.retangulo;
        if (r.w < 1 || r.h < 1 || r.x < 0 || r.y < 0 || r.x + r.w > g.largura || r.y + r.h > g.altura)
            erros.push(`sala ${s.id}: retângulo fora da grade`);
        for (const p of s.casas) {
            if (!dentro(g, p)) {
                erros.push(`sala ${s.id}: casa ${chave(p)} fora da grade`);
                continue;
            }
            if (p.x < r.x || p.y < r.y || p.x >= r.x + r.w || p.y >= r.y + r.h)
                erros.push(`sala ${s.id}: casa ${chave(p)} fora do retângulo`);
            if (casa(p) === "#")
                erros.push(`sala ${s.id}: casa ${chave(p)} é rocha`);
            marcar(p, s.id);
            areaDe.get(s.id)?.add(chave(p));
        }
    }
    for (const c of g.corredores) {
        if (!salaIds.has(c.sala))
            erros.push(`corredor ${c.id}: sala ${c.sala} não existe`);
        if (c.casas.length === 0)
            erros.push(`corredor ${c.id}: sem casas`);
        for (const p of c.casas) {
            if (!dentro(g, p)) {
                erros.push(`corredor ${c.id}: casa ${chave(p)} fora da grade`);
                continue;
            }
            if (casa(p) === "#")
                erros.push(`corredor ${c.id}: casa ${chave(p)} é rocha`);
            marcar(p, c.id);
            areaDe.get(c.sala)?.add(chave(p));
        }
    }
    for (const porta of g.portas) {
        const [a, b] = porta.salas;
        if (!dentro(g, porta.pos)) {
            erros.push(`porta ${porta.id}: fora da grade`);
            continue;
        }
        if (casa(porta.pos) !== ".")
            erros.push(`porta ${porta.id}: a casa ${chave(porta.pos)} precisa ser chão (.)`);
        marcar(porta.pos, porta.id);
        const viz = vizinhos4(porta.pos);
        const toca = (sala) => viz.some(v => areaDe.get(sala)?.has(chave(v)));
        if (!salaIds.has(a))
            erros.push(`porta ${porta.id}: sala ${a} não existe`);
        else if (!toca(a))
            erros.push(`porta ${porta.id}: não encosta na sala ${a}`);
        if (b === null) {
            if (!viz.some(v => !dentro(g, v) || casa(v) === "#"))
                erros.push(`porta ${porta.id}: porta para fora não encosta em rocha nem na borda`);
        }
        else if (!salaIds.has(b))
            erros.push(`porta ${porta.id}: sala ${b} não existe`);
        else if (!toca(b))
            erros.push(`porta ${porta.id}: não encosta na sala ${b}`);
    }
    const duplas = [];
    const soltas = [];
    for (let y = 0; y < g.altura; y++)
        for (let x = 0; x < g.largura; x++) {
            const k = chave({ x, y });
            const n = donos.get(k)?.length ?? 0;
            if (n > 1)
                duplas.push(`${k} (${donos.get(k)?.join("/")})`);
            else if (n === 0 && ehChao(casa({ x, y })))
                soltas.push(k);
        }
    if (duplas.length)
        erros.push(`casas em mais de uma área: ${resumo(duplas)}`);
    if (soltas.length)
        erros.push(`casas de chão sem área: ${resumo(soltas)}`);
    // objetos
    const salaPorId = new Map(g.salas.map(s => [s.id, s]));
    const ocupadas = new Set();
    for (const o of g.objetos) {
        if (!o.tipo)
            erros.push(`objeto ${o.id}: sem tipo`);
        const s = salaPorId.get(o.sala);
        if (!s) {
            erros.push(`objeto ${o.id}: sala ${o.sala} não existe`);
            continue;
        }
        if (!s.casas.some(p => p.x === o.pos.x && p.y === o.pos.y))
            erros.push(`objeto ${o.id}: fora da sala ${o.sala}`);
        else if (bloqueia(casa(o.pos)))
            erros.push(`objeto ${o.id}: em casa que bloqueia (${casa(o.pos)})`);
        if (ocupadas.has(chave(o.pos)))
            erros.push(`objeto ${o.id}: casa ${chave(o.pos)} já tem objeto`);
        ocupadas.add(chave(o.pos));
    }
    // alcance a partir de s1
    const s1 = g.salas[0];
    if (s1) {
        const inicio = s1.casas.find(p => dentro(g, p) && !bloqueia(casa(p)));
        if (!inicio)
            erros.push(`sala ${s1.id} não tem casa livre para começar`);
        else {
            const visto = new Set([chave(inicio)]);
            const fila = [inicio];
            for (let i = 0; i < fila.length; i++) {
                for (const v of vizinhos4(fila[i])) {
                    const k = chave(v);
                    if (visto.has(k) || bloqueia(casa(v)))
                        continue;
                    visto.add(k);
                    fila.push(v);
                }
            }
            const salasFora = g.salas.filter(s => s.casas.some(p => !bloqueia(casa(p)) && !visto.has(chave(p)))).map(s => s.id);
            if (salasFora.length)
                erros.push(`salas não alcançáveis a partir de ${s1.id}: ${resumo(salasFora)}`);
            const outras = [];
            for (const c of g.corredores)
                if (c.casas.some(p => !bloqueia(casa(p)) && !visto.has(chave(p))))
                    outras.push(c.id);
            for (const p of g.portas)
                if (!visto.has(chave(p.pos)))
                    outras.push(p.id);
            if (outras.length)
                erros.push(`corredores/portas não alcançáveis: ${resumo(outras)}`);
        }
    }
    return erros;
}
