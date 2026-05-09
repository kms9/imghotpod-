import { resolveImageUrl } from "./assetResolver";
import type { InteractiveMapProject } from "./types";

export const STANDALONE_HTML_FILENAME = "interactive-map.html";
export const LEAFLET_CSS_CDN = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
export const LEAFLET_JS_CDN = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";

export type ImageDataUrlReader = (imageUrl: string) => Promise<string>;

export type StandaloneHtmlExportOptions = {
  readImageDataUrl?: ImageDataUrlReader;
  title?: string;
};

export async function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
        return;
      }
      reject(new Error("图片转换结果不是 data URL"));
    });
    reader.addEventListener("error", () => reject(new Error("图片 Blob 转 data URL 失败")));
    reader.readAsDataURL(blob);
  });
}

export async function fetchImageAsDataUrl(imageUrl: string): Promise<string> {
  const runtimeUrl = resolveImageUrl(imageUrl);
  const response = await fetch(runtimeUrl);
  if (!response.ok) {
    throw new Error(`图片读取失败: ${imageUrl}`);
  }

  return readBlobAsDataUrl(await response.blob());
}

export async function buildExportedProject(
  project: InteractiveMapProject,
  readImageDataUrl: ImageDataUrlReader = fetchImageAsDataUrl,
  title?: string
): Promise<InteractiveMapProject> {
  const imageUrlBySource = new Map<string, string>();
  const sourceUrls = Array.from(new Set(project.scenes.map((scene) => scene.image.url)));

  for (const sourceUrl of sourceUrls) {
    imageUrlBySource.set(sourceUrl, await readImageDataUrl(sourceUrl));
  }

  return {
    ...structuredClone(project),
    title: title?.trim() || project.title,
    scenes: project.scenes.map((scene) => ({
      ...scene,
      image: {
        ...scene.image,
        url: imageUrlBySource.get(scene.image.url) ?? scene.image.url
      },
      anchors: scene.anchors.map((anchor) => ({ ...anchor }))
    }))
  };
}

export function safeSerializeJsonForHtml(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003C")
    .replace(/>/g, "\\u003E")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export async function exportStandaloneHtml(
  project: InteractiveMapProject,
  options: StandaloneHtmlExportOptions = {}
): Promise<string> {
  const exportedProject = await buildExportedProject(project, options.readImageDataUrl, options.title);
  return createStandaloneHtml(exportedProject);
}

export function filenameFromTitle(title: string): string {
  const normalized = title
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, "-")
    .replace(/^-+|-+$/g, "");

  return `${normalized || "interactive-map"}.html`;
}

export function downloadHtml(filename: string, html: string) {
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function createStandaloneHtml(project: InteractiveMapProject): string {
  const serializedProject = safeSerializeJsonForHtml(project);

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(project.title || "Interactive Image Map")}</title>
  <link rel="stylesheet" href="${LEAFLET_CSS_CDN}" onerror="window.__leafletLoadError=true">
  <style>
${standaloneViewerCss()}
  </style>
</head>
<body>
  <div class="viewer-shell">
    <header class="viewer-topbar">
      <div class="viewer-title">
        <strong id="project-title"></strong>
      </div>
      <div class="viewer-current">
        <span id="current-scene-name"></span>
        <button id="scene-list-toggle" type="button">隐藏列表</button>
        <button id="back-button" type="button" disabled>回退</button>
      </div>
    </header>
    <main class="viewer-workspace">
      <aside class="scene-list" id="scene-list" aria-label="Scene 列表"></aside>
      <section class="map-panel">
        <div id="map" class="map"></div>
        <div id="error-message" class="error-message" hidden></div>
      </section>
    </main>
  </div>
  <script id="project-data" type="application/json">${serializedProject}</script>
  <script src="${LEAFLET_JS_CDN}" onerror="window.__leafletLoadError=true"></script>
  <script>
${standaloneViewerRuntime()}
  </script>
</body>
</html>
`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function standaloneViewerCss(): string {
  return `
:root {
  color: #20231f;
  background: #f4f6f2;
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  min-width: 320px;
  min-height: 100vh;
  background: #f4f6f2;
}

button {
  min-height: 34px;
  border: 1px solid #cfd8cb;
  border-radius: 6px;
  background: #fff;
  color: #20231f;
  cursor: pointer;
  padding: 0 12px;
}

button:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.viewer-shell {
  height: 100vh;
  overflow: hidden;
}

.viewer-topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  height: 58px;
  padding: 0 16px;
  border-bottom: 1px solid #dce3d8;
  background: #fbfcf8;
}

.viewer-title,
.viewer-current {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.viewer-title strong,
.viewer-current span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.viewer-title span {
  color: #687064;
  font-size: 13px;
}

.viewer-workspace {
  display: grid;
  grid-template-columns: 260px minmax(0, 1fr);
  height: calc(100vh - 58px);
}

.viewer-workspace.is-list-hidden {
  grid-template-columns: minmax(0, 1fr);
}

.viewer-workspace.is-list-hidden .scene-list {
  display: none;
}

.scene-list {
  overflow-y: auto;
  border-right: 1px solid #dce3d8;
  background: #fbfcf8;
  padding: 8px;
}

.scene-item {
  display: block;
  width: 100%;
  min-height: 42px;
  margin-bottom: 6px;
  text-align: left;
}

.scene-item.is-active {
  border-color: #1f7a62;
  background: #edf7f3;
  color: #135d4a;
}

.map-panel {
  position: relative;
  min-width: 0;
  min-height: 0;
}

.map {
  width: 100%;
  height: 100%;
  background: #e8eee4;
}

.error-message {
  position: absolute;
  top: 16px;
  left: 16px;
  z-index: 1000;
  max-width: min(520px, calc(100% - 32px));
  border: 1px solid #d89d95;
  border-radius: 6px;
  background: #fff8f6;
  color: #7d2c25;
  padding: 10px 12px;
}

.hotspot-region {
  cursor: pointer;
}

@media (max-width: 720px) {
  .viewer-workspace {
    grid-template-columns: 1fr;
    grid-template-rows: 150px minmax(0, 1fr);
  }

  .scene-list {
    border-right: 0;
    border-bottom: 1px solid #dce3d8;
  }
}
`;
}

function standaloneViewerRuntime(): string {
  return `
(function () {
  const projectEl = document.getElementById("project-data");
  const titleEl = document.getElementById("project-title");
  const currentSceneNameEl = document.getElementById("current-scene-name");
  const workspaceEl = document.querySelector(".viewer-workspace");
  const sceneListEl = document.getElementById("scene-list");
  const sceneListToggle = document.getElementById("scene-list-toggle");
  const backButton = document.getElementById("back-button");
  const errorEl = document.getElementById("error-message");

  function showError(message) {
    errorEl.hidden = false;
    errorEl.textContent = message;
  }

  function clearError() {
    errorEl.hidden = true;
    errorEl.textContent = "";
  }

  if (window.__leafletLoadError || !window.L) {
    showError("Leaflet 加载失败，请确认当前浏览器可以访问 CDN。");
    return;
  }

  const project = JSON.parse(projectEl.textContent || "{}");
  const scenes = Array.isArray(project.scenes) ? project.scenes : [];
  const sceneById = new Map(scenes.map((scene) => [scene.id, scene]));
  const history = [];
  let currentSceneId = sceneById.has(project.startSceneId) ? project.startSceneId : scenes[0]?.id;
  let imageLayer = null;
  let hotspotLayer = null;

  titleEl.textContent = project.title || "Interactive Image Map";

  sceneListToggle.addEventListener("click", () => {
    const hidden = workspaceEl.classList.toggle("is-list-hidden");
    sceneListToggle.textContent = hidden ? "显示列表" : "隐藏列表";
    setTimeout(() => {
      if (typeof map.invalidateSize === "function") {
        map.invalidateSize();
      }
    }, 0);
  });

  const map = L.map("map", {
    crs: L.CRS.Simple,
    minZoom: -4,
    maxZoom: 4,
    zoomControl: true,
    doubleClickZoom: true,
    attributionControl: false
  });

  function currentView() {
    const center = map.getCenter();
    return { x: center.lng, y: center.lat, zoom: map.getZoom() };
  }

  function setView(view) {
    map.setView([view.y, view.x], view.zoom);
  }

  function boundsFor(scene) {
    return [[0, 0], [scene.image.height, scene.image.width]];
  }

  function renderSceneList() {
    sceneListEl.replaceChildren();
    scenes.forEach((scene) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = scene.id === currentSceneId ? "scene-item is-active" : "scene-item";
      button.textContent = scene.name;
      button.addEventListener("click", () => {
        if (scene.id === currentSceneId) return;
        history.push({ sceneId: currentSceneId, view: currentView() });
        loadScene(scene.id, { fit: true });
      });
      sceneListEl.append(button);
    });
  }

  function renderHotspots(scene) {
    if (hotspotLayer) {
      hotspotLayer.remove();
    }
    hotspotLayer = L.layerGroup().addTo(map);

    scene.anchors.forEach((anchor) => {
      if (!anchor.region) return;
      const region = anchor.region;
      const rect = L.rectangle(
        [[region.y, region.x], [region.y + region.height, region.x + region.width]],
        {
          className: "hotspot-region",
          color: anchor.style?.color || "#1f7a62",
          weight: 2,
          opacity: 0,
          fillOpacity: 0
        }
      );

      rect.on("mouseover", () => {
        rect.setStyle({ opacity: 0.95, fillOpacity: 0.12 });
      });
      rect.on("mouseout", () => {
        rect.setStyle({ opacity: 0, fillOpacity: 0 });
      });
      rect.on("click", () => {
        const action = anchor.action;
        if (!action || action.type !== "scene") return;
        const targetScene = sceneById.get(action.targetSceneId);
        if (!targetScene) {
          showError("目标 Scene 不存在: " + action.targetSceneId);
          return;
        }
        clearError();
        history.push({ sceneId: currentSceneId, view: currentView() });
        loadScene(action.targetSceneId, { focusAnchorId: action.focusAnchorId, fit: !action.focusAnchorId });
      });

      rect.addTo(hotspotLayer);
    });
  }

  function focusAnchor(scene, anchorId) {
    const anchor = scene.anchors.find((candidate) => candidate.id === anchorId);
    if (!anchor) {
      map.fitBounds(boundsFor(scene));
      return;
    }
    map.setView([anchor.y, anchor.x], anchor.zoom ?? map.getZoom());
  }

  function loadScene(sceneId, options) {
    const scene = sceneById.get(sceneId);
    if (!scene) {
      showError("Scene 不存在: " + sceneId);
      return;
    }

    currentSceneId = scene.id;
    clearError();

    if (imageLayer) {
      imageLayer.remove();
    }

    const bounds = boundsFor(scene);
    imageLayer = L.imageOverlay(scene.image.url, bounds).addTo(map);
    map.setMaxBounds(bounds);

    if (options?.view) {
      setView(options.view);
    } else if (options?.focusAnchorId) {
      focusAnchor(scene, options.focusAnchorId);
    } else if (options?.fit !== false) {
      map.fitBounds(bounds);
    }

    renderHotspots(scene);
    renderSceneList();
    currentSceneNameEl.textContent = scene.name;
    backButton.disabled = history.length === 0;
  }

  backButton.addEventListener("click", () => {
    const previous = history.pop();
    if (!previous) return;
    loadScene(previous.sceneId, { view: previous.view });
  });

  if (!currentSceneId) {
    showError("导出项目中没有可显示的 Scene。");
    return;
  }

  loadScene(currentSceneId, { fit: true });
})();
`;
}
