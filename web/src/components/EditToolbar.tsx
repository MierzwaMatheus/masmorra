import { Armchair, BrickWall, DoorOpen, Flame, Hand, MountainSnow, PenLine, RotateCcw, RotateCw, Sparkles, Sun, Undo2 } from "lucide-react";
import type { Luz, Porta, Terreno } from "masmorra/v2";
import { useState } from "react";
import {
  DOOR_TYPES,
  I18N,
  LIGHT_COLORS,
  LIGHT_RADII,
  OBJECT_CATALOG,
  TERRAIN_TYPES,
  type Lang,
  type ObjectCategory,
} from "../i18n";
import type { StyleId } from "../urlState";
import type { EditTool } from "./MapViewport";
import { getDoorThumb, getObjectThumb, getTerrainThumb } from "./PreviewSwatches";

const OBJ_CATS: ObjectCategory[] = ["all", "furniture", "nature", "crypt", "nautical"];

type Props = {
  lang: Lang;
  estilo: StyleId;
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
};

export function EditToolbar({
  lang,
  estilo,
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
}: Props) {
  const [objCat, setObjCat] = useState<ObjectCategory>("all");
  const t = I18N[lang];

  const visibleObjects =
    objCat === "all" ? OBJECT_CATALOG : OBJECT_CATALOG.filter((o) => o.cat === objCat);

  return (
    <div className="edit-dock">
      {tool !== "pan" && (
        <div className="paper-card edit-palette">
          {tool === "rename" && <span className="palette-hint">{t.renameHint}</span>}

          {tool === "object" && (
            <>
              <div className="palette-top-row">
                <div className="cat-pills">
                  {OBJ_CATS.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`cat-pill ${objCat === cat ? "active" : ""}`}
                      onClick={() => setObjCat(cat)}
                    >
                      {t.objectCategories[cat]}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="btn"
                  onClick={onRotateObject}
                  title={t.rotate}
                >
                  <RotateCw size={14} />
                  <span>{objectRotation}°</span>
                </button>
              </div>
              <div className="swatch-row">
                {visibleObjects.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`swatch-btn ${objectType === item.id ? "active" : ""}`}
                    onClick={() => onObjectTypeChange(item.id)}
                    title={t.objects[item.id] ?? item.id}
                  >
                    <img
                      src={getObjectThumb(item.id, estilo, objectRotation)}
                      alt=""
                      className="swatch-thumb"
                    />
                    <span className="swatch-label">{t.objects[item.id] ?? item.id}</span>
                  </button>
                ))}
              </div>
              <span className="palette-hint">{t.objectHint}</span>
            </>
          )}

          {tool === "terrain" && (
            <>
              <div className="swatch-row">
                {TERRAIN_TYPES.map((ter) => (
                  <button
                    key={ter}
                    type="button"
                    className={`swatch-btn ${terrainType === ter ? "active" : ""}`}
                    onClick={() => onTerrainTypeChange(ter)}
                  >
                    <img
                      src={getTerrainThumb(ter, estilo)}
                      alt=""
                      className="swatch-thumb"
                    />
                    <span className="swatch-label">{t.terrains[ter]}</span>
                  </button>
                ))}
              </div>
              <span className="palette-hint">{t.terrainHint}</span>
            </>
          )}

          {tool === "door" && (
            <>
              <div className="swatch-row">
                {DOOR_TYPES.map((d) => (
                  <button
                    key={d}
                    type="button"
                    className={`swatch-btn ${doorType === d ? "active" : ""}`}
                    onClick={() => onDoorTypeChange(d)}
                  >
                    <img
                      src={getDoorThumb(d, estilo)}
                      alt=""
                      className="swatch-thumb swatch-thumb-wide"
                    />
                    <span className="swatch-label">{t.doors[d]}</span>
                  </button>
                ))}
              </div>
              <span className="palette-hint">{t.doorHint}</span>
            </>
          )}

          {tool === "wall" && <span className="palette-hint">{t.wallHint}</span>}

          {tool === "light" && (
            <>
              <div className="palette-top-row">
                <div className="cat-pills">
                  {LIGHT_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`cat-pill light-pill ${lightColor === c ? "active" : ""}`}
                      onClick={() => onLightColorChange(c)}
                    >
                      {c === "fogo" ? <Flame size={13} /> : c === "magia" ? <Sparkles size={13} /> : <Sun size={13} />}
                      <span>{t.lightColors[c]}</span>
                    </button>
                  ))}
                </div>
                <div className="cat-pills" aria-label={t.lightRadiusLabel}>
                  <span className="palette-hint">{t.lightRadiusLabel}:</span>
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
              <span className="palette-hint">{t.lightHint}</span>
            </>
          )}
        </div>
      )}

      <div className="paper-card edit-toolbar" role="toolbar" aria-label={t.tabEdit} title={t.spacePanHint}>
        <button
          type="button"
          className={`tool-btn ${tool === "pan" ? "active" : ""}`}
          onClick={() => onToolChange("pan")}
          title={`${t.toolPan} (1)`}
        >
          <Hand size={15} />
          {t.toolPan}
          <kbd className="kbd-hint">1</kbd>
        </button>
        <button
          type="button"
          className={`tool-btn ${tool === "rename" ? "active" : ""}`}
          onClick={() => onToolChange("rename")}
          title={`${t.toolRename} (2)`}
        >
          <PenLine size={15} />
          {t.toolRename}
          <kbd className="kbd-hint">2</kbd>
        </button>
        <button
          type="button"
          className={`tool-btn ${tool === "object" ? "active" : ""}`}
          onClick={() => onToolChange("object")}
          title={`${t.toolObject} (3)`}
        >
          <Armchair size={15} />
          {t.toolObject}
          <kbd className="kbd-hint">3</kbd>
        </button>
        <button
          type="button"
          className={`tool-btn ${tool === "terrain" ? "active" : ""}`}
          onClick={() => onToolChange("terrain")}
          title={`${t.toolTerrain} (4)`}
        >
          <MountainSnow size={15} />
          {t.toolTerrain}
          <kbd className="kbd-hint">4</kbd>
        </button>
        <button
          type="button"
          className={`tool-btn ${tool === "door" ? "active" : ""}`}
          onClick={() => onToolChange("door")}
          title={`${t.toolDoor} (5)`}
        >
          <DoorOpen size={15} />
          {t.toolDoor}
          <kbd className="kbd-hint">5</kbd>
        </button>
        <button
          type="button"
          className={`tool-btn ${tool === "wall" ? "active" : ""}`}
          onClick={() => onToolChange("wall")}
          title={`${t.toolWall} (6)`}
        >
          <BrickWall size={15} />
          {t.toolWall}
          <kbd className="kbd-hint">6</kbd>
        </button>
        <button
          type="button"
          className={`tool-btn ${tool === "light" ? "active" : ""}`}
          onClick={() => onToolChange("light")}
          title={`${t.toolLight} (7)`}
        >
          <Flame size={15} />
          {t.toolLight}
          <kbd className="kbd-hint">7</kbd>
        </button>

        <span className="dock-divider" aria-hidden="true" />

        <button type="button" className="tool-btn" disabled={!canUndo} onClick={onUndo} title={`${t.undo} (Ctrl+Z)`}>
          <Undo2 size={15} />
          {t.undo}
        </button>
        <button type="button" className="tool-btn" disabled={!canUndo} onClick={onResetEdits} title={t.resetEdits}>
          <RotateCcw size={15} />
          {t.resetEdits}
        </button>
      </div>
    </div>
  );
}
