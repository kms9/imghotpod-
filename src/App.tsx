import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";

import { InspectorPanel } from "./components/InspectorPanel";
import { LeafletCanvas, type FocusRequest, type ViewRequest } from "./components/LeafletCanvas";
import { SceneRail } from "./components/SceneRail";
import { resolveActionEffect } from "./lib/actionRunner";
import { loadImageAssets } from "./lib/assets";
import type { ImagePoint } from "./lib/coordinates";
import { downloadHtml, exportStandaloneHtml, filenameFromTitle } from "./lib/htmlExport";
import { STATIC_IMAGE_ASSETS } from "./lib/imageManifest";
import {
  addAnchor,
  applyImageAssetsToProject,
  createHotspotAnchor,
  createProjectFromImages,
  deleteAnchor,
  updateAnchor
} from "./lib/project";
import {
  parseProjectJson,
  serializeProject,
  validateProject,
  type ValidationMode
} from "./lib/validation";
import type {
  Anchor,
  EditorMode,
  EditorTool,
  HotspotRegion,
  ImageAsset,
  InteractiveMapProject,
  Scene,
  ValidationIssue,
  ViewState
} from "./lib/types";

type PreviewReturnState = {
  sceneId: string;
  anchorId?: string;
};

type PreviewHistoryEntry = {
  sceneId: string;
  anchorId?: string;
  view?: ViewState;
};

type PanelState = {
  anchorId: string;
  title: string;
  body: string;
  imageUrl?: string;
};

function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function validate(project: InteractiveMapProject, images: ImageAsset[], mode: ValidationMode): ValidationIssue[] {
  return validateProject(project, images, mode);
}

function getNextSceneId(project: InteractiveMapProject, sceneId: string): string {
  const sceneIndex = project.scenes.findIndex((scene) => scene.id === sceneId);
  if (sceneIndex < 0 || project.scenes.length === 0) {
    return project.startSceneId;
  }

  return project.scenes[(sceneIndex + 1) % project.scenes.length]?.id ?? project.startSceneId;
}

function moveAnchorPatch(anchor: Anchor, point: ImagePoint, scene: Scene): Partial<Anchor> {
  if (!anchor.region) {
    return {
      x: point.x,
      y: point.y
    };
  }

  const maxX = Math.max(0, scene.image.width - anchor.region.width);
  const maxY = Math.max(0, scene.image.height - anchor.region.height);
  const x = Math.round(Math.min(maxX, Math.max(0, point.x - anchor.region.width / 2)));
  const y = Math.round(Math.min(maxY, Math.max(0, point.y - anchor.region.height / 2)));
  const region = {
    ...anchor.region,
    x,
    y
  };

  return {
    region,
    x: Math.round(region.x + region.width / 2),
    y: Math.round(region.y + region.height / 2)
  };
}

export function App() {
  const [images, setImages] = useState<ImageAsset[]>(STATIC_IMAGE_ASSETS);
  const [project, setProject] = useState<InteractiveMapProject>(() => createProjectFromImages(STATIC_IMAGE_ASSETS));
  const [mode, setMode] = useState<EditorMode>("edit");
  const [selectedTool, setSelectedTool] = useState<EditorTool>("select");
  const [selectedSceneId, setSelectedSceneId] = useState(project.startSceneId);
  const [selectedAnchorId, setSelectedAnchorId] = useState<string | undefined>();
  const [dirty, setDirty] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | undefined>();
  const [validationErrors, setValidationErrors] = useState<ValidationIssue[]>([]);
  const [previewReturnState, setPreviewReturnState] = useState<PreviewReturnState | undefined>();
  const [previewHistory, setPreviewHistory] = useState<PreviewHistoryEntry[]>([]);
  const [sceneRailCollapsed, setSceneRailCollapsed] = useState(false);
  const [panel, setPanel] = useState<PanelState | undefined>();
  const [focusRequest, setFocusRequest] = useState<FocusRequest | undefined>();
  const [viewRequest, setViewRequest] = useState<ViewRequest | undefined>();
  const [currentView, setCurrentView] = useState<ViewState | undefined>();
  const [htmlExporting, setHtmlExporting] = useState(false);
  const [htmlExportError, setHtmlExportError] = useState<string | undefined>();
  const importInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadImageAssets().then((loadedImages) => {
      if (cancelled) {
        return;
      }

      setImages(loadedImages);
      setProject((currentProject) => applyImageAssetsToProject(currentProject, loadedImages));
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const selectedScene = useMemo(
    () => project.scenes.find((scene) => scene.id === selectedSceneId) ?? project.scenes[0],
    [project.scenes, selectedSceneId]
  );

  const selectedAnchor = useMemo(
    () => selectedScene?.anchors.find((anchor) => anchor.id === selectedAnchorId),
    [selectedAnchorId, selectedScene]
  );

  const setProjectDirty = useCallback((updater: (current: InteractiveMapProject) => InteractiveMapProject) => {
    setProject((current) => updater(current));
    setDirty(true);
  }, []);

  const updateValidation = useCallback(
    (nextProject = project, validationMode: ValidationMode = "complete") => {
      const issues = validate(nextProject, images, validationMode);
      setValidationErrors(issues);
      return issues;
    },
    [images, project]
  );

  const requestFocus = useCallback((sceneId: string, anchorId: string) => {
    setFocusRequest({
      sceneId,
      anchorId,
      nonce: Date.now()
    });
  }, []);

  const requestFitView = useCallback((sceneId: string) => {
    setViewRequest({
      sceneId,
      nonce: Date.now(),
      type: "fit"
    });
  }, []);

  const requestSetView = useCallback((sceneId: string, view: ViewState) => {
    setViewRequest({
      sceneId,
      nonce: Date.now(),
      type: "set",
      view
    });
  }, []);

  const handleSelectScene = useCallback((sceneId: string) => {
    setSelectedSceneId(sceneId);
    setSelectedAnchorId(undefined);
    setPanel(undefined);
  }, []);

  const handlePreviewSelectScene = useCallback(
    (sceneId: string) => {
      if (!selectedScene || sceneId === selectedScene.id) {
        return;
      }

      setPreviewHistory((history) => [
        ...history,
        {
          sceneId: selectedScene.id,
          anchorId: selectedAnchorId,
          view: currentView
        }
      ]);
      setSelectedSceneId(sceneId);
      setSelectedAnchorId(undefined);
      setPanel(undefined);
      requestFitView(sceneId);
    },
    [currentView, requestFitView, selectedAnchorId, selectedScene]
  );

  const handleCanvasClick = useCallback(
    () => {
      if (!selectedScene || mode === "preview") {
        return;
      }

      if (selectedTool === "select") {
        setSelectedAnchorId(undefined);
      }
    },
    [mode, selectedScene, selectedTool]
  );

  const handleHotspotCreate = useCallback(
    (region: HotspotRegion) => {
      if (!selectedScene || mode !== "edit") {
        return;
      }

      const anchor = createHotspotAnchor(selectedScene, region, getNextSceneId(project, selectedScene.id));
      setProjectDirty((current) => addAnchor(current, selectedScene.id, anchor));
      setSelectedAnchorId(anchor.id);
      setPanel(undefined);
    },
    [mode, project, selectedScene, setProjectDirty]
  );

  const handleAnchorMove = useCallback(
    (anchor: Anchor, point: ImagePoint) => {
      if (!selectedScene || mode !== "edit") {
        return;
      }

      setProjectDirty((current) => updateAnchor(current, selectedScene.id, anchor.id, moveAnchorPatch(anchor, point, selectedScene)));
      setSelectedAnchorId(anchor.id);
    },
    [mode, selectedScene, setProjectDirty]
  );

  const handleAnchorClick = useCallback(
    (anchor: Anchor) => {
      if (!selectedScene) {
        return;
      }

      if (mode === "edit") {
        setSelectedAnchorId(anchor.id);
        setPanel(undefined);
        return;
      }

      const effect = resolveActionEffect(anchor.action, anchor, project);
      if (!effect || effect.type !== "scene") {
        return;
      }

      setPreviewHistory((history) => [
        ...history,
        {
          sceneId: selectedScene.id,
          anchorId: anchor.id,
          view: currentView
        }
      ]);
      setSelectedSceneId(effect.targetSceneId);
      setSelectedAnchorId(effect.focusAnchorId);
      setPanel(undefined);
      if (effect.focusAnchorId) {
        requestFocus(effect.targetSceneId, effect.focusAnchorId);
      } else {
        requestFitView(effect.targetSceneId);
      }
    },
    [currentView, mode, project, requestFitView, requestFocus, selectedScene]
  );

  const handlePreviewBack = useCallback(() => {
    setPreviewHistory((history) => {
      const previous = history.at(-1);
      if (!previous) {
        return history;
      }

      setSelectedSceneId(previous.sceneId);
      setSelectedAnchorId(previous.anchorId);
      setPanel(undefined);
      if (previous.view) {
        requestSetView(previous.sceneId, previous.view);
      } else {
        requestFitView(previous.sceneId);
      }

      return history.slice(0, -1);
    });
  }, [requestFitView, requestSetView]);

  const handleAnchorChange = useCallback(
    (patch: Partial<Anchor>) => {
      if (!selectedScene || !selectedAnchor) {
        return;
      }

      setProjectDirty((current) => updateAnchor(current, selectedScene.id, selectedAnchor.id, patch));
    },
    [selectedAnchor, selectedScene, setProjectDirty]
  );

  const handleDeleteAnchor = useCallback(() => {
    if (!selectedScene || !selectedAnchor) {
      return;
    }

    if (!window.confirm("删除当前锚点？")) {
      return;
    }

    setProjectDirty((current) => deleteAnchor(current, selectedScene.id, selectedAnchor.id));
    setSelectedAnchorId(undefined);
    setPanel(undefined);
  }, [selectedAnchor, selectedScene, setProjectDirty]);

  const handleEnterPreview = useCallback(() => {
    const issues = updateValidation(project, "complete");
    if (issues.length > 0) {
      return;
    }

    setPreviewReturnState({
      sceneId: selectedScene?.id ?? project.startSceneId,
      anchorId: selectedAnchorId
    });
    setMode("preview");
    setSelectedTool("select");
    setSelectedAnchorId(undefined);
    setPreviewHistory([]);
    setPanel(undefined);
    requestFitView(selectedScene?.id ?? project.startSceneId);
  }, [project, requestFitView, selectedAnchorId, selectedScene?.id, updateValidation]);

  const handleLeavePreview = useCallback(() => {
    setMode("edit");
    if (previewReturnState) {
      setSelectedSceneId(previewReturnState.sceneId);
      setSelectedAnchorId(previewReturnState.anchorId);
    }
    setPreviewReturnState(undefined);
    setPreviewHistory([]);
    setPanel(undefined);
  }, [previewReturnState]);

  const handleNewProject = useCallback(() => {
    if (dirty && !window.confirm("当前项目未保存，创建新项目？")) {
      return;
    }

    const nextProject = createProjectFromImages(images);
    setProject(nextProject);
    setSelectedSceneId(nextProject.startSceneId);
    setSelectedAnchorId(undefined);
    setMode("edit");
    setPanel(undefined);
    setDirty(false);
    setValidationErrors([]);
  }, [dirty, images]);

  const handleSave = useCallback(() => {
    const issues = validate(project, images, "draft");
    setValidationErrors(issues);
    downloadText("project.json", serializeProject(project));
    setDirty(false);
    setLastSavedAt(new Date().toISOString());
  }, [images, project]);

  const handleExport = useCallback(() => {
    const issues = updateValidation(project, "complete");
    if (issues.length > 0) {
      return;
    }

    downloadText("project.json", serializeProject(project));
  }, [project, updateValidation]);

  const handleExportHtml = useCallback(async () => {
    if (htmlExporting) {
      return;
    }

    setHtmlExportError(undefined);
    const issues = updateValidation(project, "complete");
    if (issues.length > 0) {
      setHtmlExportError("当前项目存在校验错误，无法导出 HTML。");
      return;
    }

    const exportTitle = window.prompt("请输入导出 HTML 标题", "");
    if (exportTitle === null) {
      return;
    }

    const normalizedTitle = exportTitle.trim();
    if (!normalizedTitle) {
      setHtmlExportError("导出 HTML 需要填写标题。");
      return;
    }

    setHtmlExporting(true);
    try {
      const html = await exportStandaloneHtml(project, { title: normalizedTitle });
      downloadHtml(filenameFromTitle(normalizedTitle), html);
    } catch (error) {
      setHtmlExportError(error instanceof Error ? error.message : "HTML 导出失败");
    } finally {
      setHtmlExporting(false);
    }
  }, [htmlExporting, project, updateValidation]);

  const handleImportFile = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file) {
        return;
      }

      const text = await file.text();
      const parsed = parseProjectJson(text);
      if (!parsed.project) {
        setValidationErrors(parsed.issues);
        return;
      }

      const restoredProject = applyImageAssetsToProject(parsed.project, images);
      setProject(restoredProject);
      setSelectedSceneId(restoredProject.startSceneId);
      setSelectedAnchorId(undefined);
      setMode("edit");
      setPanel(undefined);
      setDirty(false);
      setValidationErrors(validate(restoredProject, images, "complete"));
    },
    [images]
  );

  const workspaceClassName = [
    "workspace",
    mode === "preview" ? "workspace--preview" : "",
    sceneRailCollapsed ? "workspace--scene-rail-collapsed" : ""
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={mode === "preview" ? "app-shell app-shell--preview" : "app-shell"}>
      <header className="topbar">
        <div className="brand-block">
          <span className="brand-mark" />
          <div>
            <h1>Leaflet 图片画布</h1>
            <p>
              {project.scenes.length} Scenes · {project.scenes.reduce((total, scene) => total + scene.anchors.length, 0)}{" "}
              Anchors
            </p>
          </div>
        </div>

        <div className="toolbar" role="toolbar">
          {mode === "edit" ? (
            <>
              <div className="segmented">
                <button
                  className={selectedTool === "select" ? "is-active" : ""}
                  onClick={() => setSelectedTool("select")}
                  type="button"
                >
                  选择
                </button>
                <button
                  className={selectedTool === "anchor" ? "is-active" : ""}
                  onClick={() => setSelectedTool("anchor")}
                  type="button"
                >
                  锚点/热点
                </button>
              </div>
              <button onClick={handleEnterPreview} type="button">
                预览
              </button>
            </>
          ) : (
            <>
              <button onClick={handleLeavePreview} type="button">
                返回编辑
              </button>
              <button disabled={previewHistory.length === 0} onClick={handlePreviewBack} type="button">
                回退
              </button>
              <button disabled={htmlExporting} onClick={handleExportHtml} type="button">
                {htmlExporting ? "生成 HTML..." : "导出 HTML"}
              </button>
            </>
          )}
          <button onClick={handleNewProject} type="button">
            新项目
          </button>
          <button onClick={handleSave} type="button">
            保存
          </button>
          <button onClick={handleExport} type="button">
            导出
          </button>
          <button onClick={() => importInputRef.current?.click()} type="button">
            导入
          </button>
          <input
            accept="application/json,.json"
            className="hidden-input"
            onChange={handleImportFile}
            ref={importInputRef}
            type="file"
          />
        </div>

        <div className="status-strip">
          <span className={dirty ? "status-dot status-dot--dirty" : "status-dot"} />
          <span>{dirty ? "未保存" : "已保存"}</span>
          {lastSavedAt ? <time>{new Date(lastSavedAt).toLocaleTimeString()}</time> : null}
        </div>
      </header>

      <main className={workspaceClassName}>
        {mode === "edit" || mode === "preview" ? (
          <SceneRail
            collapsed={sceneRailCollapsed}
            onToggleCollapsed={() => setSceneRailCollapsed((collapsed) => !collapsed)}
            onSelectScene={mode === "preview" ? handlePreviewSelectScene : handleSelectScene}
            scenes={project.scenes}
            selectedSceneId={selectedScene?.id ?? ""}
            startSceneId={project.startSceneId}
          />
        ) : null}

        <section className="canvas-region">
          <div className="canvas-head">
            <div>
              <span>{mode === "preview" ? "Preview" : "Editor"}</span>
              <strong>{selectedScene?.name ?? "未选择 Scene"}</strong>
            </div>
            <span>
              {selectedScene ? `${selectedScene.image.width}×${selectedScene.image.height}` : "-"} ·{" "}
              {selectedScene?.anchors.length ?? 0} 锚点
            </span>
          </div>
          {htmlExportError ? <div className="canvas-alert">{htmlExportError}</div> : null}
          {mode === "preview" && validationErrors.length > 0 ? (
            <div className="canvas-alert">
              {validationErrors.length} 个校验错误：{validationErrors[0]?.message}
            </div>
          ) : null}
          <LeafletCanvas
            focusRequest={focusRequest}
            layoutKey={`${sceneRailCollapsed ? "scene-rail-collapsed" : "scene-rail-open"}:${mode}:${selectedAnchorId ? "anchor-selected" : "anchor-empty"}`}
            mode={mode}
            onAnchorClick={handleAnchorClick}
            onAnchorMove={handleAnchorMove}
            onCanvasClick={handleCanvasClick}
            onHotspotCreate={handleHotspotCreate}
            onViewChange={mode === "preview" ? setCurrentView : undefined}
            scene={selectedScene}
            selectedAnchorId={selectedAnchorId}
            selectedTool={selectedTool}
            viewRequest={viewRequest}
          />
          {panel ? (
            <div className="detail-panel">
              <button aria-label="关闭详情" onClick={() => setPanel(undefined)} type="button">
                ×
              </button>
              <strong>{panel.title}</strong>
              <p>{panel.body}</p>
              {panel.imageUrl ? <img alt={panel.title} src={panel.imageUrl} /> : null}
            </div>
          ) : null}
        </section>

        {mode === "edit" ? (
          <InspectorPanel
            anchor={selectedAnchor}
            onAnchorChange={handleAnchorChange}
            onDeleteAnchor={handleDeleteAnchor}
            project={project}
            scene={selectedScene}
            validationErrors={validationErrors}
          />
        ) : null}
      </main>
    </div>
  );
}
