import {
  Anchor,
  Beer,
  Building2,
  Castle,
  ChevronDown,
  ChevronUp,
  Compass,
  Cross,
  Dices,
  Droplets,
  Flame,
  Home,
  Landmark,
  Mountain,
  PenLine,
  Pickaxe,
  Shield,
  Star,
  Sun,
  Swords,
  Tent,
  TowerControl,
  Trash2,
  Trees,
  Upload,
  Warehouse,
  Waves,
} from "lucide-react";
import { CENARIOS, CENARIOS_MULTI_ANDAR, limitesQuantidade, type Area, type Cenario, type Mapa, type Tamanho } from "masmorra/v2";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { displayAreas } from "../canvasInteraction";
import { I18N, SCENARIO_GROUPS, type Lang, type ScenarioGroup } from "../i18n";
import type { SavedMapEntry } from "../storage";
import type { StudioConfig, StyleId } from "../urlState";

const SCENARIO_ICONS: Record<Cenario, ReactNode> = {
  masmorra: <Castle size={14} strokeWidth={1.75} />,
  caverna: <Mountain size={14} strokeWidth={1.75} />,
  floresta: <Trees size={14} strokeWidth={1.75} />,
  casa: <Home size={14} strokeWidth={1.75} />,
  vila: <Warehouse size={14} strokeWidth={1.75} />,
  cidade: <Building2 size={14} strokeWidth={1.75} />,
  navio: <Anchor size={14} strokeWidth={1.75} />,
  cemiterio: <Cross size={14} strokeWidth={1.75} />,
  estrada: <Compass size={14} strokeWidth={1.75} />,
  acampamento: <Tent size={14} strokeWidth={1.75} />,
  ruinas: <Landmark size={14} strokeWidth={1.75} />,
  templo: <Flame size={14} strokeWidth={1.75} />,
  taverna: <Beer size={14} strokeWidth={1.75} />,
  torre: <TowerControl size={14} strokeWidth={1.75} />,
  pantano: <Droplets size={14} strokeWidth={1.75} />,
  costa: <Waves size={14} strokeWidth={1.75} />,
  deserto: <Sun size={14} strokeWidth={1.75} />,
  oasis: <Trees size={14} strokeWidth={1.75} />,
  desfiladeiro: <Mountain size={14} strokeWidth={1.75} />,
  mina: <Pickaxe size={14} strokeWidth={1.75} />,
  esgoto: <Droplets size={14} strokeWidth={1.75} />,
  forte: <Shield size={14} strokeWidth={1.75} />,
  arena: <Swords size={14} strokeWidth={1.75} />,
};

const SIZES: Tamanho[] = ["pequeno", "medio", "grande"];
const GROUPS: ScenarioGroup[] = ["all", "structures", "wild", "underground"];

type DrawerTab = "generate" | "areas" | "saved";

type Props = {
  lang: Lang;
  config: StudioConfig;
  mapa: Mapa;
  onChange: (patch: Partial<StudioConfig>) => void;
  onReroll: () => void;
  onFocusArea: (area: Area) => void;
  onHoverArea: (areaId: string | null) => void;
  onRenameArea: (area: Area) => void;
  favorites: SavedMapEntry[];
  recents: SavedMapEntry[];
  isCurrentFavorite: boolean;
  onToggleFavorite: () => void;
  onOpenSaved: (entry: SavedMapEntry) => void;
  onRemoveFavorite: (id: string) => void;
  onClearRecents: () => void;
  onImportJsonClick: () => void;
};

export function DraftingDrawer({
  lang,
  config,
  mapa,
  onChange,
  onReroll,
  onFocusArea,
  onHoverArea,
  onRenameArea,
  favorites,
  recents,
  isCurrentFavorite,
  onToggleFavorite,
  onOpenSaved,
  onRemoveFavorite,
  onClearRecents,
  onImportJsonClick,
}: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const [tab, setTab] = useState<DrawerTab>("generate");
  const [group, setGroup] = useState<ScenarioGroup>("all");
  const [qtyDraft, setQtyDraft] = useState<string>(config.quantidade !== undefined ? String(config.quantidade) : "");
  const t = I18N[lang];
  const areaList = useMemo(() => displayAreas(mapa), [mapa]);

  const visibleScenarios =
    group === "all" ? CENARIOS : CENARIOS.filter((c) => SCENARIO_GROUPS[c] === group);
  const qtyLimits = limitesQuantidade(config.cenario, config.tamanho);

  useEffect(() => {
    setQtyDraft(config.quantidade !== undefined ? String(config.quantidade) : "");
  }, [config.quantidade, config.cenario, config.tamanho]);

  const commitQuantity = (raw: string) => {
    if (!qtyLimits) return;
    const v = raw.trim();
    if (!v) {
      setQtyDraft("");
      onChange({ quantidade: undefined });
      return;
    }
    const n = Math.round(Number(v));
    if (!Number.isFinite(n)) {
      setQtyDraft(config.quantidade !== undefined ? String(config.quantidade) : "");
      return;
    }
    const clamped = Math.max(qtyLimits.min, Math.min(qtyLimits.max, n));
    setQtyDraft(String(clamped));
    onChange({ quantidade: clamped });
  };

  return (
    <aside className="paper-card drafting-drawer" aria-label={t.scenario}>
      <div className="drawer-header">
        <span className="drawer-stats">
          {mapa.largura}×{mapa.altura} {t.statsSize} · {mapa.areas.length} {t.statsAreas}
        </span>
        <button
          type="button"
          className="btn btn-icon"
          onClick={() => setCollapsed((v) => !v)}
          aria-expanded={!collapsed}
          title={collapsed ? t.drawerOpen : t.drawerClose}
        >
          {collapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
        </button>
      </div>

      {!collapsed && (
        <>
          <div className="drawer-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "generate"}
              className={`sheet-tab ${tab === "generate" ? "active" : ""}`}
              onClick={() => setTab("generate")}
            >
              {t.tabGenerate}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "areas"}
              className={`sheet-tab ${tab === "areas" ? "active" : ""}`}
              onClick={() => setTab("areas")}
            >
              {t.tabAreas} ({areaList.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "saved"}
              className={`sheet-tab ${tab === "saved" ? "active" : ""}`}
              onClick={() => setTab("saved")}
            >
              {t.tabSaved}
            </button>
          </div>

          <div className="drawer-body">
            {tab === "generate" && (
              <>
                <div className="field-group">
              <span className="field-label">{t.seed}</span>
              <div className="seed-row">
                <input
                  className="input input-mono"
                  value={config.semente}
                  maxLength={64}
                  onChange={(e) => onChange({ semente: e.target.value })}
                  aria-label={t.seed}
                />
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={onReroll}
                  title={t.reroll}
                >
                  <Dices size={15} />
                  {t.reroll}
                </button>
              </div>
            </div>

            <div className="field-group">
              <span className="field-label">{t.scenario}</span>
              <div className="cat-pills">
                {GROUPS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    className={`cat-pill ${group === g ? "active" : ""}`}
                    onClick={() => setGroup(g)}
                  >
                    {t.scenarioGroups[g]}
                  </button>
                ))}
              </div>
              <div className="scenario-grid scenario-grid-scroll">
                {visibleScenarios.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`scenario-pill ${config.cenario === c ? "active" : ""}`}
                    onClick={() => onChange({ cenario: c })}
                  >
                    {SCENARIO_ICONS[c]}
                    <span>{t.scenarios[c]}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="field-group">
              <span className="field-label">{t.size}</span>
              <div className="segmented">
                {SIZES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`segmented-btn ${config.tamanho === s ? "active" : ""}`}
                    onClick={() => onChange({ tamanho: s })}
                  >
                    {t.sizes[s]}
                  </button>
                ))}
              </div>
            </div>

            <div className="two-col">
              {CENARIOS_MULTI_ANDAR.includes(config.cenario) && (
                <div className="field-group">
                  <label className="field-label" htmlFor="floors-input">
                    {t.floors}
                  </label>
                  <input
                    id="floors-input"
                    type="number"
                    min={1}
                    max={config.cenario === "navio" ? 4 : config.cenario === "torre" ? 8 : 6}
                    placeholder={
                      config.cenario === "torre"
                        ? "3"
                        : config.cenario === "masmorra"
                          ? "1"
                          : "2"
                    }
                    className="input"
                    value={config.andares ?? ""}
                    onChange={(e) => {
                      const v = e.target.value.trim();
                      if (!v) return onChange({ andares: undefined });
                      const n = Number(v);
                      if (Number.isInteger(n) && n >= 1 && n <= 8) onChange({ andares: n });
                    }}
                  />
                </div>
              )}

              {qtyLimits && (
                <div className="field-group">
                  <label className="field-label" htmlFor="qty-input">
                    {t.quantity} ({qtyLimits.min}–{qtyLimits.max})
                  </label>
                  <input
                    id="qty-input"
                    type="number"
                    min={qtyLimits.min}
                    max={qtyLimits.max}
                    placeholder={`${t.auto} (${qtyLimits.min}–${qtyLimits.max})`}
                    className="input"
                    value={qtyDraft}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setQtyDraft(raw);
                      const v = raw.trim();
                      if (!v) {
                        onChange({ quantidade: undefined });
                        return;
                      }
                      const n = Math.round(Number(v));
                      if (!Number.isFinite(n)) return;
                      if (n > qtyLimits.max) {
                        setQtyDraft(String(qtyLimits.max));
                        onChange({ quantidade: qtyLimits.max });
                      } else if (n >= qtyLimits.min) {
                        onChange({ quantidade: n });
                      } else if (n <= 0 || qtyLimits.max < 10) {
                        setQtyDraft(String(qtyLimits.min));
                        onChange({ quantidade: qtyLimits.min });
                      }
                    }}
                    onBlur={(e) => commitQuantity(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commitQuantity(qtyDraft);
                    }}
                  />
                </div>
              )}

              {config.cenario === "masmorra" && (
                <div className="field-group">
                  <label className="field-label" htmlFor="sec-input">
                    {t.secrets}
                  </label>
                  <input
                    id="sec-input"
                    type="number"
                    min={0}
                    max={10}
                    className="input"
                    value={config.secretas}
                    onChange={(e) => {
                      const n = Math.max(0, Math.min(10, Number(e.target.value) || 0));
                      onChange({ secretas: n });
                    }}
                  />
                </div>
              )}
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="theme-input">
                {t.theme}
              </label>
              <input
                id="theme-input"
                className="input"
                value={config.tema}
                maxLength={80}
                placeholder={t.themePlaceholder}
                onChange={(e) => onChange({ tema: e.target.value })}
              />
            </div>

            <div className="field-group">
              <span className="field-label">{t.style}</span>
              <div className="segmented" style={{ gridTemplateColumns: "1fr 1fr" }}>
                {(["caderno", "noturno"] as StyleId[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`segmented-btn ${config.estilo === st ? "active" : ""}`}
                    onClick={() => onChange({ estilo: st })}
                  >
                    {st === "caderno" ? t.styleNotebook : t.styleNocturnal}
                  </button>
                ))}
              </div>
            </div>

            <div className="toggle-row">
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={config.grade}
                  onChange={(e) => onChange({ grade: e.target.checked })}
                />
                {t.grid}
              </label>
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={config.mostrarAreas}
                  onChange={(e) => onChange({ mostrarAreas: e.target.checked })}
                />
                {t.showAreas}
              </label>
              {config.cenario === "masmorra" && (
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={config.mostrarSecretas}
                    onChange={(e) => onChange({ mostrarSecretas: e.target.checked })}
                  />
                  {t.showSecrets}
                </label>
              )}
            </div>
              </>
            )}

            {tab === "areas" && (
              <div className="drawer-panel-stack">
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={config.mostrarAreas}
                    onChange={(e) => onChange({ mostrarAreas: e.target.checked })}
                  />
                  {t.showAreas}
                </label>
                <span className="palette-hint">{t.areasHint}</span>
                {areaList.length === 0 ? (
                  <p className="empty-note">{t.noAreas}</p>
                ) : (
                  <ul className="area-list" onMouseLeave={() => onHoverArea(null)}>
                    {areaList.map(({ area, numero }) => (
                      <li
                        key={area.id}
                        className="area-list-item"
                        onMouseEnter={() => onHoverArea(area.id)}
                      >
                        <button
                          type="button"
                          className="area-focus-btn"
                          onClick={() => onFocusArea(area)}
                        >
                          <span className="area-num">{numero}</span>
                          <span className="area-name">{area.nome}</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-icon area-rename-btn"
                          onClick={() => onRenameArea(area)}
                          title={t.toolRename}
                          aria-label={`${t.toolRename} ${area.nome}`}
                        >
                          <PenLine size={13} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {tab === "saved" && (
              <div className="drawer-panel-stack">
                <div className="two-col">
                  <button
                    type="button"
                    className={`btn ${isCurrentFavorite ? "btn-primary" : ""}`}
                    onClick={onToggleFavorite}
                  >
                    <Star size={14} fill={isCurrentFavorite ? "currentColor" : "none"} />
                    <span>{isCurrentFavorite ? t.favoriteRemove : t.favoriteAdd}</span>
                  </button>
                  <button type="button" className="btn" onClick={onImportJsonClick}>
                    <Upload size={14} />
                    <span>{t.importJson}</span>
                  </button>
                </div>

                <div className="field-group">
                  <span className="field-label">{t.favoritesTitle} ({favorites.length})</span>
                  {favorites.length === 0 ? (
                    <p className="empty-note">{t.noFavorites}</p>
                  ) : (
                    <ul className="saved-list">
                      {favorites.map((item) => (
                        <li key={item.id} className="saved-item">
                          <button
                            type="button"
                            className="saved-open-btn"
                            onClick={() => onOpenSaved(item)}
                          >
                            <span className="saved-title">{item.name}</span>
                            <span className="saved-meta">
                              {t.scenarios[item.cenario]} · {t.sizes[item.tamanho]}
                              {item.mapa ? ` · ${t.editedTag}` : ""}
                            </span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-icon"
                            onClick={() => onRemoveFavorite(item.id)}
                            title={t.favoriteRemove}
                            aria-label={t.favoriteRemove}
                          >
                            <Trash2 size={13} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="field-group">
                  <div className="saved-section-head">
                    <span className="field-label">{t.recentsTitle} ({recents.length})</span>
                    {recents.length > 0 && (
                      <button type="button" className="link-btn" onClick={onClearRecents}>
                        {t.clearRecents}
                      </button>
                    )}
                  </div>
                  {recents.length === 0 ? (
                    <p className="empty-note">{t.noRecents}</p>
                  ) : (
                    <ul className="saved-list">
                      {recents.map((item) => (
                        <li key={item.id} className="saved-item">
                          <button
                            type="button"
                            className="saved-open-btn"
                            onClick={() => onOpenSaved(item)}
                          >
                            <span className="saved-title">{item.name}</span>
                            <span className="saved-meta">
                              {t.scenarios[item.cenario]} · {t.sizes[item.tamanho]}
                              {item.mapa ? ` · ${t.editedTag}` : ""}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="drawer-footer">
            <span>masmorra v2</span>
            <span>{t.licenseNote}</span>
          </div>
        </>
      )}
    </aside>
  );
}
