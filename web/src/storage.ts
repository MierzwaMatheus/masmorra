import { CENARIOS, validarMapa, type Cenario, type Mapa, type Tamanho } from "masmorra/v2";
import type { StudioConfig } from "./urlState";

export type SavedMapEntry = {
  id: string;
  name: string;
  cenario: Cenario;
  semente: string;
  tamanho: Tamanho;
  config: StudioConfig;
  /** Snapshot do mapa quando houver edições manuais ou importação de JSON. */
  mapa?: Mapa;
  savedAt: number;
};

const RECENTS_KEY = "masmorra:recentes:v1";
const FAVORITES_KEY = "masmorra:favoritos:v1";
const MAX_RECENTS = 12;
const MAX_FAVORITES = 40;

function readList(key: string): SavedMapEntry[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedMapEntry =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.name === "string" &&
        typeof item.semente === "string" &&
        typeof item.savedAt === "number" &&
        Boolean(item.config) &&
        CENARIOS.includes(item.cenario),
    );
  } catch {
    return [];
  }
}

function writeList(key: string, items: SavedMapEntry[]): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
    return true;
  } catch {
    // Se estourar quota com snapshots grandes, tenta novamente descartando snapshots antigos de recentes
    try {
      const slim = items.map((it, idx) => (idx > 2 ? { ...it, mapa: undefined } : it));
      window.localStorage.setItem(key, JSON.stringify(slim));
      return true;
    } catch {
      return false;
    }
  }
}

export function configEntryId(config: StudioConfig, imported = false): string {
  if (imported) return `import:${config.cenario}:${config.semente}`;
  return [
    config.cenario,
    config.tamanho,
    config.semente,
    config.quantidade ?? "",
    config.andares ?? "",
    config.tema.trim(),
    config.cenario === "masmorra" ? config.secretas : "",
  ].join("|");
}

export function loadRecents(): SavedMapEntry[] {
  return readList(RECENTS_KEY);
}

export function pushRecent(entry: SavedMapEntry): SavedMapEntry[] {
  const prev = readList(RECENTS_KEY).filter((item) => item.id !== entry.id);
  const next = [entry, ...prev].slice(0, MAX_RECENTS);
  writeList(RECENTS_KEY, next);
  return next;
}

export function clearRecents(): SavedMapEntry[] {
  try {
    window.localStorage.removeItem(RECENTS_KEY);
  } catch {
    // ignore
  }
  return [];
}

export function loadFavorites(): SavedMapEntry[] {
  return readList(FAVORITES_KEY);
}

export function saveFavorite(entry: SavedMapEntry): { items: SavedMapEntry[]; ok: boolean } {
  const prev = readList(FAVORITES_KEY).filter((item) => item.id !== entry.id);
  const next = [entry, ...prev].slice(0, MAX_FAVORITES);
  const ok = writeList(FAVORITES_KEY, next);
  return { items: ok ? next : readList(FAVORITES_KEY), ok };
}

export function removeFavorite(id: string): SavedMapEntry[] {
  const next = readList(FAVORITES_KEY).filter((item) => item.id !== id);
  writeList(FAVORITES_KEY, next);
  return next;
}

export function validateImportedJson(raw: unknown): { mapa: Mapa } | { error: string } {
  if (!raw || typeof raw !== "object") {
    return { error: "JSON inválido: esperado um objeto de mapa." };
  }
  const obj = raw as Partial<Mapa>;
  if (obj.versao !== 2) {
    return { error: "Versão de mapa não suportada (esperado versao: 2)." };
  }
  if (!obj.cenario || !CENARIOS.includes(obj.cenario)) {
    return { error: `Cenário inválido: "${String(obj.cenario ?? "")}".` };
  }
  if (
    !Array.isArray(obj.terreno) ||
    !Array.isArray(obj.paredes) ||
    !Array.isArray(obj.portas) ||
    !Array.isArray(obj.areas) ||
    !Array.isArray(obj.objetos) ||
    !Array.isArray(obj.luzes)
  ) {
    return { error: "Estrutura incompleta: faltam campos obrigatórios do mapa." };
  }

  const mapa = obj as Mapa;
  const erros = validarMapa(mapa);
  if (erros.length > 0) {
    return { error: `Mapa inválido: ${erros.slice(0, 3).join("; ")}` };
  }

  if (mapa.andares !== undefined) {
    if (!Array.isArray(mapa.andares)) {
      return { error: "Campo andares inválido." };
    }
    for (const andar of mapa.andares) {
      if (!andar || typeof andar !== "object" || !andar.mapa) {
        return { error: "Andar malformado no arquivo JSON." };
      }
      const errAndar = validarMapa(andar.mapa);
      if (errAndar.length > 0) {
        return { error: `Andar ${andar.rotulo ?? andar.nivel} inválido: ${errAndar.slice(0, 2).join("; ")}` };
      }
    }
  }

  return { mapa };
}
