import type { Area, Borda, Mapa, Objeto, Porta, Pos } from "masmorra/v2";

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
  if (best.lado === "n" && (best.x >= mapa.largura || best.y >= mapa.altura)) return null;
  if (best.lado === "o" && (best.x >= mapa.largura || best.y >= mapa.altura)) return null;
  return best;
}

export function doorAtEdge(mapa: Mapa, borda: Borda): Porta | null {
  return (
    mapa.portas.find(
      (p) => p.borda.x === borda.x && p.borda.y === borda.y && p.borda.lado === borda.lado,
    ) ?? null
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
