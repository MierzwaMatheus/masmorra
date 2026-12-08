// Preview de depuração dos cenários construídos da v2 (não é o desenho final).
import { validarMinimo } from "../dist/v2/cenarios/_construcao.js";

const MODULOS = { casa: "gerarCasa", vila: "gerarVila", cidade: "gerarCidade", navio: "gerarNavio" };
const $ = id => document.getElementById(id);

const COR_TERRENO = { "#": "#3b4048", ".": "#e9dfc7", "=": "#c9b48d", "~": "#8fb3c9", W: "#3d6f99", C: "#111", D: "#b9a27a" };
const COR_AREA = { comodo: "rgba(255,240,200,0.55)", rua: "rgba(150,120,80,0.15)", praca: "rgba(120,170,110,0.25)", conves: "rgba(200,160,100,0.35)", cabine: "rgba(255,230,180,0.55)", patio: "rgba(110,160,90,0.25)" };
const ROTULO = { canhao: "Cn", cama: "Cm", cadeira: "", caixote: "Cx", corda: "Co", carroca: "Ca", barril: "b", bau: "Ba", banco: "Bn", bancada: "Bc", balcao: "Bl", barraca: "Br", estante: "E", estatua: "Et", escada: "Es", mesa: "M", lareira: "L", fogao: "Fg", forja: "Fj", arvore: "", arbusto: "", alcapao: "Al", leme: "Le", mastro: "Ma", torre: "T", poco: "P", fonte: "Fo", lenha: "Ln", saco: "S", altar: "Al", bigorna: "Bg", gurupes: "" };
const COR_OBJ = { arvore: "#3f7a3a", arbusto: "#6a9c4f", poco: "#6b7b8c", fonte: "#5c8fb8", carroca: "#8a5a2b", torre: "#555", mastro: "#5a3a1a", canhao: "#222", leme: "#7a4a1a", lareira: "#b5462a", fogao: "#a0522d", forja: "#c0392b" };

async function gerar() {
  const cenario = $("cenario").value;
  const op = { cenario, semente: $("semente").value, tamanho: $("tamanho").value };
  if ($("tema").value) op.tema = $("tema").value;
  if ($("quantidade").value) op.quantidade = Number($("quantidade").value);
  try {
    const mod = await import(`../dist/v2/cenarios/${cenario}.js`);
    const m = mod[MODULOS[cenario]](op);
    const erros = validarMinimo(m);
    const folhas = m.areas.filter(a => !m.areas.some(b => b.pai === a.id));
    $("info").textContent = `${m.largura}×${m.altura} · áreas ${m.areas.length} (folhas ${folhas.length}) · portas ${m.portas.length} · paredes ${m.paredes.length} · objetos ${m.objetos.length} · luzes ${m.luzes.length}\nviolações: ${erros.length}${erros.length ? "\n" + erros.slice(0, 10).join("\n") : ""}`;
    desenhar(m);
  } catch (e) {
    $("info").textContent = "ERRO: " + (e?.stack ?? e);
    console.error(e);
  }
}

function desenhar(m) {
  const t = Math.max(6, Math.min(22, Math.floor(Math.min((innerWidth - 40) / m.largura, 1000 / m.altura))));
  const cv = $("tela");
  cv.width = m.largura * t;
  cv.height = m.altura * t;
  const g = cv.getContext("2d");
  const mar = m.cenario === "navio";
  for (let y = 0; y < m.altura; y++) for (let x = 0; x < m.largura; x++) {
    const ch = m.terreno[y][x];
    g.fillStyle = ch === "#" && mar ? "#4a7392" : COR_TERRENO[ch] ?? "#f0f";
    g.fillRect(x * t, y * t, t, t);
  }
  const maes = new Set(m.areas.map(a => a.pai).filter(Boolean));
  for (const a of m.areas) {
    if (maes.has(a.id)) continue;
    g.fillStyle = COR_AREA[a.tipo] ?? "rgba(255,255,255,0.2)";
    for (const p of a.casas) g.fillRect(p.x * t, p.y * t, t, t);
  }
  // grade leve
  g.strokeStyle = "rgba(0,0,0,0.08)";
  g.lineWidth = 1;
  g.beginPath();
  for (let x = 0; x <= m.largura; x++) { g.moveTo(x * t, 0); g.lineTo(x * t, m.altura * t); }
  for (let y = 0; y <= m.altura; y++) { g.moveTo(0, y * t); g.lineTo(m.largura * t, y * t); }
  g.stroke();
  // luzes
  for (const l of m.luzes) {
    const gr = g.createRadialGradient(l.pos.x * t, l.pos.y * t, 0, l.pos.x * t, l.pos.y * t, l.raio * t);
    gr.addColorStop(0, l.cor === "magia" ? "rgba(120,140,255,0.45)" : "rgba(255,170,60,0.45)");
    gr.addColorStop(1, "rgba(255,170,60,0)");
    g.fillStyle = gr;
    g.fillRect((l.pos.x - l.raio) * t, (l.pos.y - l.raio) * t, l.raio * 2 * t, l.raio * 2 * t);
  }
  // contorno das áreas mãe (tracejado)
  g.setLineDash([4, 3]);
  g.strokeStyle = "rgba(160,40,160,0.7)";
  g.lineWidth = 1.5;
  for (const a of m.areas) if (maes.has(a.id)) contorno(g, a.casas, t);
  g.setLineDash([]);
  // objetos
  for (const o of m.objetos) {
    g.save();
    g.translate(o.pos.x * t, o.pos.y * t);
    g.rotate((o.rotacao * Math.PI) / 180);
    g.fillStyle = COR_OBJ[o.tipo] ?? "#9a7b4f";
    g.strokeStyle = "#222";
    g.lineWidth = 1;
    const w = o.tamanho.w * t, h = o.tamanho.h * t;
    const redondo = ["arvore", "arbusto", "poco", "fonte", "barril", "mastro", "torre", "pilar"].includes(o.tipo);
    g.beginPath();
    if (redondo) g.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
    else g.rect(-w / 2, -h / 2, w, h);
    g.fill();
    g.stroke();
    // marca de "frente" (lado +y antes da rotação)
    if (!redondo && w > 4) { g.fillStyle = "rgba(0,0,0,0.5)"; g.fillRect(-w / 2, -h / 2, w, Math.max(1, h * 0.15)); }
    g.rotate((-o.rotacao * Math.PI) / 180);
    g.fillStyle = "#fff";
    g.font = `${Math.max(7, t * 0.45)}px sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(ROTULO[o.tipo] ?? o.tipo.slice(0, 2), 0, 0);
    g.restore();
  }
  // paredes
  g.strokeStyle = "#111";
  g.lineWidth = Math.max(2, t * 0.22);
  g.lineCap = "square";
  g.beginPath();
  for (const b of m.paredes) {
    if (b.lado === "n") { g.moveTo(b.x * t, b.y * t); g.lineTo((b.x + 1) * t, b.y * t); }
    else { g.moveTo(b.x * t, b.y * t); g.lineTo(b.x * t, (b.y + 1) * t); }
  }
  g.stroke();
  // portas
  for (const p of m.portas) {
    const b = p.borda;
    g.fillStyle = p.tipo === "portao" ? "#c0392b" : p.tipo === "arco" ? "#2980b9" : "#8b5a2b";
    const e = Math.max(3, t * 0.3), c = t * 0.8;
    if (b.lado === "n") g.fillRect(b.x * t + (t - c) / 2, b.y * t - e / 2, c, e);
    else g.fillRect(b.x * t - e / 2, b.y * t + (t - c) / 2, e, c);
  }
  if ($("rotulos").checked) {
    g.font = `${Math.max(9, t * 0.6)}px sans-serif`;
    g.textAlign = "center";
    for (const a of m.areas) {
      if (maes.has(a.id) || a.casas.length === 0) continue;
      const cx = a.casas.reduce((s, p) => s + p.x, 0) / a.casas.length + 0.5;
      const cy = a.casas.reduce((s, p) => s + p.y, 0) / a.casas.length + 0.5;
      g.fillStyle = "rgba(0,0,0,0.75)";
      g.fillText(a.nome, cx * t, cy * t);
    }
  }
}

function contorno(g, casas, t) {
  const s = new Set(casas.map(p => `${p.x},${p.y}`));
  g.beginPath();
  for (const p of casas) {
    const x = p.x * t, y = p.y * t;
    if (!s.has(`${p.x},${p.y - 1}`)) { g.moveTo(x, y); g.lineTo(x + t, y); }
    if (!s.has(`${p.x},${p.y + 1}`)) { g.moveTo(x, y + t); g.lineTo(x + t, y + t); }
    if (!s.has(`${p.x - 1},${p.y}`)) { g.moveTo(x, y); g.lineTo(x, y + t); }
    if (!s.has(`${p.x + 1},${p.y}`)) { g.moveTo(x + t, y); g.lineTo(x + t, y + t); }
  }
  g.stroke();
}

const params = new URLSearchParams(location.search);
for (const k of ["cenario", "semente", "tamanho", "tema", "quantidade"]) if (params.has(k)) $(k).value = params.get(k);
$("gerar").onclick = gerar;
$("proxima").onclick = () => {
  const s = $("semente").value, m = s.match(/^(.*?)(\d+)$/);
  $("semente").value = m ? m[1] + (Number(m[2]) + 1) : s + "1";
  gerar();
};
for (const id of ["cenario", "tamanho"]) $(id).onchange = gerar;
gerar();
