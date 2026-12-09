import { Copy, Download, FileJson, Layers, Maximize2, Star, Upload, X, ZoomIn, ZoomOut } from "lucide-react";
import { ajustarMapa, gerarMapa, limitesQuantidade, type AcaoAjuste, type Area, type Luz, type Mapa, type Porta, type Terreno } from "masmorra/v2";
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { areaCenter, doorAtEdge, leafAreaAt, lightNearPoint, objectNearPoint, wallAtEdge } from "./canvasInteraction";
import { DraftingDrawer } from "./components/DraftingDrawer";
import { EditToolbar } from "./components/EditToolbar";
import { MapViewport, type EditTool, type MapClickPayload } from "./components/MapViewport";
import { MobileSheet } from "./components/MobileSheet";
import { I18N, type Lang } from "./i18n";
import {
  clearRecents,
  configEntryId,
  loadFavorites,
  loadRecents,
  pushRecent,
  removeFavorite,
  saveFavorite,
  validateImportedJson,
  type SavedMapEntry,
} from "./storage";
import { initialLang, randomSeed, readConfigFromUrl, writeConfigToUrl, type StudioConfig } from "./urlState";

const TOOL_BY_KEY: Record<string, EditTool> = {
  "1": "pan",
  "2": "rename",
  "3": "object",
  "4": "terrain",
  "5": "door",
  "6": "wall",
  "7": "light",
};

function generateFromConfig(config: StudioConfig): Mapa {
  return gerarMapa({
    cenario: config.cenario,
    semente: config.semente || "masmorra-1",
    tamanho: config.tamanho,
    quantidade: config.quantidade,
    andares: config.andares,
    tema: config.tema.trim() || undefined,
    ...(config.cenario === "masmorra" ? { secretas: config.secretas } : {}),
  });
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    target.isContentEditable
  );
}

export function App() {
  const [lang, setLang] = useState<Lang>(() => initialLang());
  const [config, setConfig] = useState<StudioConfig>(() => readConfigFromUrl(initialLang()));
  const [importedMapa, setImportedMapa] = useState<Mapa | null>(null);
  const generatedMapa = useMemo(
    () => generateFromConfig(config),
    [
      config.cenario,
      config.semente,
      config.tamanho,
      config.quantidade,
      config.andares,
      config.tema,
      config.secretas,
    ],
  );
  const baseMapa = importedMapa ?? generatedMapa;

  const [activeNivel, setActiveNivel] = useState<number>(0);
  const [editedByNivel, setEditedByNivel] = useState<Record<number, Mapa>>({});
  const [historyByNivel, setHistoryByNivel] = useState<Record<number, Mapa[]>>({});
  const [tool, setTool] = useState<EditTool>("pan");
  const [spacePan, setSpacePan] = useState(false);
  const [objectType, setObjectType] = useState<string>("mesa");
  const [objectRotation, setObjectRotation] = useState<number>(0);
  const [terrainType, setTerrainType] = useState<Terreno>(".");
  const [doorType, setDoorType] = useState<Porta["tipo"]>("porta");
  const [lightColor, setLightColor] = useState<Luz["cor"]>("fogo");
  const [lightRadius, setLightRadius] = useState<number>(4);
  const [renaming, setRenaming] = useState<{ areaId: string; name: string } | null>(null);
  const [highlightedAreaId, setHighlightedAreaId] = useState<string | null>(null);
  const [focusSignal, setFocusSignal] = useState({ seq: 0, x: 0, y: 0 });
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
  const [scale, setScale] = useState(1);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [zoomSignal, setZoomSignal] = useState({ seq: 0, factor: 1 });
  const [favorites, setFavorites] = useState<SavedMapEntry[]>(() => loadFavorites());
  const [recents, setRecents] = useState<SavedMapEntry[]>(() => loadRecents());

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const andares = baseMapa.andares ?? null;
  const activeAndar = andares
    ? (andares.find((a) => a.nivel === activeNivel) ??
      andares.find((a) => a.nivel === 0) ??
      andares[0]!)
    : null;
  const currentNivel = activeAndar ? activeAndar.nivel : 0;
  const currentBaseMapa = activeAndar ? activeAndar.mapa : baseMapa;
  const mapa = editedByNivel[currentNivel] ?? currentBaseMapa;
  const history = historyByNivel[currentNivel] ?? [];
  const hasAnyEdits = Object.keys(editedByNivel).length > 0;
  const t = I18N[lang];

  const currentEntryId = configEntryId(config, Boolean(importedMapa));
  const isCurrentFavorite = favorites.some((f) => f.id === currentEntryId);

  /** Monta o Mapa completo para exportar/salvar, preservando edições de todos os andares. */
  const buildFullMapaSnapshot = useCallback((): Mapa => {
    if (!andares) return mapa;
    const updatedAndares = andares.map((andar) => ({
      ...andar,
      mapa: editedByNivel[andar.nivel] ?? andar.mapa,
    }));
    const rootFloor =
      updatedAndares.find((a) => a.nivel === 0)?.mapa ??
      updatedAndares[0]?.mapa ??
      mapa;
    return {
      ...rootFloor,
      andares: updatedAndares,
    };
  }, [andares, editedByNivel, mapa]);

  useEffect(() => {
    setEditedByNivel({});
    setHistoryByNivel({});
    setRenaming(null);
    setHighlightedAreaId(null);
    if (baseMapa.andares && baseMapa.andares.length > 0) {
      const def = baseMapa.andares.find((a) => a.nivel === 0) ?? baseMapa.andares[0]!;
      setActiveNivel(def.nivel);
    } else {
      setActiveNivel(0);
    }
  }, [baseMapa]);

  useEffect(() => {
    writeConfigToUrl(config, lang);
  }, [config, lang]);

  useEffect(() => {
    document.documentElement.lang = lang === "pt" ? "pt-BR" : "en";
    document.title = `Masmorra — ${t.subtitle}`;
  }, [lang, t.subtitle]);

  // Registra mapa atual nos recentes (debounced para evitar spam enquanto digita semente/tema)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const entry: SavedMapEntry = {
        id: configEntryId(config, Boolean(importedMapa)),
        name: `${t.scenarios[config.cenario]} · ${config.semente || "mapa"}`,
        cenario: config.cenario,
        semente: config.semente || "mapa",
        tamanho: config.tamanho,
        config,
        ...(importedMapa ? { mapa: importedMapa } : {}),
        savedAt: Date.now(),
      };
      setRecents(pushRecent(entry));
    }, 600);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    config.cenario,
    config.semente,
    config.tamanho,
    config.quantidade,
    config.andares,
    config.tema,
    config.secretas,
    importedMapa,
  ]);

  const showToast = useCallback((text: string, error = false) => {
    setToast({ text, error });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 2400);
  }, []);

  const handleUndo = useCallback(() => {
    setHistoryByNivel((h) => {
      const list = h[currentNivel] ?? [];
      if (list.length === 0) return h;
      const prev = list[list.length - 1]!;
      setEditedByNivel((e) => {
        const next = { ...e };
        if (list.length === 1) delete next[currentNivel];
        else next[currentNivel] = prev;
        return next;
      });
      return { ...h, [currentNivel]: list.slice(0, -1) };
    });
  }, [currentNivel]);

  // Atalhos globais de teclado: Ctrl+Z, segurar Espaço para pan, 1-7 ferramentas, R gira objeto, Esc fecha renomear
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setRenaming(null);
        return;
      }

      if (isEditableTarget(e.target)) return;

      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z") {
        e.preventDefault();
        handleUndo();
        return;
      }

      if (e.code === "Space" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setSpacePan(true);
        return;
      }

      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const mapped = TOOL_BY_KEY[e.key];
        if (mapped) {
          e.preventDefault();
          setTool(mapped);
          return;
        }
        if (tool === "object" && (e.key === "r" || e.key === "R")) {
          setObjectRotation((r) => (r + 90) % 360);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") setSpacePan(false);
    };

    const onBlur = () => setSpacePan(false);

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [tool, handleUndo]);

  const updateConfig = (patch: Partial<StudioConfig>) => {
    // Mudar parâmetros de geração sai do modo JSON importado
    const genKeys: (keyof StudioConfig)[] = [
      "cenario",
      "tamanho",
      "semente",
      "quantidade",
      "andares",
      "tema",
      "secretas",
    ];
    if (importedMapa && genKeys.some((k) => patch[k] !== undefined)) {
      setImportedMapa(null);
    }

    setConfig((prev) => {
      const next = { ...prev, ...patch };
      if (patch.cenario !== undefined && patch.cenario !== prev.cenario) {
        if (patch.quantidade === undefined) next.quantidade = undefined;
        if (patch.andares === undefined) next.andares = undefined;
      }
      const lim = limitesQuantidade(next.cenario, next.tamanho);
      if (!lim) {
        next.quantidade = undefined;
      } else if (next.quantidade !== undefined) {
        next.quantidade = Math.max(lim.min, Math.min(lim.max, next.quantidade));
      }
      return next;
    });
  };

  const handleReroll = () => {
    setImportedMapa(null);
    updateConfig({ semente: randomSeed(lang) });
  };

  const applyAdjustment = (action: AcaoAjuste) => {
    const res = ajustarMapa(mapa, action);
    if (res.erro) {
      showToast(res.erro, true);
      return false;
    }
    setHistoryByNivel((prev) => ({ ...prev, [currentNivel]: [...(prev[currentNivel] ?? []), mapa] }));
    setEditedByNivel((prev) => ({ ...prev, [currentNivel]: res.mapa }));
    return true;
  };

  const handleMapClick = (payload: MapClickPayload) => {
    if (tool === "rename") {
      const area = leafAreaAt(mapa, { x: payload.tileX, y: payload.tileY });
      if (area) setRenaming({ areaId: area.id, name: area.nome });
      return;
    }

    if (tool === "terrain") {
      applyAdjustment({
        acao: "mudar_terreno",
        pos: { x: payload.tileX, y: payload.tileY },
        terreno: terrainType,
      });
      return;
    }

    if (tool === "object") {
      const existing = objectNearPoint(mapa, payload.fx, payload.fy);
      if (existing) {
        applyAdjustment({ acao: "remover_objeto", objeto: existing.id });
        return;
      }
      const area = leafAreaAt(mapa, { x: payload.tileX, y: payload.tileY });
      if (!area) return;
      applyAdjustment({
        acao: "adicionar_objeto",
        tipo: objectType,
        area: area.id,
        pos: { x: payload.tileX + 0.5, y: payload.tileY + 0.5 },
        rotacao: objectRotation,
      });
      return;
    }

    if (tool === "door" && payload.borda) {
      const existing = doorAtEdge(mapa, payload.borda);
      if (existing) {
        applyAdjustment({ acao: "remover_porta", porta: existing.id });
      } else {
        applyAdjustment({ acao: "colocar_porta", borda: payload.borda, tipo: doorType });
      }
      return;
    }

    if (tool === "wall" && payload.borda) {
      if (wallAtEdge(mapa, payload.borda)) {
        applyAdjustment({ acao: "remover_parede", borda: payload.borda });
      } else {
        applyAdjustment({ acao: "colocar_parede", borda: payload.borda });
      }
      return;
    }

    if (tool === "light") {
      const existing = lightNearPoint(mapa, payload.fx, payload.fy);
      if (existing) {
        applyAdjustment({ acao: "remover_luz", indice: existing.index });
      } else {
        applyAdjustment({
          acao: "adicionar_luz",
          pos: { x: payload.tileX + 0.5, y: payload.tileY + 0.5 },
          raio: lightRadius,
          cor: lightColor,
        });
      }
    }
  };

  const handleRenameSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!renaming) return;
    const trimmed = renaming.name.trim();
    if (!trimmed) return;
    if (applyAdjustment({ acao: "renomear_area", area: renaming.areaId, nome: trimmed })) {
      setRenaming(null);
    }
  };

  const handleResetEdits = () => {
    setHistoryByNivel((h) => ({ ...h, [currentNivel]: [] }));
    setEditedByNivel((e) => {
      const next = { ...e };
      delete next[currentNivel];
      return next;
    });
    setRenaming(null);
  };

  const handleFocusArea = (area: Area) => {
    const center = areaCenter(area);
    if (!center) return;
    setHighlightedAreaId(area.id);
    setFocusSignal((s) => ({ seq: s.seq + 1, x: center.x, y: center.y }));
  };

  const handleToggleFavorite = () => {
    if (isCurrentFavorite) {
      setFavorites(removeFavorite(currentEntryId));
      showToast(t.favoriteRemoved);
      return;
    }
    const snapshot = hasAnyEdits || importedMapa ? buildFullMapaSnapshot() : undefined;
    const entry: SavedMapEntry = {
      id: currentEntryId,
      name: `${t.scenarios[config.cenario]} · ${config.semente || "mapa"}`,
      cenario: config.cenario,
      semente: config.semente || "mapa",
      tamanho: config.tamanho,
      config,
      ...(snapshot ? { mapa: snapshot } : {}),
      savedAt: Date.now(),
    };
    const res = saveFavorite(entry);
    setFavorites(res.items);
    showToast(res.ok ? t.favoriteSaved : t.storageFull, !res.ok);
  };

  const handleOpenSaved = (entry: SavedMapEntry) => {
    setConfig((prev) => ({
      ...prev,
      ...entry.config,
      estilo: prev.estilo,
      grade: prev.grade,
      mostrarAreas: prev.mostrarAreas,
    }));
    setImportedMapa(entry.mapa ?? null);
  };

  const handleImportJsonClick = () => {
    fileInputRef.current?.click();
  };

  const handleImportJsonFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const result = validateImportedJson(parsed);
      if ("error" in result) {
        showToast(result.error, true);
        return;
      }
      const loaded = result.mapa;
      setConfig((prev) => ({
        ...prev,
        cenario: loaded.cenario,
        semente: loaded.semente || prev.semente,
        andares: loaded.andares ? loaded.andares.length : undefined,
      }));
      setImportedMapa(loaded);
      showToast(t.importSuccess);
    } catch {
      showToast("Arquivo JSON inválido.", true);
    }
  };

  const handleCopyLink = async () => {
    const url = writeConfigToUrl(config, lang);
    try {
      await navigator.clipboard.writeText(url);
      showToast(t.linkCopied);
    } catch {
      showToast(url);
    }
  };

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const suffix = activeAndar ? `-${activeAndar.rotulo}` : "";
      a.download = `masmorra-${config.cenario}${suffix}-${config.semente || "mapa"}.png`;
      a.click();
      URL.revokeObjectURL(url);
    }, "image/png");
  };

  const handleDownloadJson = () => {
    const payload = buildFullMapaSnapshot();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `masmorra-${config.cenario}-${config.semente || "mapa"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className={`studio ${config.estilo === "noturno" ? "is-nocturnal" : ""}`}>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        style={{ display: "none" }}
        onChange={(e) => void handleImportJsonFile(e)}
      />

      <MapViewport
        mapa={mapa}
        estilo={config.estilo}
        grade={config.grade}
        mostrarSecretas={config.mostrarSecretas}
        mostrarAreas={config.mostrarAreas}
        tool={tool}
        spacePan={spacePan}
        objectType={objectType}
        objectRotation={objectRotation}
        lightColor={lightColor}
        lightRadius={lightRadius}
        highlightedAreaId={highlightedAreaId}
        focusSignal={focusSignal}
        fitTrigger={fitTrigger}
        zoomDeltaSignal={zoomSignal}
        onScaleChange={setScale}
        onMapClick={handleMapClick}
        canvasRefOut={canvasRef}
      />

      {/* Top-left Brand & Export Bar */}
      <header className="paper-card top-brand-bar">
        <div className="brand-title-wrap">
          <h1 className="brand-title">Masmorra</h1>
          <span className="brand-badge">{t.subtitle}</span>
        </div>

        <div className="lang-toggle" role="group" aria-label="Language">
          <button
            type="button"
            className={`lang-btn ${lang === "pt" ? "active" : ""}`}
            onClick={() => setLang("pt")}
          >
            PT
          </button>
          <button
            type="button"
            className={`lang-btn ${lang === "en" ? "active" : ""}`}
            onClick={() => setLang("en")}
          >
            EN
          </button>
        </div>

        <div className="bar-actions">
          <button
            type="button"
            className={`btn btn-icon ${isCurrentFavorite ? "is-fav" : ""}`}
            onClick={handleToggleFavorite}
            title={isCurrentFavorite ? t.favoriteRemove : t.favoriteAdd}
            aria-label={isCurrentFavorite ? t.favoriteRemove : t.favoriteAdd}
          >
            <Star size={14} fill={isCurrentFavorite ? "currentColor" : "none"} />
          </button>
          <button type="button" className="btn" onClick={() => void handleCopyLink()} title={t.shareLink}>
            <Copy size={14} />
            <span className="btn-label-desktop">{t.shareLink}</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={handleDownloadPng} title={t.exportPng}>
            <Download size={14} />
            <span>{t.exportPng}</span>
          </button>
          <button type="button" className="btn" onClick={handleDownloadJson} title={t.exportJson}>
            <FileJson size={14} />
            <span className="btn-label-desktop">{t.exportJson}</span>
          </button>
          <button type="button" className="btn" onClick={handleImportJsonClick} title={t.importJson}>
            <Upload size={14} />
            <span className="btn-label-desktop">{t.importJson}</span>
          </button>
        </div>
      </header>

      {importedMapa && (
        <div className="paper-card imported-pill">
          <span>{t.importedBadge}</span>
          <button
            type="button"
            className="btn btn-icon"
            onClick={() => setImportedMapa(null)}
            title={t.backToGenerator}
            aria-label={t.backToGenerator}
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* Inline area rename popover */}
      {renaming && (
        <form className="paper-card floating-rename" onSubmit={handleRenameSubmit}>
          <span className="field-label">{t.renameTitle}</span>
          <input
            className="input"
            style={{ width: 200 }}
            value={renaming.name}
            autoFocus
            maxLength={60}
            onChange={(e) => setRenaming({ ...renaming, name: e.target.value })}
          />
          <button type="submit" className="btn btn-primary">
            {t.saveName}
          </button>
          <button type="button" className="btn" onClick={() => setRenaming(null)}>
            {t.cancel}
          </button>
        </form>
      )}

      {toast && (
        <div role="status" className={`toast-pill ${toast.error ? "is-error" : ""}`}>
          {toast.text}
        </div>
      )}

      {/* Floating Vertical Floor Switcher (T, 1, 2, -1…) */}
      {andares && andares.length > 1 && activeAndar && (
        <nav className="floor-switcher-wrap" aria-label={t.floors}>
          <div className="paper-card floor-switcher">
            <span className="floor-icon" title={t.floors}>
              <Layers size={14} />
            </span>
            {andares.map((andar) => (
              <button
                key={andar.nivel}
                type="button"
                className={`floor-btn ${andar.nivel === currentNivel ? "active" : ""}`}
                onClick={() => {
                  setActiveNivel(andar.nivel);
                  setRenaming(null);
                  setHighlightedAreaId(null);
                }}
                title={andar.nome}
              >
                {andar.rotulo}
              </button>
            ))}
          </div>
          <span className="paper-card floor-active-name">{activeAndar.nome}</span>
        </nav>
      )}

      {/* Desktop Right Drafting Drawer */}
      <DraftingDrawer
        lang={lang}
        config={config}
        mapa={mapa}
        onChange={updateConfig}
        onReroll={handleReroll}
        onFocusArea={handleFocusArea}
        onHoverArea={setHighlightedAreaId}
        onRenameArea={(area) => setRenaming({ areaId: area.id, name: area.nome })}
        favorites={favorites}
        recents={recents}
        isCurrentFavorite={isCurrentFavorite}
        onToggleFavorite={handleToggleFavorite}
        onOpenSaved={handleOpenSaved}
        onRemoveFavorite={(id) => {
          setFavorites(removeFavorite(id));
          showToast(t.favoriteRemoved);
        }}
        onClearRecents={() => setRecents(clearRecents())}
        onImportJsonClick={handleImportJsonClick}
      />

      {/* Desktop Bottom-Left Zoom Controls */}
      <div className="paper-card zoom-controls">
        <button
          type="button"
          className="btn btn-icon"
          onClick={() => setZoomSignal((s) => ({ seq: s.seq + 1, factor: 1 / 1.2 }))}
          title={t.zoomOut}
          aria-label={t.zoomOut}
        >
          <ZoomOut size={15} />
        </button>
        <span className="zoom-pct">{Math.round(scale * 100)}%</span>
        <button
          type="button"
          className="btn btn-icon"
          onClick={() => setZoomSignal((s) => ({ seq: s.seq + 1, factor: 1.2 }))}
          title={t.zoomIn}
          aria-label={t.zoomIn}
        >
          <ZoomIn size={15} />
        </button>
        <button
          type="button"
          className="btn btn-icon"
          onClick={() => setFitTrigger((v) => v + 1)}
          title={t.fitView}
          aria-label={t.fitView}
        >
          <Maximize2 size={14} />
        </button>
      </div>

      {/* Desktop Bottom-Center Edit Toolbar */}
      <EditToolbar
        lang={lang}
        estilo={config.estilo}
        tool={tool}
        onToolChange={setTool}
        objectType={objectType}
        onObjectTypeChange={setObjectType}
        objectRotation={objectRotation}
        onRotateObject={() => setObjectRotation((r) => (r + 90) % 360)}
        terrainType={terrainType}
        onTerrainTypeChange={setTerrainType}
        doorType={doorType}
        onDoorTypeChange={setDoorType}
        lightColor={lightColor}
        onLightColorChange={setLightColor}
        lightRadius={lightRadius}
        onLightRadiusChange={setLightRadius}
        canUndo={history.length > 0}
        onUndo={handleUndo}
        onResetEdits={handleResetEdits}
      />

      {/* Mobile Bottom Sheet */}
      <MobileSheet
        lang={lang}
        config={config}
        onChange={updateConfig}
        onReroll={handleReroll}
        tool={tool}
        onToolChange={setTool}
        objectType={objectType}
        onObjectTypeChange={setObjectType}
        objectRotation={objectRotation}
        onRotateObject={() => setObjectRotation((r) => (r + 90) % 360)}
        terrainType={terrainType}
        onTerrainTypeChange={setTerrainType}
        doorType={doorType}
        onDoorTypeChange={setDoorType}
        lightColor={lightColor}
        onLightColorChange={setLightColor}
        lightRadius={lightRadius}
        onLightRadiusChange={setLightRadius}
        canUndo={history.length > 0}
        onUndo={handleUndo}
        onResetEdits={handleResetEdits}
        onCopyLink={() => void handleCopyLink()}
        onDownloadPng={handleDownloadPng}
        onDownloadJson={handleDownloadJson}
        onImportJsonClick={handleImportJsonClick}
      />
    </main>
  );
}
