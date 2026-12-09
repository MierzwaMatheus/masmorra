import type { Area, Borda, Luz, Mapa, Objeto, Porta, Pos } from "masmorra/v2";

export function leafAreaAt(mapa: Mapa, pos: Pos): Area | null {
  const matches = mapa.areas.filter((a) => a.casas.some((c) => c.x === pos.x && c.y === pos.y));
  if (matches.length === 0) return null;
  return matches.find((a) => !matches.some((other) => other.pai === a.id)) ?? matches[0] ?? null;
}

export function nearestEdgeAt(mapa: Mapa, fx: number, fy: number): Borda | null {
  const cx = Math.floor(fx);
  const cy = Math.floor(fy);
  const candidates: { borda: Borda; dist: number }[] = [
    { borda: { x: cx, y: cy, lado: "n" }, dist: Math.abs(fy - cy) },
    { borda: { x: cx, y: cy + 1, lado: "n" }, dist: Math.abs(fy - (cy + 1)) },
    { borda: { x: cx, y: cy, lado: "o" }, dist: Math.abs(fx - cx) },
    { borda: { x: cx + 1, y: cy, lado: "o" }, dist: Math.abs(fx - (cx + 1)) },
  ];
  candidates.sort((a, b) => a.dist - b.dist);
  const best = candidates[0]?.borda;
  if (!best) return null;
  if (best.x < 0 || best.y < 0 || best.x > mapa.largura || best.y > mapa.altura) return null;
  if (best.lado === "n" && best.x >= mapa.largura) return null;
  if (best.lado === "o" && best.y >= mapa.altura) return null;
  return best;
}

export function doorAtEdge(mapa: Mapa, borda: Borda): Porta | null {
  return (
    mapa.portas.find(
      (p) => p.borda.x === borda.x && p.borda.y === borda.y && p.borda.lado === borda.lado,
    ) ?? null
  );
}

export function wallAtEdge(mapa: Mapa, borda: Borda): boolean {
  return mapa.paredes.some(
    (b) => b.x === borda.x && b.y === borda.y && b.lado === borda.lado,
  );
}

export function objectNearPoint(mapa: Mapa, fx: number, fy: number): Objeto | null {
  let best: Objeto | null = null;
  let bestDist = 0.75 * 0.75;
  for (const obj of mapa.objetos) {
    const dx = obj.pos.x - fx;
    const dy = obj.pos.y - fy;
    const d2 = dx * dx + dy * dy;
    if (d2 <= bestDist) {
      bestDist = d2;
      best = obj;
    }
  }
  return best;
}

export function lightNearPoint(mapa: Mapa, fx: number, fy: number): { index: number; luz: Luz } | null {
  let best: { index: number; luz: Luz } | null = null;
  let bestDist = 0.75 * 0.75;
  mapa.luzes.forEach((luz, index) => {
    const dx = luz.pos.x - fx;
    const dy = luz.pos.y - fy;
    const d2 = dx * dx + dy * dy;
    if (d2 <= bestDist) {
      bestDist = d2;
      best = { index, luz };
    }
  });
  return best;
}

/** Lista de áreas exibíveis na DM Key (mesma ordem e filtro do `desenharMapa`). */
export function displayAreas(mapa: Mapa): { area: Area; numero: number }[] {
  const agrupadoras = new Set<string>();
  const porCasa = new Map<string, Area[]>();
  for (const a of mapa.areas) {
    for (const p of a.casas) {
      const k = `${p.x},${p.y}`;
      const arr = porCasa.get(k) ?? [];
      arr.push(a);
      porCasa.set(k, arr);
    }
  }
  for (const lista of porCasa.values()) {
    for (const a of lista) {
      if (a.pai && lista.some((o) => o.id === a.pai)) agrupadoras.add(a.pai);
    }
  }
  return mapa.areas
    .filter((a) => !agrupadoras.has(a.id))
    .map((area, idx) => ({ area, numero: idx + 1 }));
}

export function areaCenter(area: Area): { x: number; y: number } | null {
  if (!area.casas.length) return null;
  const cx = area.casas.reduce((s, p) => s + p.x + 0.5, 0) / area.casas.length;
  const cy = area.casas.reduce((s, p) => s + p.y + 0.5, 0) / area.casas.length;
  const tx = Math.floor(cx);
  const ty = Math.floor(cy);
  if (area.casas.some((p) => p.x === tx && p.y === ty)) return { x: cx, y: cy };
  let melhor = area.casas[0]!;
  let melhorD = Infinity;
  for (const p of area.casas) {
    const d = (p.x + 0.5 - cx) ** 2 + (p.y + 0.5 - cy) ** 2;
    if (d < melhorD) {
      melhorD = d;
      melhor = p;
    }
  }
  return { x: melhor.x + 0.5, y: melhor.y + 0.5 };
}
