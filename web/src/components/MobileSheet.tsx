import {
  ChevronDown,
  ChevronUp,
  Copy,
  Dices,
  Download,
  FileJson,
  RotateCcw,
  RotateCw,
  Undo2,
  Upload,
} from "lucide-react";
import { CENARIOS, CENARIOS_MULTI_ANDAR, type Luz, type Porta, type Tamanho, type Terreno } from "masmorra/v2";
import { useState } from "react";
import { DOOR_TYPES, I18N, LIGHT_COLORS, LIGHT_RADII, OBJECT_CATALOG, TERRAIN_TYPES, type Lang } from "../i18n";
import type { StudioConfig, StyleId } from "../urlState";
import type { EditTool } from "./MapViewport";
import { getDoorThumb, getObjectThumb, getTerrainThumb } from "./PreviewSwatches";

type Tab = "generate" | "edit" | "export";

const SIZES: Tamanho[] = ["pequeno", "medio", "grande"];

type Props = {
  lang: Lang;
  config: StudioConfig;
  onChange: (patch: Partial<StudioConfig>) => void;
  onReroll: () => void;
  tool: EditTool;
  onToolChange: (tool: EditTool) => void;
  objectType: string;
  onObjectTypeChange: (value: string) => void;
  objectRotation: number;
  onRotateObject: () => void;
  terrainType: Terreno;
  onTerrainTypeChange: (value: Terreno) => void;
  doorType: Porta["tipo"];
  onDoorTypeChange: (value: Porta["tipo"]) => void;
  lightColor: Luz["cor"];
  onLightColorChange: (value: Luz["cor"]) => void;
  lightRadius: number;
  onLightRadiusChange: (value: number) => void;
  canUndo: boolean;
  onUndo: () => void;
  onResetEdits: () => void;
  onCopyLink: () => void;
  onDownloadPng: () => void;
  onDownloadJson: () => void;
  onImportJsonClick: () => void;
};

export function MobileSheet({
  lang,
  config,
  onChange,
  onReroll,
  tool,
  onToolChange,
  objectType,
  onObjectTypeChange,
  objectRotation,
  onRotateObject,
  terrainType,
  onTerrainTypeChange,
  doorType,
  onDoorTypeChange,
  lightColor,
  onLightColorChange,
  lightRadius,
  onLightRadiusChange,
  canUndo,
  onUndo,
  onResetEdits,
  onCopyLink,
  onDownloadPng,
  onDownloadJson,
  onImportJsonClick,
}: Props) {
  const [expanded, setExpanded] = useState(true);
  const [tab, setTab] = useState<Tab>("generate");
  const t = I18N[lang];

  return (
    <section className="paper-card mobile-sheet" aria-label={t.scenario}>
      <div className="sheet-handle-row">
        <input
          className="input input-mono"
          value={config.semente}
          maxLength={64}
          onChange={(e) => onChange({ semente: e.target.value })}
          aria-label={t.seed}
        />
        <button type="button" className="btn btn-primary" onClick={onReroll}>
          <Dices size={15} />
          {t.reroll}
        </button>
        <button
          type="button"
          className="btn btn-icon"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          title={expanded ? t.drawerClose : t.drawerOpen}
        >
          {expanded ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
        </button>
      </div>

      {expanded && (
        <>
          <div className="sheet-tabs" role="tablist">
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
              aria-selected={tab === "edit"}
              className={`sheet-tab ${tab === "edit" ? "active" : ""}`}
              onClick={() => setTab("edit")}
            >
              {t.tabEdit}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "export"}
              className={`sheet-tab ${tab === "export" ? "active" : ""}`}
              onClick={() => setTab("export")}
            >
              {t.tabExport}
            </button>
          </div>

          <div className="sheet-content">
            {tab === "generate" && (
              <>
                <div className="scenario-scroll">
                  {CENARIOS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`scenario-pill ${config.cenario === c ? "active" : ""}`}
                      onClick={() => onChange({ cenario: c })}
                    >
                      {t.scenarios[c]}
                    </button>
                  ))}
                </div>

                <div className="two-col">
                  <div className="segmented">
                    {SIZES.map((s) => (
                      <button
                        key={s}
                        type="button"
                        className={`segmented-btn ${config.tamanho === s ? "active" : ""}`}
                        onClick={() => onChange({ tamanho: s })}
                      >
                        {t.sizeShort[s]}
                      </button>
                    ))}
                  </div>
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

                <div className="two-col">
                  <input
                    className="input"
                    value={config.tema}
                    placeholder={t.themePlaceholder}
                    onChange={(e) => onChange({ tema: e.target.value })}
                  />
                  {CENARIOS_MULTI_ANDAR.includes(config.cenario) && (
                    <input
                      type="number"
                      min={1}
                      max={config.cenario === "navio" ? 4 : config.cenario === "torre" ? 8 : 6}
                      placeholder={`${t.floors} (≥1)`}
                      className="input"
                      value={config.andares ?? ""}
                      onChange={(e) => {
                        const v = e.target.value.trim();
                        if (!v) return onChange({ andares: undefined });
                        const n = Number(v);
                        if (Number.isInteger(n) && n >= 1 && n <= 8) onChange({ andares: n });
                      }}
                    />
                  )}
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
                </div>
              </>
            )}

            {tab === "edit" && (
              <>
                <div className="scenario-scroll">
                  {(["pan", "rename", "object", "terrain", "door", "wall", "light"] as EditTool[]).map((item) => (
                    <button
                      key={item}
                      type="button"
                      className={`scenario-pill ${tool === item ? "active" : ""}`}
                      onClick={() => onToolChange(item)}
                    >
                      {item === "pan"
                        ? t.toolPan
                        : item === "rename"
                          ? t.toolRename
                          : item === "object"
                            ? t.toolObject
                            : item === "terrain"
                              ? t.toolTerrain
                              : item === "door"
                                ? t.toolDoor
                                : item === "wall"
                                  ? t.toolWall
                                  : t.toolLight}
                    </button>
                  ))}
                  {tool === "object" && (
                    <button type="button" className="btn" onClick={onRotateObject}>
                      <RotateCw size={14} />
                      {objectRotation}°
                    </button>
                  )}
                </div>

                {tool === "object" && (
                  <div className="swatch-row">
                    {OBJECT_CATALOG.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`swatch-btn ${objectType === item.id ? "active" : ""}`}
                        onClick={() => onObjectTypeChange(item.id)}
                      >
                        <img
                          src={getObjectThumb(item.id, config.estilo, objectRotation)}
                          alt=""
                          className="swatch-thumb"
                        />
                        <span className="swatch-label">{t.objects[item.id] ?? item.id}</span>
                      </button>
                    ))}
                  </div>
                )}

                {tool === "terrain" && (
                  <div className="swatch-row">
                    {TERRAIN_TYPES.map((ter) => (
                      <button
                        key={ter}
                        type="button"
                        className={`swatch-btn ${terrainType === ter ? "active" : ""}`}
                        onClick={() => onTerrainTypeChange(ter)}
                      >
                        <img src={getTerrainThumb(ter, config.estilo)} alt="" className="swatch-thumb" />
                        <span className="swatch-label">{t.terrains[ter]}</span>
                      </button>
                    ))}
                  </div>
                )}

                {tool === "door" && (
                  <div className="swatch-row">
                    {DOOR_TYPES.map((d) => (
                      <button
                        key={d}
                        type="button"
                        className={`swatch-btn ${doorType === d ? "active" : ""}`}
                        onClick={() => onDoorTypeChange(d)}
                      >
                        <img src={getDoorThumb(d, config.estilo)} alt="" className="swatch-thumb swatch-thumb-wide" />
                        <span className="swatch-label">{t.doors[d]}</span>
                      </button>
                    ))}
                  </div>
                )}

                {tool === "light" && (
                  <div className="palette-top-row">
                    <div className="cat-pills">
                      {LIGHT_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          className={`cat-pill ${lightColor === c ? "active" : ""}`}
                          onClick={() => onLightColorChange(c)}
                        >
                          {t.lightColors[c]}
                        </button>
                      ))}
                    </div>
                    <div className="cat-pills">
                      {LIGHT_RADII.map((r) => (
                        <button
                          key={r}
                          type="button"
                          className={`cat-pill ${lightRadius === r ? "active" : ""}`}
                          onClick={() => onLightRadiusChange(r)}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="two-col">
                  <button type="button" className="btn" disabled={!canUndo} onClick={onUndo}>
                    <Undo2 size={15} />
                    {t.undo}
                  </button>
                  <button type="button" className="btn" disabled={!canUndo} onClick={onResetEdits}>
                    <RotateCcw size={15} />
                    {t.resetEdits}
                  </button>
                </div>
              </>
            )}

            {tab === "export" && (
              <div className="two-col">
                <button type="button" className="btn" onClick={onCopyLink}>
                  <Copy size={15} />
                  {t.shareLink}
                </button>
                <button type="button" className="btn btn-primary" onClick={onDownloadPng}>
                  <Download size={15} />
                  {t.exportPng}
                </button>
                <button type="button" className="btn" onClick={onDownloadJson}>
                  <FileJson size={15} />
                  {t.exportJson}
                </button>
                <button type="button" className="btn" onClick={onImportJsonClick}>
                  <Upload size={15} />
                  {t.importJson}
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
