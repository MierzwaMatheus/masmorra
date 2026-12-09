import { Copy, Download, FileJson, Layers, Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import { ajustarMapa, gerarMapa, limitesQuantidade, type AcaoAjuste, type Mapa, type Porta, type Terreno } from "masmorra/v2";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { doorAtEdge, leafAreaAt, objectNearPoint } from "./canvasInteraction";
import { DraftingDrawer } from "./components/DraftingDrawer";
import { EditToolbar } from "./components/EditToolbar";
import { MapViewport, type EditTool, type MapClickPayload } from "./components/MapViewport";
import { MobileSheet } from "./components/MobileSheet";
import { I18N, type Lang } from "./i18n";
import { initialLang, randomSeed, readConfigFromUrl, writeConfigToUrl, type StudioConfig } from "./urlState";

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

export function App() {
  const [lang, setLang] = useState<Lang>(() => initialLang());
  const [config, setConfig] = useState<StudioConfig>(() => readConfigFromUrl(initialLang()));
  const baseMapa = useMemo(() => generateFromConfig(config), [
    config.cenario,
    config.semente,
    config.tamanho,
    config.quantidade,
    config.andares,
    config.tema,
    config.secretas,
  ]);
  const [activeNivel, setActiveNivel] = useState<number>(0);
  const [editedByNivel, setEditedByNivel] = useState<Record<number, Mapa>>({});
  const [historyByNivel, setHistoryByNivel] = useState<Record<number, Mapa[]>>({});
  const [tool, setTool] = useState<EditTool>("pan");
  const [objectType, setObjectType] = useState<string>("mesa");
  const [objectRotation, setObjectRotation] = useState<number>(0);
  const [terrainType, setTerrainType] = useState<Terreno>(".");
  const [doorType, setDoorType] = useState<Porta["tipo"]>("porta");
  const [renaming, setRenaming] = useState<{ areaId: string; name: string } | null>(null);
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
  const [scale, setScale] = useState(1);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [zoomSignal, setZoomSignal] = useState({ seq: 0, factor: 1 });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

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
  const t = I18N[lang];

  useEffect(() => {
    setEditedByNivel({});
    setHistoryByNivel({});
    setRenaming(null);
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (tool !== "object") return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "r" || e.key === "R") {
        setObjectRotation((r) => (r + 90) % 360);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tool]);

  const showToast = (text: string, error = false) => {
    setToast({ text, error });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 2400);
  };

  const updateConfig = (patch: Partial<StudioConfig>) => {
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

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistoryByNivel((h) => ({ ...h, [currentNivel]: (h[currentNivel] ?? []).slice(0, -1) }));
    setEditedByNivel((e) => {
      const next = { ...e };
      if (history.length === 1) delete next[currentNivel];
      else next[currentNivel] = prev;
      return next;
    });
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
    const blob = new Blob([JSON.stringify(mapa, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `masmorra-${config.cenario}-${config.semente || "mapa"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className={`studio ${config.estilo === "noturno" ? "is-nocturnal" : ""}`}>
      <MapViewport
        mapa={mapa}
        estilo={config.estilo}
        grade={config.grade}
        mostrarSecretas={config.mostrarSecretas}
        tool={tool}
        objectType={objectType}
        objectRotation={objectRotation}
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
        </div>
      </header>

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
        canUndo={history.length > 0}
        onUndo={handleUndo}
        onResetEdits={handleResetEdits}
        onCopyLink={() => void handleCopyLink()}
        onDownloadPng={handleDownloadPng}
        onDownloadJson={handleDownloadJson}
      />
    </main>
  );
}
