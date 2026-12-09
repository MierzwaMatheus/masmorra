import { caminho, caminhoSuave } from "./traco.js";
const TAU = Math.PI * 2;
// ——— utilitários de traço ————————————————————————————————————————————————
function circ(ctx, x, y, r) {
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, Math.max(0.1, r), 0, TAU);
}
function retArred(ctx, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
}
function linha(ctx, x1, y1, x2, y2) {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
}
function tinta(p, larg = p.e.espObjeto) {
    p.ctx.strokeStyle = p.e.tinta;
    const r = p.ref ?? 1;
    p.ctx.lineWidth = Math.max(0.6 * r, larg * p.t * r);
    p.ctx.lineJoin = "round";
    p.ctx.lineCap = "round";
}
/** Preenche e contorna o caminho atual. */
function encher(p, cor, larg = p.e.espObjeto) {
    p.ctx.fillStyle = cor;
    p.ctx.fill();
    tinta(p, larg);
    p.ctx.stroke();
}
function riscar(p, larg = p.e.espDetalhe) {
    tinta(p, larg);
    p.ctx.stroke();
}
/** Sombra projetada da forma desenhada por `forma` (sem traço). */
function sombra(p, forma, escala = 1) {
    const { ctx } = p;
    ctx.save();
    ctx.translate(p.sx * escala, p.sy * escala);
    ctx.beginPath();
    forma();
    ctx.fillStyle = p.e.sombra;
    ctx.fill();
    ctx.restore();
}
function poligonoIrregular(p, rx, ry, lados, amp) {
    const pts = [];
    const giro = p.rnd() * TAU;
    for (let i = 0; i < lados; i++) {
        const a = giro + (i / lados) * TAU + (p.rnd() - 0.5) * (TAU / lados) * 0.5;
        const k = 1 - amp + p.rnd() * amp;
        pts.push({ x: Math.cos(a) * rx * k, y: Math.sin(a) * ry * k });
    }
    return pts;
}
// ——— vegetação ——————————————————————————————————————————————————————————
/** Contorno de copa: "rendada" (dentes finos) ou "lobada" (bolhas). */
function contornoCopa(p, r, tipoCopa) {
    const pts = [];
    if (tipoCopa === 0) {
        const n = Math.max(18, Math.round(r / p.t * 34));
        for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU;
            const k = i % 2 === 0 ? 1 : 0.84 + p.rnd() * 0.05;
            const rr = r * k * (0.97 + p.rnd() * 0.06);
            pts.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr });
        }
    }
    else {
        const lobos = Math.max(7, Math.round(r / p.t * 11));
        for (let i = 0; i < lobos; i++) {
            const a0 = (i / lobos) * TAU;
            const a1 = ((i + 1) / lobos) * TAU;
            const rb = r * (0.9 + p.rnd() * 0.12);
            for (let j = 0; j < 4; j++) {
                const f = j / 4;
                const a = a0 + (a1 - a0) * f;
                const bojo = Math.sin(f * Math.PI) * 0.12;
                pts.push({ x: Math.cos(a) * rb * (0.9 + bojo), y: Math.sin(a) * rb * (0.9 + bojo) });
            }
        }
    }
    return pts;
}
export function copa(p, r, comSombra = true) {
    const { ctx } = p;
    const tipoCopa = p.v < 0.5 ? 0 : 1;
    const borda = contornoCopa(p, r, tipoCopa);
    if (comSombra)
        sombra(p, () => caminho(ctx, borda, true), r / p.t);
    ctx.beginPath();
    if (tipoCopa === 0)
        caminho(ctx, borda, true);
    else
        caminhoSuave(ctx, borda, true);
    encher(p, p.v < 0.25 || p.v > 0.75 ? p.e.copa : p.e.copaClara, p.e.espObjeto * 0.9);
    // textura interna
    ctx.beginPath();
    if (tipoCopa === 0) {
        const raios = 7 + Math.floor(p.rnd() * 5);
        for (let i = 0; i < raios; i++) {
            const a = p.rnd() * TAU;
            const r0 = r * (0.15 + p.rnd() * 0.2);
            const r1 = r * (0.55 + p.rnd() * 0.3);
            linha(ctx, Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * r1, Math.sin(a) * r1);
        }
    }
    else {
        const arcos = 3 + Math.floor(p.rnd() * 3);
        for (let i = 0; i < arcos; i++) {
            const a = p.rnd() * TAU;
            const d = r * (0.3 + p.rnd() * 0.35);
            const cx = Math.cos(a) * d;
            const cy = Math.sin(a) * d;
            const ra = r * (0.22 + p.rnd() * 0.15);
            ctx.moveTo(cx + Math.cos(a - 1.2) * ra, cy + Math.sin(a - 1.2) * ra);
            ctx.arc(cx, cy, ra, a - 1.2, a + 1.2);
        }
    }
    riscar(p, p.e.espDetalhe * 0.9);
    // sombreado interno do lado de baixo-direita: tracinhos
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
        const a = 0.2 + p.rnd() * 1.2;
        const d = r * (0.7 + p.rnd() * 0.2);
        const x = Math.cos(a) * d;
        const y = Math.sin(a) * d;
        linha(ctx, x - r * 0.08, y - r * 0.08, x + r * 0.06, y + r * 0.06);
    }
    riscar(p, p.e.espDetalhe * 0.7);
    ctx.beginPath();
    circ(ctx, 0, 0, Math.max(1, p.t * 0.05));
    ctx.fillStyle = p.e.tinta;
    ctx.fill();
}
const arvore = (p, w, h) => copa(p, Math.min(w, h) / 2);
const arbusto = (p, w, h) => {
    const r = Math.min(w, h) / 2;
    const n = 3 + Math.floor(p.v * 2);
    const centros = [];
    for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + p.rnd();
        centros.push({ x: Math.cos(a) * r * 0.38, y: Math.sin(a) * r * 0.38 });
    }
    const { ctx } = p;
    sombra(p, () => { for (const c of centros)
        circ(ctx, c.x, c.y, r * 0.55); }, 0.6);
    for (const c of centros) {
        const pts = [];
        const rr = r * (0.5 + p.rnd() * 0.12);
        for (let i = 0; i < 14; i++) {
            const a = (i / 14) * TAU;
            const k = i % 2 ? 0.86 : 1;
            pts.push({ x: c.x + Math.cos(a) * rr * k, y: c.y + Math.sin(a) * rr * k });
        }
        ctx.beginPath();
        caminhoSuave(ctx, pts, true);
        encher(p, p.e.copaClara, p.e.espObjeto * 0.8);
    }
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
        const a = p.rnd() * TAU;
        const d = r * p.rnd() * 0.5;
        ctx.moveTo(Math.cos(a) * d - r * 0.1, Math.sin(a) * d);
        ctx.quadraticCurveTo(Math.cos(a) * d, Math.sin(a) * d - r * 0.12, Math.cos(a) * d + r * 0.1, Math.sin(a) * d);
    }
    riscar(p, p.e.espDetalhe * 0.8);
};
const tronco = (p, w, h) => {
    const { ctx } = p;
    const L = Math.max(w, h);
    const r = Math.min(w, h) / 2;
    const vert = h > w;
    ctx.save();
    if (vert)
        ctx.rotate(Math.PI / 2);
    sombra(p, () => retArred(ctx, -L / 2, -r, L, r * 2, r * 0.6), 0.5);
    ctx.beginPath();
    retArred(ctx, -L / 2, -r, L, r * 2, r * 0.6);
    encher(p, p.e.preenchimento);
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
        const y = -r * 0.5 + i * r * 0.5 + (p.rnd() - 0.5) * r * 0.2;
        const x0 = -L / 2 + r * 1.2 + p.rnd() * L * 0.2;
        const x1 = x0 + L * (0.25 + p.rnd() * 0.3);
        linha(ctx, x0, y, Math.min(x1, L / 2 - r * 0.6), y + (p.rnd() - 0.5) * r * 0.2);
    }
    // galhinho
    const gx = -L * 0.1 + p.rnd() * L * 0.3;
    linha(ctx, gx, -r, gx + r * 0.6, -r * 1.6);
    riscar(p);
    // ponta com anéis
    ctx.beginPath();
    ctx.ellipse(L / 2 - r * 0.45, 0, r * 0.45, r * 0.95, 0, 0, TAU);
    encher(p, p.e.preenchimentoEscuro);
    ctx.beginPath();
    ctx.ellipse(L / 2 - r * 0.45, 0, r * 0.22, r * 0.5, 0, 0, TAU);
    riscar(p);
    ctx.restore();
};
const toco = (p, w, h) => {
    const { ctx } = p;
    const r = Math.min(w, h) / 2 * 0.75;
    sombra(p, () => circ(ctx, 0, 0, r * 1.05), 0.4);
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
        const a = i * (TAU / 4) + p.rnd() * 0.8;
        linha(ctx, Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, Math.cos(a) * r * 1.35, Math.sin(a) * r * 1.35);
    }
    riscar(p, p.e.espObjeto);
    ctx.beginPath();
    circ(ctx, 0, 0, r);
    encher(p, p.e.preenchimento);
    ctx.beginPath();
    circ(ctx, 0, 0, r * 0.62);
    circ(ctx, r * 0.05, 0, r * 0.3);
    riscar(p);
};
// ——— pedras ——————————————————————————————————————————————————————————————
function pedraGenerica(p, w, h, escura) {
    const { ctx } = p;
    const lados = (escura ? 9 : 7) + Math.floor(p.v * 3);
    const pts = poligonoIrregular(p, w / 2, h / 2, lados, 0.3);
    sombra(p, () => caminho(ctx, pts, true), Math.min(w, h) / p.t);
    ctx.beginPath();
    caminho(ctx, pts, true);
    encher(p, p.e.preenchimento);
    // topo plano deslocado para cima-esquerda; faces do lado de baixo-direita sombreadas
    const c = { x: -w * (0.08 + p.rnd() * 0.1), y: -h * (0.08 + p.rnd() * 0.1) };
    const n = pts.length;
    const ang = (q) => Math.atan2(q.y - c.y, q.x - c.x);
    const sombreados = pts.map((q, i) => ({ q, i, a: ang(q) })).filter(({ a }) => a > -0.6 && a < 2.4);
    if (sombreados.length >= 2) {
        const ids = sombreados.map((s) => s.i).sort((x, y) => x - y);
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        for (const i of ids)
            ctx.lineTo(pts[i].x, pts[i].y);
        ctx.closePath();
        ctx.fillStyle = escura ? p.e.preenchimentoEscuro : p.e.sombra;
        ctx.fill();
        // tracinhos de sombra na face escura
        ctx.beginPath();
        const meio = pts[ids[Math.floor(ids.length / 2)]];
        for (let k = 0; k < 4; k++) {
            const f = 0.35 + k * 0.13;
            const x = c.x + (meio.x - c.x) * f;
            const y = c.y + (meio.y - c.y) * f;
            linha(ctx, x - w * 0.06, y + h * 0.06, x + w * 0.06, y - h * 0.06);
        }
        riscar(p, p.e.espDetalhe * 0.7);
    }
    // arestas do topo: do centro a 3 vértices espalhados
    ctx.beginPath();
    for (let k = 0; k < 3; k++) {
        const q = pts[Math.floor(((k + p.rnd() * 0.4) / 3) * n) % n];
        linha(ctx, c.x, c.y, q.x, q.y);
    }
    riscar(p);
    ctx.beginPath();
    caminho(ctx, pts, true);
    riscar(p, p.e.espObjeto);
}
const pedra = (p, w, h) => pedraGenerica(p, w * 0.8, h * 0.8, false);
const rocha = (p, w, h) => pedraGenerica(p, w * 0.92, h * 0.88, true);
function pedrinhas(p, w, h, n) {
    const { ctx } = p;
    for (let i = 0; i < n; i++) {
        const x = (p.rnd() - 0.5) * w;
        const y = (p.rnd() - 0.5) * h;
        const r = p.t * (0.04 + p.rnd() * 0.07);
        const pts = [];
        const lados = 5 + Math.floor(p.rnd() * 2);
        for (let k = 0; k < lados; k++) {
            const a = (k / lados) * TAU;
            const rr = r * (0.75 + p.rnd() * 0.4);
            pts.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr });
        }
        ctx.beginPath();
        caminho(ctx, pts, true);
        encher(p, p.e.preenchimento, p.e.espDetalhe * 1.2);
    }
}
const entulho = (p, w, h) => {
    const { ctx } = p;
    const pedras = 4 + Math.floor(p.v * 4);
    for (let i = 0; i < pedras; i++) {
        const x = (p.rnd() - 0.5) * w * 0.7;
        const y = (p.rnd() - 0.5) * h * 0.7;
        const r = Math.min(w, h) * (0.1 + p.rnd() * 0.1);
        const pts = poligonoIrregular(p, r, r * (0.7 + p.rnd() * 0.4), 5, 0.3).map((q) => ({ x: q.x + x, y: q.y + y }));
        ctx.beginPath();
        caminho(ctx, pts, true);
        encher(p, i % 3 === 0 ? p.e.preenchimentoEscuro : p.e.preenchimento, p.e.espDetalhe * 1.5);
    }
    pedrinhas(p, w, h, 6);
};
// ——— acampamento ————————————————————————————————————————————————————————
const fogueira = (p, w, h) => {
    const { ctx } = p;
    const r = Math.min(w, h) / 2 * 0.95;
    const n = 8 + Math.floor(p.v * 3);
    ctx.beginPath();
    circ(ctx, 0, 0, r * 0.75);
    ctx.fillStyle = p.e.sombra;
    ctx.fill();
    for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + p.rnd() * 0.2;
        const rr = r * (0.2 + p.rnd() * 0.06);
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78, rr, rr * 0.8, a, 0, TAU);
        encher(p, p.e.preenchimento, p.e.espDetalhe * 1.4);
    }
    // lenha em X
    ctx.beginPath();
    const l = r * 0.5;
    linha(ctx, -l, -l, l, l);
    linha(ctx, l, -l, -l, l);
    tinta(p, p.e.espObjeto * 1.6);
    ctx.stroke();
    ctx.beginPath();
    circ(ctx, 0, 0, r * 0.12);
    ctx.fillStyle = p.e.tinta;
    ctx.fill();
};
const barraca = (p, w, h) => {
    const { ctx } = p;
    const L = Math.max(w, h) * 0.86;
    const A = Math.min(w, h) * 0.8;
    ctx.save();
    if (h > w)
        ctx.rotate(Math.PI / 2);
    const sag = A * 0.08;
    // lona: duas águas com a cumeeira no eixo x; bordas cedem um pouco entre as estacas
    const agua = (lado) => {
        ctx.moveTo(-L / 2, 0);
        ctx.lineTo(-L / 2, (lado * A) / 2);
        ctx.quadraticCurveTo(0, lado * (A / 2 - sag), L / 2, (lado * A) / 2);
        ctx.lineTo(L / 2, 0);
        ctx.closePath();
    };
    sombra(p, () => { agua(1); agua(-1); }, 1);
    ctx.beginPath();
    agua(-1);
    encher(p, p.e.preenchimento);
    ctx.beginPath();
    agua(1);
    encher(p, p.e.preenchimentoEscuro);
    // costuras partindo da cumeeira
    ctx.beginPath();
    for (let i = 1; i < 4; i++) {
        const x = -L / 2 + (L * i) / 4;
        linha(ctx, x, 0, x + L * 0.02, -A / 2 + sag * 0.8);
        linha(ctx, x, 0, x + L * 0.02, A / 2 - sag * 0.8);
    }
    riscar(p, p.e.espDetalhe * 0.8);
    // entrada aberta na frente
    ctx.beginPath();
    ctx.moveTo(L / 2, -A * 0.28);
    ctx.lineTo(L / 2 + A * 0.22, 0);
    ctx.lineTo(L / 2, A * 0.28);
    ctx.closePath();
    encher(p, p.e.abismo, p.e.espDetalhe * 1.2);
    // cumeeira com as pontas dos mastros e os tirantes
    ctx.beginPath();
    linha(ctx, -L / 2 - A * 0.12, 0, L / 2 + A * 0.05, 0);
    riscar(p, p.e.espObjeto * 1.2);
    ctx.beginPath();
    for (const sx of [-1, 1])
        for (const sy of [-1, 1]) {
            const x0 = (sx * L) / 2;
            const y0 = (sy * A) / 2;
            linha(ctx, x0, y0, x0 + sx * p.t * 0.25, y0 + sy * p.t * 0.25);
        }
    riscar(p, p.e.espDetalhe * 0.8);
    ctx.restore();
};
// ——— mobília ————————————————————————————————————————————————————————————
function tabua(p, x, y, w, h, linhas, cor = p.e.preenchimento) {
    const { ctx } = p;
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    encher(p, cor);
    ctx.beginPath();
    const horizontal = w >= h;
    for (let i = 1; i < linhas; i++) {
        if (horizontal)
            linha(ctx, x + w * 0.04, y + (h * i) / linhas, x + w * 0.96, y + (h * i) / linhas);
        else
            linha(ctx, x + (w * i) / linhas, y + h * 0.04, x + (w * i) / linhas, y + h * 0.96);
    }
    riscar(p);
}
function cadeiraEm(p, x, y, lado, ang) {
    const { ctx } = p;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.rect(-lado / 2, -lado / 2, lado, lado);
    encher(p, p.e.preenchimento, p.e.espObjeto * 0.8);
    ctx.beginPath();
    ctx.rect(-lado / 2, -lado / 2 - lado * 0.22, lado, lado * 0.22);
    encher(p, p.e.preenchimentoEscuro, p.e.espObjeto * 0.8);
    ctx.restore();
}
const mesa = (p, w, h) => {
    const { ctx } = p;
    const W = w * 0.78;
    const H = h * 0.62;
    const c = p.t * 0.26;
    // cadeiras nos lados compridos
    const horizontal = W >= H;
    const L = horizontal ? W : H;
    const n = Math.max(1, Math.round(L / p.t));
    for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n - 0.5;
        if (horizontal) {
            cadeiraEm(p, f * W, -H / 2 - c * 0.55, c, 0);
            cadeiraEm(p, f * W, H / 2 + c * 0.55, c, Math.PI);
        }
        else {
            cadeiraEm(p, -W / 2 - c * 0.55, f * H, c, -Math.PI / 2);
            cadeiraEm(p, W / 2 + c * 0.55, f * H, c, Math.PI / 2);
        }
    }
    sombra(p, () => ctx.rect(-W / 2, -H / 2, W, H), 0.6);
    tabua(p, -W / 2, -H / 2, W, H, 3);
};
const cadeira = (p, w, h) => cadeiraEm(p, 0, p.t * 0.05, Math.min(w, h) * 0.55, 0);
const cama = (p, w, h) => {
    const { ctx } = p;
    const W = w * 0.82;
    const H = h * 0.9;
    sombra(p, () => ctx.rect(-W / 2, -H / 2, W, H), 0.6);
    ctx.beginPath();
    ctx.rect(-W / 2, -H / 2, W, H);
    encher(p, p.e.preenchimento);
    // travesseiro
    ctx.beginPath();
    retArred(ctx, -W * 0.36, -H / 2 + H * 0.06, W * 0.72, H * 0.2, p.t * 0.06);
    encher(p, p.e.chao, p.e.espDetalhe * 1.4);
    // coberta dobrada
    ctx.beginPath();
    ctx.rect(-W / 2, -H / 2 + H * 0.36, W, H * 0.64);
    encher(p, p.e.preenchimentoEscuro, p.e.espDetalhe * 1.4);
    ctx.beginPath();
    linha(ctx, -W / 2, -H / 2 + H * 0.46, W / 2, -H / 2 + H * 0.46);
    riscar(p);
};
const bau = (p, w, h) => {
    const { ctx } = p;
    const W = w * 0.78;
    const H = h * 0.6;
    sombra(p, () => ctx.rect(-W / 2, -H / 2, W, H), 0.5);
    ctx.beginPath();
    ctx.rect(-W / 2, -H / 2, W, H);
    encher(p, p.e.preenchimento);
    ctx.beginPath();
    linha(ctx, -W / 2, -H * 0.12, W / 2, -H * 0.12);
    linha(ctx, -W * 0.3, -H / 2, -W * 0.3, H / 2);
    linha(ctx, W * 0.3, -H / 2, W * 0.3, H / 2);
    riscar(p);
    ctx.beginPath();
    ctx.rect(-W * 0.07, -H * 0.2, W * 0.14, H * 0.22);
    encher(p, p.e.tinta, p.e.espDetalhe);
};
const barril = (p, w, h) => {
    const { ctx } = p;
    const r = Math.min(w, h) / 2 * 0.72;
    sombra(p, () => circ(ctx, 0, 0, r), 0.5);
    ctx.beginPath();
    circ(ctx, 0, 0, r);
    encher(p, p.e.preenchimento);
    ctx.beginPath();
    circ(ctx, 0, 0, r * 0.74);
    riscar(p, p.e.espDetalhe * 1.3);
    ctx.beginPath();
    for (let i = 0; i < 3; i++)
        linha(ctx, -r * 0.5, (i - 1) * r * 0.28, r * 0.5, (i - 1) * r * 0.28);
    riscar(p, p.e.espDetalhe * 0.7);
    ctx.beginPath();
    circ(ctx, 0, 0, r * 0.1);
    ctx.fillStyle = p.e.tinta;
    ctx.fill();
};
const caixote = (p, w, h) => {
    const { ctx } = p;
    const W = w * 0.7;
    const H = h * 0.7;
    sombra(p, () => ctx.rect(-W / 2, -H / 2, W, H), 0.5);
    ctx.beginPath();
    ctx.rect(-W / 2, -H / 2, W, H);
    encher(p, p.e.preenchimento);
    const m = Math.min(W, H) * 0.14;
    ctx.beginPath();
    ctx.rect(-W / 2 + m, -H / 2 + m, W - 2 * m, H - 2 * m);
    linha(ctx, -W / 2 + m, -H / 2 + m, W / 2 - m, H / 2 - m);
    linha(ctx, W / 2 - m, -H / 2 + m, -W / 2 + m, H / 2 - m);
    riscar(p);
};
const estante = (p, w, h) => {
    const { ctx } = p;
    const vert = h > w;
    ctx.save();
    if (vert)
        ctx.rotate(Math.PI / 2);
    const W = (vert ? h : w) * 0.94;
    const H = (vert ? w : h) * 0.5;
    sombra(p, () => ctx.rect(-W / 2, -H / 2, W, H), 0.4);
    ctx.beginPath();
    ctx.rect(-W / 2, -H / 2, W, H);
    encher(p, p.e.preenchimentoEscuro);
    ctx.beginPath();
    const divis = Math.max(2, Math.round(W / p.t) * 2);
    for (let i = 1; i < divis; i++)
        linha(ctx, -W / 2 + (W * i) / divis, -H / 2, -W / 2 + (W * i) / divis, H / 2);
    riscar(p, p.e.espDetalhe);
    // lombadas
    ctx.beginPath();
    for (let i = 0; i < divis; i++) {
        const x0 = -W / 2 + (W * i) / divis;
        const livros = 3 + Math.floor(p.rnd() * 3);
        for (let k = 0; k < livros; k++) {
            const x = x0 + ((k + 0.7) * (W / divis)) / (livros + 0.5);
            linha(ctx, x, -H / 2 + H * 0.2, x, H / 2 - H * (0.15 + p.rnd() * 0.15));
        }
    }
    riscar(p, p.e.espDetalhe * 0.7);
    ctx.restore();
};
const lareira = (p, w, h) => {
    const { ctx } = p;
    const W = w * 0.92;
    const H = h * 0.7;
    ctx.beginPath();
    ctx.rect(-W / 2, -H / 2, W, H);
    encher(p, p.e.preenchimentoEscuro);
    // tijolos
    ctx.beginPath();
    const fil = 3;
    for (let i = 1; i < fil; i++)
        linha(ctx, -W / 2, -H / 2 + (H * i) / fil, W / 2, -H / 2 + (H * i) / fil);
    for (let i = 0; i < fil; i++) {
        const n = Math.max(3, Math.round(W / (p.t * 0.3)));
        for (let k = 1; k < n; k++) {
            const x = -W / 2 + (W * (k + (i % 2) * 0.5)) / n;
            if (x < W / 2)
                linha(ctx, x, -H / 2 + (H * i) / fil, x, -H / 2 + (H * (i + 1)) / fil);
        }
    }
    riscar(p, p.e.espDetalhe * 0.6);
    // boca
    ctx.beginPath();
    ctx.moveTo(-W * 0.3, H / 2);
    ctx.lineTo(-W * 0.3, -H * 0.05);
    ctx.quadraticCurveTo(0, -H * 0.4, W * 0.3, -H * 0.05);
    ctx.lineTo(W * 0.3, H / 2);
    encher(p, p.e.abismo);
    ctx.beginPath();
    linha(ctx, -W * 0.14, H * 0.05, W * 0.14, H * 0.35);
    linha(ctx, W * 0.14, H * 0.05, -W * 0.14, H * 0.35);
    ctx.strokeStyle = p.e.luzFogo;
    ctx.lineWidth = p.t * 0.08;
    ctx.stroke();
};
const altar = (p, w, h) => {
    const { ctx } = p;
    const W = w * 0.86;
    const H = h * 0.64;
    sombra(p, () => ctx.rect(-W / 2, -H / 2, W, H), 0.6);
    ctx.beginPath();
    ctx.rect(-W / 2, -H / 2, W, H);
    encher(p, p.e.preenchimentoEscuro);
    ctx.beginPath();
    ctx.rect(-W / 2 + W * 0.1, -H / 2 + H * 0.16, W * 0.8, H * 0.68);
    encher(p, p.e.preenchimento, p.e.espDetalhe * 1.3);
    ctx.beginPath();
    linha(ctx, 0, -H * 0.22, 0, H * 0.22);
    linha(ctx, -H * 0.14, -H * 0.06, H * 0.14, -H * 0.06);
    riscar(p, p.e.espDetalhe * 1.4);
    for (const sx of [-1, 1]) {
        ctx.beginPath();
        circ(ctx, sx * W * 0.38, -H * 0.3, p.t * 0.06);
        encher(p, p.e.chao, p.e.espDetalhe);
    }
};
const sarcofago = (p, w, h) => {
    const { ctx } = p;
    const vert = h >= w;
    ctx.save();
    if (!vert)
        ctx.rotate(Math.PI / 2);
    const W = (vert ? w : h) * 0.7;
    const H = (vert ? h : w) * 0.9;
    const forma = (k) => {
        const ww = W * k;
        const hh = H * k;
        ctx.moveTo(-ww * 0.3, -hh / 2);
        ctx.lineTo(ww * 0.3, -hh / 2);
        ctx.lineTo(ww / 2, -hh * 0.3);
        ctx.lineTo(ww * 0.36, hh / 2);
        ctx.lineTo(-ww * 0.36, hh / 2);
        ctx.lineTo(-ww / 2, -hh * 0.3);
        ctx.closePath();
    };
    sombra(p, () => forma(1), 0.6);
    ctx.beginPath();
    forma(1);
    encher(p, p.e.preenchimentoEscuro);
    ctx.beginPath();
    forma(0.78);
    encher(p, p.e.preenchimento, p.e.espDetalhe * 1.3);
    ctx.beginPath();
    circ(ctx, 0, -H * 0.24, W * 0.12);
    linha(ctx, 0, -H * 0.1, 0, H * 0.3);
    linha(ctx, -W * 0.14, H * 0.02, W * 0.14, H * 0.02);
    riscar(p);
    ctx.restore();
};
function osso(p, x, y, len, ang) {
    const { ctx } = p;
    const dx = (Math.cos(ang) * len) / 2;
    const dy = (Math.sin(ang) * len) / 2;
    const r = Math.max(len * 0.12, 1.1 * (p.ref ?? 1));
    ctx.beginPath();
    linha(ctx, x - dx, y - dy, x + dx, y + dy);
    tinta(p, r * 1.2 / p.t);
    ctx.strokeStyle = p.e.tinta;
    ctx.stroke();
    ctx.beginPath();
    for (const s of [-1, 1]) {
        const px = x + s * dx;
        const py = y + s * dy;
        const nx = -Math.sin(ang) * r * 0.7;
        const ny = Math.cos(ang) * r * 0.7;
        circ(ctx, px + nx, py + ny, r * 0.8);
        circ(ctx, px - nx, py - ny, r * 0.8);
    }
    ctx.fillStyle = p.e.chao;
    ctx.fill();
    tinta(p, p.e.espDetalhe);
    ctx.stroke();
    ctx.beginPath();
    linha(ctx, x - dx * 0.9, y - dy * 0.9, x + dx * 0.9, y + dy * 0.9);
    ctx.strokeStyle = p.e.chao;
    ctx.lineWidth = r * 0.7;
    ctx.stroke();
}
const ossos = (p, w, h) => {
    const { ctx } = p;
    const n = 2 + Math.floor(p.v * 3);
    for (let i = 0; i < n; i++) {
        osso(p, (p.rnd() - 0.5) * w * 0.5, (p.rnd() - 0.5) * h * 0.5, Math.min(w, h) * (0.42 + p.rnd() * 0.2), p.rnd() * Math.PI);
    }
    // caveira
    const cx = (p.rnd() - 0.5) * w * 0.3;
    const cy = (p.rnd() - 0.5) * h * 0.3;
    const r = Math.min(w, h) * 0.13;
    ctx.beginPath();
    circ(ctx, cx, cy, r);
    encher(p, p.e.chao, p.e.espDetalhe * 1.4);
    ctx.beginPath();
    circ(ctx, cx - r * 0.38, cy, r * 0.22);
    circ(ctx, cx + r * 0.38, cy, r * 0.22);
    ctx.fillStyle = p.e.tinta;
    ctx.fill();
};
const pilar = (p, w, h) => {
    const { ctx } = p;
    const r = Math.min(w, h) / 2 * 0.72;
    sombra(p, () => circ(ctx, 0, 0, r), 0.9);
    ctx.beginPath();
    circ(ctx, 0, 0, r);
    encher(p, p.e.preenchimento, p.e.espObjeto * 1.2);
    ctx.beginPath();
    circ(ctx, 0, 0, r * 0.68);
    ctx.fillStyle = p.e.tinta;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.48, Math.PI * 1.1, Math.PI * 1.5);
    ctx.strokeStyle = p.e.preenchimento;
    ctx.lineWidth = p.t * 0.04;
    ctx.stroke();
};
const estatua = (p, w, h) => {
    const { ctx } = p;
    const r = Math.min(w, h) / 2 * 0.82;
    const oct = (k) => {
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * TAU + Math.PI / 8;
            if (i === 0)
                ctx.moveTo(Math.cos(a) * r * k, Math.sin(a) * r * k);
            else
                ctx.lineTo(Math.cos(a) * r * k, Math.sin(a) * r * k);
        }
        ctx.closePath();
    };
    sombra(p, () => oct(1), 0.8);
    ctx.beginPath();
    oct(1);
    encher(p, p.e.preenchimentoEscuro);
    // figura vista de cima: ombros e cabeça
    ctx.beginPath();
    ctx.ellipse(0, r * 0.08, r * 0.6, r * 0.32, 0, 0, TAU);
    encher(p, p.e.preenchimento, p.e.espDetalhe * 1.5);
    ctx.beginPath();
    circ(ctx, 0, -r * 0.02, r * 0.24);
    encher(p, p.e.preenchimento, p.e.espDetalhe * 1.5);
    ctx.beginPath();
    linha(ctx, -r * 0.5, r * 0.35, -r * 0.35, r * 0.55);
    linha(ctx, r * 0.5, r * 0.35, r * 0.35, r * 0.55);
    riscar(p);
};
const poco = (p, w, h) => {
    const { ctx } = p;
    const r = Math.min(w, h) / 2 * 0.85;
    sombra(p, () => circ(ctx, 0, 0, r), 0.8);
    ctx.beginPath();
    circ(ctx, 0, 0, r);
    encher(p, p.e.preenchimento);
    ctx.beginPath();
    circ(ctx, 0, 0, r * 0.62);
    encher(p, p.e.aguaFunda);
    ctx.beginPath();
    circ(ctx, 0, 0, r * 0.62);
    ctx.fillStyle = p.e.sombra;
    ctx.fill();
    ctx.beginPath();
    const n = 12;
    for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + p.v;
        linha(ctx, Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, Math.cos(a) * r, Math.sin(a) * r);
    }
    riscar(p);
    // trave e balde
    ctx.beginPath();
    linha(ctx, -r * 1.05, 0, r * 1.05, 0);
    tinta(p, p.e.espObjeto * 1.4);
    ctx.stroke();
    ctx.beginPath();
    circ(ctx, r * 0.15, 0, r * 0.16);
    encher(p, p.e.preenchimentoEscuro, p.e.espDetalhe);
};
const fonte = (p, w, h) => {
    const { ctx } = p;
    const r = Math.min(w, h) / 2 * 0.9;
    const oct = (k) => {
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * TAU + Math.PI / 8;
            if (i === 0)
                ctx.moveTo(Math.cos(a) * r * k, Math.sin(a) * r * k);
            else
                ctx.lineTo(Math.cos(a) * r * k, Math.sin(a) * r * k);
        }
        ctx.closePath();
    };
    sombra(p, () => oct(1), 0.7);
    ctx.beginPath();
    oct(1);
    encher(p, p.e.preenchimento);
    ctx.beginPath();
    oct(0.8);
    encher(p, p.e.agua, p.e.espDetalhe);
    ctx.beginPath();
    for (const k of [0.35, 0.55])
        circ(ctx, 0, 0, r * k);
    riscar(p, p.e.espDetalhe * 0.7);
    ctx.beginPath();
    circ(ctx, 0, 0, r * 0.18);
    encher(p, p.e.preenchimentoEscuro);
};
const carroca = (p, w, h) => {
    const { ctx } = p;
    const vert = h > w;
    ctx.save();
    if (vert)
        ctx.rotate(Math.PI / 2);
    const L = (vert ? h : w) * 0.72;
    const A = (vert ? w : h) * 0.7;
    // rodas
    for (const sx of [-0.28, 0.28])
        for (const sy of [-1, 1]) {
            ctx.beginPath();
            ctx.rect(sx * L - p.t * 0.2, sy * (A / 2 + p.t * 0.04) - p.t * 0.06, p.t * 0.4, p.t * 0.12);
            encher(p, p.e.preenchimentoEscuro, p.e.espDetalhe * 1.4);
        }
    sombra(p, () => ctx.rect(-L / 2, -A / 2, L, A), 0.7);
    tabua(p, -L / 2, -A / 2, L, A, 4);
    // varais
    ctx.beginPath();
    linha(ctx, L / 2, -A * 0.25, L / 2 + p.t * 0.9, -A * 0.12);
    linha(ctx, L / 2, A * 0.25, L / 2 + p.t * 0.9, A * 0.12);
    riscar(p, p.e.espObjeto);
    ctx.restore();
};
// ——— navio ———————————————————————————————————————————————————————————————
/** Mastro visto de cima: verga atravessada no convés com a vela insinuada para a proa, e o mastro grosso no meio. */
const mastro = (p, w, h) => {
    const { ctx, t } = p;
    const r = Math.max(t * 0.5, 5);
    const L = Math.max(r * 2, (p.alcance ?? t * 2.6) - t * 0.35);
    const larg = Math.max(t * 0.2, 3.5);
    // vela enfunada (para +x, a proa), meio transparente para não esconder o convés
    const bojo = Math.min(L * 0.5, t * 2);
    const vela = () => {
        ctx.moveTo(0, -L * 0.94);
        ctx.quadraticCurveTo(bojo * 1.25, 0, 0, L * 0.94);
        ctx.quadraticCurveTo(bojo * 0.45, 0, 0, -L * 0.94);
    };
    sombra(p, vela, 1.4);
    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    vela();
    ctx.fillStyle = p.e.preenchimentoEscuro;
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    vela();
    riscar(p, p.e.espDetalhe * 1.2);
    // costuras da vela
    ctx.beginPath();
    for (const f of [-0.5, 0, 0.5]) {
        ctx.moveTo(0, f * L * 0.94);
        ctx.lineTo(bojo * (0.85 - Math.abs(f) * 0.5), f * L * 0.9);
    }
    ctx.save();
    ctx.globalAlpha = 0.5;
    riscar(p, p.e.espDetalhe * 0.7);
    ctx.restore();
    // verga
    sombra(p, () => retArred(ctx, -larg / 2, -L, larg, L * 2, larg / 2), 0.8);
    ctx.beginPath();
    retArred(ctx, -larg / 2, -L, larg, L * 2, larg / 2);
    encher(p, p.e.preenchimentoEscuro, p.e.espDetalhe * 1.3);
    // mastro
    sombra(p, () => circ(ctx, 0, 0, r), 0.9);
    ctx.beginPath();
    circ(ctx, 0, 0, r);
    encher(p, p.e.preenchimento, p.e.espObjeto * 1.9);
    ctx.beginPath();
    circ(ctx, 0, 0, r * 0.55);
    riscar(p, p.e.espDetalhe * 1.3);
    ctx.beginPath();
    circ(ctx, 0, 0, Math.max(r * 0.22, 1.2));
    ctx.fillStyle = p.e.tinta;
    ctx.fill();
};
const leme = (p, w, h) => {
    const { ctx } = p;
    const r = Math.min(w, h) / 2 * 0.62;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        linha(ctx, 0, 0, Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3);
    }
    riscar(p, p.e.espObjeto);
    ctx.beginPath();
    circ(ctx, 0, 0, r);
    riscar(p, p.e.espObjeto * 1.1);
    ctx.beginPath();
    circ(ctx, 0, 0, r * 0.25);
    encher(p, p.e.preenchimentoEscuro, p.e.espDetalhe);
};
const canhao = (p, w, h) => {
    const { ctx } = p;
    const vert = h > w;
    ctx.save();
    if (vert)
        ctx.rotate(Math.PI / 2);
    const L = (vert ? h : w) * 0.9;
    const A = (vert ? w : h) * 0.6;
    sombra(p, () => ctx.rect(-L * 0.35, -A / 2, L * 0.5, A), 0.6);
    ctx.beginPath();
    ctx.rect(-L * 0.35, -A / 2, L * 0.45, A);
    encher(p, p.e.preenchimento);
    for (const sx of [-0.25, 0.02])
        for (const sy of [-1, 1]) {
            ctx.beginPath();
            ctx.rect(sx * L, sy * A / 2 - p.t * 0.05, p.t * 0.14, p.t * 0.1);
            encher(p, p.e.preenchimentoEscuro, p.e.espDetalhe);
        }
    ctx.beginPath();
    ctx.moveTo(-L / 2, -A * 0.22);
    ctx.lineTo(L / 2, -A * 0.15);
    ctx.lineTo(L / 2, A * 0.15);
    ctx.lineTo(-L / 2, A * 0.22);
    ctx.closePath();
    encher(p, p.e.preenchimentoEscuro);
    ctx.beginPath();
    circ(ctx, -L / 2, 0, A * 0.18);
    encher(p, p.e.preenchimentoEscuro, p.e.espDetalhe);
    ctx.beginPath();
    linha(ctx, L * 0.38, -A * 0.16, L * 0.38, A * 0.16);
    riscar(p);
    ctx.restore();
};
const escada = (p, w, h) => {
    const { ctx } = p;
    const W = w * 0.86;
    const H = h * 0.86;
    ctx.beginPath();
    ctx.rect(-W / 2, -H / 2, W, H);
    encher(p, p.e.preenchimento);
    const degraus = Math.max(4, Math.round(H / (p.t * 0.17)));
    // degraus escurecendo para "descer"
    for (let i = 0; i < degraus; i++) {
        const y = -H / 2 + (H * i) / degraus;
        ctx.beginPath();
        ctx.rect(-W / 2, y, W, H / degraus);
        ctx.fillStyle = `rgba(0,0,0,${(0.02 + (i / degraus) * 0.22).toFixed(3)})`;
        ctx.fill();
    }
    ctx.beginPath();
    for (let i = 1; i < degraus; i++)
        linha(ctx, -W / 2, -H / 2 + (H * i) / degraus, W / 2, -H / 2 + (H * i) / degraus);
    riscar(p, p.e.espDetalhe * 1.2);
    ctx.beginPath();
    ctx.rect(-W / 2, -H / 2, W, H);
    riscar(p, p.e.espObjeto);
};
const alcapao = (p, w, h) => {
    const { ctx } = p;
    const W = w * 0.72;
    const H = h * 0.72;
    tabua(p, -W / 2, -H / 2, W, H, 4, p.e.preenchimentoEscuro);
    ctx.beginPath();
    circ(ctx, W * 0.22, 0, Math.min(W, H) * 0.12);
    riscar(p, p.e.espObjeto);
    ctx.beginPath();
    ctx.rect(-W / 2, -H * 0.12, W * 0.1, H * 0.24);
    ctx.rect(W * 0.4, -H * 0.12, W * 0.1, H * 0.24);
    ctx.fillStyle = p.e.tinta;
    ctx.fill();
};
const corda = (p, w, h) => {
    const { ctx } = p;
    const r = Math.min(w, h) / 2 * 0.7;
    ctx.beginPath();
    const voltas = 3.2;
    const passos = 60;
    for (let i = 0; i <= passos; i++) {
        const f = i / passos;
        const a = f * voltas * TAU;
        const rr = r * (0.12 + 0.88 * f);
        const x = Math.cos(a) * rr;
        const y = Math.sin(a) * rr;
        if (i === 0)
            ctx.moveTo(x, y);
        else
            ctx.lineTo(x, y);
    }
    ctx.lineTo(r * 1.3, r * 0.4);
    tinta(p, p.e.espObjeto * 1.1);
    ctx.stroke();
};
const tapete = (p, w, h) => {
    const { ctx } = p;
    const W = w * 0.92;
    const H = h * 0.92;
    ctx.beginPath();
    ctx.rect(-W / 2, -H / 2, W, H);
    ctx.fillStyle = p.e.preenchimentoEscuro;
    ctx.globalAlpha = 0.55;
    ctx.fill();
    ctx.globalAlpha = 1;
    riscar(p, p.e.espDetalhe * 1.3);
    const m = p.t * 0.14;
    ctx.beginPath();
    ctx.rect(-W / 2 + m, -H / 2 + m, W - 2 * m, H - 2 * m);
    ctx.moveTo(0, -H / 2 + m * 2);
    ctx.lineTo(W / 2 - m * 2, 0);
    ctx.lineTo(0, H / 2 - m * 2);
    ctx.lineTo(-W / 2 + m * 2, 0);
    ctx.closePath();
    riscar(p, p.e.espDetalhe);
    // franjas
    ctx.beginPath();
    for (let x = -W / 2 + m * 0.5; x < W / 2; x += m * 0.6) {
        linha(ctx, x, -H / 2, x, -H / 2 - m * 0.5);
        linha(ctx, x, H / 2, x, H / 2 + m * 0.5);
    }
    riscar(p, p.e.espDetalhe * 0.6);
};
const vela = (p) => {
    const { ctx } = p;
    // tamanho mínimo em px para não sumir em escala 18–22
    const r = Math.max(p.t * 0.1, 2.6);
    ctx.beginPath();
    circ(ctx, 0, 0, r * 1.9);
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.setLineDash([Math.max(1, r * 0.5), Math.max(1, r * 0.5)]);
    riscar(p, p.e.espDetalhe * 0.8);
    ctx.restore();
    ctx.beginPath();
    circ(ctx, 0, 0, r);
    encher(p, p.e.chao, p.e.espDetalhe * 1.5);
    ctx.beginPath();
    circ(ctx, 0, 0, Math.max(r * 0.38, 1.1));
    ctx.fillStyle = p.e.tinta;
    ctx.fill();
};
/** Horta: canteiro de terra com sulcos ao longo do lado maior e brotos em fila. */
const plantacao = (p, w, h) => {
    const { ctx, t } = p;
    const m = t * 0.12;
    ctx.beginPath();
    retArred(ctx, -w / 2 + m, -h / 2 + m, w - 2 * m, h - 2 * m, t * 0.08);
    ctx.fillStyle = p.e.terra;
    ctx.fill();
    const deitado = w >= h;
    const comp = (deitado ? w : h) - 2 * m - t * 0.2;
    const larg = (deitado ? h : w) - 2 * m;
    const n = Math.max(2, Math.round(larg / (t * 0.5)));
    ctx.save();
    if (!deitado)
        ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
        const y = -larg / 2 + ((i + 0.5) * larg) / n;
        linha(ctx, -comp / 2, y + t * 0.1, comp / 2, y + t * 0.1);
    }
    riscar(p, p.e.espDetalhe * 0.9);
    // brotos: tracinhos em V ao longo de cada sulco
    ctx.beginPath();
    const passo = Math.max(t * 0.32, 5);
    for (let i = 0; i < n; i++) {
        const y = -larg / 2 + ((i + 0.5) * larg) / n;
        for (let x = -comp / 2 + passo / 2; x < comp / 2; x += passo) {
            const jx = x + (p.rnd() - 0.5) * passo * 0.3;
            const s = t * (0.07 + p.rnd() * 0.04);
            ctx.moveTo(jx - s, y - s);
            ctx.lineTo(jx, y + s * 0.3);
            ctx.lineTo(jx + s, y - s);
        }
    }
    riscar(p, p.e.espDetalhe * 1.1);
    ctx.restore();
};
/** Cerca de madeira: travessa comprida com mourões a cada casa (largura = comprimento). */
const cerca = (p, w) => {
    const { ctx, t } = p;
    ctx.beginPath();
    linha(ctx, -w / 2, 0, w / 2, 0);
    riscar(p, p.e.espDetalhe * 1.6);
    ctx.beginPath();
    linha(ctx, -w / 2, t * 0.06, w / 2, t * 0.06);
    ctx.save();
    ctx.globalAlpha = 0.5;
    riscar(p, p.e.espDetalhe);
    ctx.restore();
    const n = Math.max(1, Math.round(w / t));
    const r = Math.max(t * 0.08, 1.6);
    for (let i = 0; i <= n; i++) {
        const x = -w / 2 + (i * w) / n;
        ctx.beginPath();
        ctx.rect(x - r, -r, 2 * r, 2 * r);
        encher(p, p.e.preenchimentoEscuro, p.e.espDetalhe * 1.2);
    }
};
// ——— cemitério ——————————————————————————————————————————————————————————
/** Silhueta de lápide de topo arredondado, centrada em (x, y), com largura `w` e altura (profundidade) `h`. */
function formaLapide(ctx, x, y, w, h) {
    const r = Math.min(w / 2, h * 0.9);
    ctx.moveTo(x - w / 2, y + h / 2);
    ctx.lineTo(x - w / 2, y - h / 2 + r);
    ctx.arc(x, y - h / 2 + r, r, Math.PI, 0);
    ctx.lineTo(x + w / 2, y + h / 2);
    ctx.closePath();
}
function lapideEm(p, x, y, w, h) {
    const { ctx } = p;
    sombra(p, () => formaLapide(ctx, x, y, w, h), 0.7);
    ctx.beginPath();
    formaLapide(ctx, x, y, w, h);
    encher(p, p.e.preenchimento);
    // face lateral escura (pedra vista de cima, inclinada)
    ctx.beginPath();
    ctx.rect(x - w / 2, y + h * 0.18, w, h * 0.32);
    encher(p, p.e.preenchimentoEscuro, p.e.espDetalhe);
    if (p.v < 0.55) {
        ctx.beginPath();
        linha(ctx, x, y - h * 0.32, x, y + h * 0.08);
        linha(ctx, x - w * 0.18, y - h * 0.16, x + w * 0.18, y - h * 0.16);
        riscar(p, p.e.espDetalhe * 1.1);
    }
    else {
        ctx.beginPath();
        for (let k = 0; k < 2; k++)
            linha(ctx, x - w * 0.26, y - h * 0.22 + k * h * 0.2, x + w * 0.26, y - h * 0.22 + k * h * 0.2);
        riscar(p, p.e.espDetalhe * 0.8);
    }
    if (p.v > 0.8) {
        // rachadura
        ctx.beginPath();
        ctx.moveTo(x + w * 0.3, y - h * 0.4);
        ctx.lineTo(x + w * 0.12, y - h * 0.1);
        ctx.lineTo(x + w * 0.22, y + h * 0.1);
        riscar(p, p.e.espDetalhe * 0.7);
    }
}
const lapide = (p, w, h) => lapideEm(p, 0, 0, w * 0.9, h * 0.9);
/** Sepultura: monte de terra com a lápide na cabeceira (largura = 1 casa, altura = comprimento). */
const tumulo = (p, w, h) => {
    const { ctx, t } = p;
    const mw = w * 0.82, mh = h * 0.68;
    const my = h * 0.12;
    ctx.beginPath();
    retArred(ctx, -mw / 2, my - mh / 2, mw, mh, mw * 0.45);
    ctx.fillStyle = p.e.terra;
    ctx.fill();
    tinta(p, p.e.espDetalhe);
    ctx.stroke();
    ctx.beginPath();
    for (let k = 0; k < 3; k++) {
        const y = my - mh * 0.25 + k * mh * 0.25;
        linha(ctx, -mw * 0.22, y, mw * 0.22, y + t * 0.03);
    }
    riscar(p, p.e.espDetalhe * 0.6);
    lapideEm(p, 0, -h / 2 + h * 0.14, w * 0.86, h * 0.2);
};
/** Cova aberta: buraco escuro com a terra tirada amontoada de um lado. */
const cova = (p, w, h) => {
    const { ctx } = p;
    const bw = w * 0.62, bh = h * 0.78;
    const lado = p.v < 0.5 ? -1 : 1;
    ctx.beginPath();
    const monte = poligonoIrregular(p, w * 0.32, h * 0.42, 9, 0.35).map((q) => ({ x: q.x + lado * w * 0.42, y: q.y }));
    caminho(ctx, monte, true);
    ctx.fillStyle = p.e.terra;
    ctx.fill();
    riscar(p, p.e.espDetalhe);
    ctx.beginPath();
    ctx.rect(-bw / 2 - lado * w * 0.06, -bh / 2, bw, bh);
    encher(p, p.e.abismo);
    ctx.beginPath();
    linha(ctx, -bw / 2 - lado * w * 0.06, -bh / 2 + bh * 0.12, bw / 2 - lado * w * 0.06, -bh / 2 + bh * 0.12);
    ctx.strokeStyle = p.e.preenchimentoEscuro;
    ctx.lineWidth = Math.max(0.6, p.t * 0.03);
    ctx.stroke();
};
/** Balcão de taverna: prancha comprida de madeira com frisos e canecas. */
const balcao = (p, w, h) => {
    const { ctx } = p;
    ctx.beginPath();
    retArred(ctx, -w * 0.48, -h * 0.42, w * 0.96, h * 0.84, Math.min(w, h) * 0.12);
    encher(p, p.e.preenchimentoEscuro);
    ctx.beginPath();
    linha(ctx, -w * 0.42, -h * 0.12, w * 0.42, -h * 0.12);
    linha(ctx, -w * 0.42, h * 0.16, w * 0.42, h * 0.16);
    riscar(p, p.e.espDetalhe);
    // Duas canecas sobre o balcão
    for (const mx of [-w * 0.22, w * 0.24]) {
        ctx.beginPath();
        circ(ctx, mx, 0, Math.min(w, h) * 0.11);
        encher(p, p.e.preenchimento);
    }
};
/** Fogão de pedra/ferro com chapas e brasa. */
const fogao = (p, w, h) => {
    const { ctx } = p;
    ctx.beginPath();
    ctx.rect(-w * 0.44, -h * 0.42, w * 0.88, h * 0.84);
    encher(p, p.e.preenchimentoEscuro);
    for (const bx of [-w * 0.2, w * 0.2]) {
        ctx.beginPath();
        circ(ctx, bx, -h * 0.04, Math.min(w, h) * 0.16);
        encher(p, p.e.abismo);
    }
    ctx.beginPath();
    circ(ctx, -w * 0.2, -h * 0.04, Math.min(w, h) * 0.07);
    ctx.fillStyle = p.e.luzFogo;
    ctx.fill();
};
/** Banco comprido de madeira. */
const banco = (p, w, h) => {
    const { ctx } = p;
    ctx.beginPath();
    retArred(ctx, -w * 0.46, -h * 0.26, w * 0.92, h * 0.52, Math.min(w, h) * 0.1);
    encher(p, p.e.preenchimento);
    ctx.beginPath();
    linha(ctx, -w * 0.34, -h * 0.24, -w * 0.34, h * 0.24);
    linha(ctx, w * 0.34, -h * 0.24, w * 0.34, h * 0.24);
    riscar(p, p.e.espDetalhe);
};
/** Tonel grande deitado com aros de ferro. */
const tonel = (p, w, h) => {
    const { ctx } = p;
    ctx.beginPath();
    retArred(ctx, -w * 0.45, -h * 0.38, w * 0.9, h * 0.76, Math.min(w, h) * 0.3);
    encher(p, p.e.preenchimentoEscuro);
    ctx.beginPath();
    linha(ctx, -w * 0.24, -h * 0.37, -w * 0.24, h * 0.37);
    linha(ctx, w * 0.24, -h * 0.37, w * 0.24, h * 0.37);
    riscar(p, p.e.espObjeto);
};
/** Picareta de minerador (cabo diagonal + lâmina curva de ferro). */
const picareta = (p, w, h) => {
    const { ctx } = p;
    const s = Math.min(w, h);
    ctx.beginPath();
    linha(ctx, -s * 0.36, s * 0.36, s * 0.26, -s * 0.26);
    riscar(p, p.e.espObjeto * 1.4);
    ctx.beginPath();
    ctx.moveTo(-s * 0.08, -s * 0.42);
    ctx.quadraticCurveTo(s * 0.24, -s * 0.24, s * 0.42, s * 0.08);
    ctx.lineTo(s * 0.3, s * 0.12);
    ctx.quadraticCurveTo(s * 0.15, -s * 0.15, -s * 0.12, -s * 0.3);
    ctx.closePath();
    encher(p, p.e.preenchimentoEscuro);
};
/** Vagoneta de mina sobre rodas com minério dentro. */
const vagoneta = (p, w, h) => {
    const { ctx } = p;
    ctx.beginPath();
    retArred(ctx, -w * 0.44, -h * 0.38, w * 0.88, h * 0.76, Math.min(w, h) * 0.12);
    encher(p, p.e.preenchimentoEscuro);
    ctx.beginPath();
    ctx.rect(-w * 0.34, -h * 0.28, w * 0.68, h * 0.56);
    encher(p, p.e.preenchimento);
    // Pedras de minério dentro
    for (const [ox, oy, or] of [[-0.14, -0.06, 0.14], [0.12, 0.06, 0.15], [0.02, -0.1, 0.11]]) {
        ctx.beginPath();
        circ(ctx, w * ox, h * oy, Math.min(w, h) * or);
        encher(p, p.e.preenchimentoEscuro);
    }
};
/** Aglomerado de cristais de caverna/mina. */
const cristal = (p, w, h) => {
    const { ctx } = p;
    const s = Math.min(w, h);
    const pontas = [
        [0, -0.44, 0.2, 0.28],
        [-0.36, 0.12, 0.18, 0.22],
        [0.34, 0.18, 0.16, 0.22],
    ];
    for (const [px, py, rw, rh] of pontas) {
        ctx.beginPath();
        ctx.moveTo(s * px, s * py);
        ctx.lineTo(s * (px * 0.3 + rw), s * (py * 0.3 + rh));
        ctx.lineTo(s * (px * 0.2 - rw), s * (py * 0.2 + rh * 0.7));
        ctx.closePath();
        encher(p, p.e.agua);
    }
};
/** Forja de ferreiro com pedra e braseiro. */
const forja = (p, w, h) => {
    const { ctx } = p;
    ctx.beginPath();
    retArred(ctx, -w * 0.46, -h * 0.44, w * 0.92, h * 0.88, Math.min(w, h) * 0.14);
    encher(p, p.e.preenchimentoEscuro);
    ctx.beginPath();
    circ(ctx, 0, 0, Math.min(w, h) * 0.26);
    ctx.fillStyle = p.e.luzFogo;
    ctx.fill();
    riscar(p, p.e.espDetalhe);
};
/** Bigorna de ferro. */
const bigorna = (p, w, h) => {
    const { ctx } = p;
    ctx.beginPath();
    ctx.moveTo(-w * 0.44, 0);
    ctx.lineTo(-w * 0.12, -h * 0.24);
    ctx.lineTo(w * 0.4, -h * 0.24);
    ctx.lineTo(w * 0.4, h * 0.24);
    ctx.lineTo(-w * 0.12, h * 0.24);
    ctx.closePath();
    encher(p, p.e.preenchimentoEscuro);
};
/** Saco amarrado de grãos ou minério. */
const saco = (p, w, h) => {
    const { ctx } = p;
    const s = Math.min(w, h);
    ctx.beginPath();
    ctx.ellipse(0, s * 0.04, s * 0.34, s * 0.3, 0, 0, Math.PI * 2);
    encher(p, p.e.preenchimento);
    ctx.beginPath();
    circ(ctx, 0, -s * 0.18, s * 0.1);
    encher(p, p.e.preenchimentoEscuro);
};
/** Caldeirão alquímico/mágico. */
const caldeirao = (p, w, h) => {
    const { ctx } = p;
    const r = Math.min(w, h) * 0.38;
    ctx.beginPath();
    circ(ctx, 0, 0, r);
    encher(p, p.e.abismo);
    ctx.beginPath();
    circ(ctx, 0, 0, r * 0.72);
    ctx.fillStyle = p.e.luzMagia;
    ctx.fill();
    riscar(p, p.e.espDetalhe);
};
/** Círculo mágico inscrito no chão (runas + estrela). */
const circulo_magico = (p, w, h) => {
    const { ctx } = p;
    const r = Math.min(w, h) * 0.46;
    ctx.beginPath();
    circ(ctx, 0, 0, r);
    ctx.fillStyle = p.e.luzMagia;
    ctx.fill();
    riscar(p, p.e.espObjeto);
    ctx.beginPath();
    circ(ctx, 0, 0, r * 0.82);
    riscar(p, p.e.espDetalhe);
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
        const a1 = -Math.PI / 2 + (i * Math.PI * 4) / 5;
        const a2 = -Math.PI / 2 + ((i + 1) * Math.PI * 4) / 5;
        linha(ctx, Math.cos(a1) * r * 0.8, Math.sin(a1) * r * 0.8, Math.cos(a2) * r * 0.8, Math.sin(a2) * r * 0.8);
    }
    riscar(p, p.e.espDetalhe);
};
/** Suporte de armadura / armas. */
const armadura = (p, w, h) => {
    const { ctx } = p;
    const s = Math.min(w, h);
    ctx.beginPath();
    retArred(ctx, -s * 0.34, -s * 0.16, s * 0.68, s * 0.32, s * 0.12);
    encher(p, p.e.preenchimentoEscuro);
    ctx.beginPath();
    circ(ctx, 0, 0, s * 0.18);
    encher(p, p.e.preenchimento);
};
/** Bote / balsa pequena de madeira com bancos. */
const balsa = (p, w, h) => {
    const { ctx } = p;
    ctx.beginPath();
    ctx.moveTo(-w * 0.46, 0);
    ctx.quadraticCurveTo(-w * 0.25, -h * 0.42, w * 0.2, -h * 0.38);
    ctx.lineTo(w * 0.46, -h * 0.24);
    ctx.lineTo(w * 0.46, h * 0.24);
    ctx.lineTo(w * 0.2, h * 0.38);
    ctx.quadraticCurveTo(-w * 0.25, h * 0.42, -w * 0.46, 0);
    ctx.closePath();
    encher(p, p.e.preenchimento);
    ctx.beginPath();
    linha(ctx, -w * 0.14, -h * 0.3, -w * 0.14, h * 0.3);
    linha(ctx, w * 0.16, -h * 0.32, w * 0.16, h * 0.32);
    riscar(p, p.e.espDetalhe);
};
const desconhecido = (p, w, h) => {
    const { ctx } = p;
    const r = Math.max(p.t * 0.18, Math.min(w, h) / 2 * 0.6);
    ctx.beginPath();
    circ(ctx, 0, 0, r);
    encher(p, p.e.preenchimento);
    const inicial = (p.tipo.trim()[0] ?? "?").toUpperCase();
    ctx.fillStyle = p.e.tinta;
    ctx.font = `bold ${Math.round(r * 1.2)}px ${p.e.fonte}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(inicial, 0, r * 0.06);
};
export const DESENHISTAS = {
    arvore, arbusto, tronco, toco, pedra, rocha, fogueira, barraca, mesa, cadeira, cama, bau, barril, caixote,
    estante, lareira, altar, sarcofago, ossos, pilar, estatua, poco, fonte, carroca, mastro, leme, canhao, escada,
    alcapao, corda, entulho, tapete, vela, plantacao, cerca, lapide, tumulo, cova,
    balcao, fogao, banco, tonel, picareta, vagoneta, cristal, forja, bigorna, saco, caldeirao, circulo_magico, armadura, balsa,
};
/** Ordem de desenho: chão primeiro (tapete, alçapão), copas por último. */
const CAMADA = { tapete: 0, circulo_magico: 0, alcapao: 0, escada: 0, plantacao: 0, cova: 0, tumulo: 1, ossos: 1, entulho: 1, mastro: 4, arvore: 5 };
/** Objetos pequenos: em escala pequena ganham tamanho mínimo (px) e traço reforçado para continuar legíveis. */
const MINIMO_PX = { lapide: 11, fogueira: 20, ossos: 18, barril: 13, cogumelos: 12, pedra: 10, caixote: 13, corda: 12 };
/** Escala (px por casa) a partir da qual nada é reforçado. */
const ESCALA_CONFORTO = 26;
export const camadaDoObjeto = (tipo) => CAMADA[tipo] ?? 2;
/** Desenha um objeto do mapa (desconhecido vira círculo com a inicial). */
export function desenharObjeto(ctx, o, t, e, sorte, extra = {}) {
    const ang = ((o.rotacao || 0) * Math.PI) / 180;
    let w = Math.max(0.1, o.tamanho?.w ?? 1) * t;
    let h = Math.max(0.1, o.tamanho?.h ?? 1) * t;
    const minimo = MINIMO_PX[o.tipo];
    let ref = 1;
    if (minimo !== undefined || o.tipo === "vela") {
        ref = Math.min(1.7, Math.max(1, ESCALA_CONFORTO / t));
        if (minimo !== undefined && Math.min(w, h) < minimo) {
            const k = minimo / Math.min(w, h);
            w *= k;
            h *= k;
        }
    }
    const so = t * 0.09;
    // sombra para baixo-direita da tela, convertida para o referencial girado
    const sx = Math.cos(-ang) * so - Math.sin(-ang) * so * 1.2;
    const sy = Math.sin(-ang) * so + Math.cos(-ang) * so * 1.2;
    const p = {
        ctx, t, e, sorte, sx, sy, tipo: o.tipo,
        v: Number.isFinite(o.variacao) ? o.variacao : 0.5,
        rnd: sorte.em(`obj:${o.id}`, Math.round(o.pos.x * 8), Math.round(o.pos.y * 8)),
        ref,
        ...(extra.alcance !== undefined ? { alcance: extra.alcance } : {}),
    };
    ctx.save();
    ctx.translate(o.pos.x * t, o.pos.y * t);
    ctx.rotate(ang);
    (DESENHISTAS[o.tipo] ?? desconhecido)(p, w, h);
    ctx.restore();
}
