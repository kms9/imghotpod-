import { isDocsImagePath, isRuntimeImageUrl } from "./assetResolver";
import {
  MAX_ZOOM,
  MIN_ZOOM,
  SCHEMA_VERSION,
  type Anchor,
  type ImageAsset,
  type InteractiveMapProject,
  type Scene,
  type ValidationIssue,
  type ViewState
} from "./types";

export type ValidationMode = "draft" | "complete";

function issue(code: string, path: string, message: string): ValidationIssue {
  return {
    code,
    path,
    message,
    severity: "error"
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function validateViewState(
  value: ViewState | undefined,
  path: string,
  image: Scene["image"],
  issues: ValidationIssue[]
) {
  if (!value) {
    return;
  }

  if (value.x < 0 || value.x > image.width || value.y < 0 || value.y > image.height) {
    issues.push(issue("view.out_of_bounds", path, "视角坐标必须在图片范围内"));
  }

  if (value.zoom < MIN_ZOOM || value.zoom > MAX_ZOOM) {
    issues.push(issue("view.zoom_out_of_range", path, "视角 zoom 必须在允许范围内"));
  }
}

function validateAnchorBounds(anchor: Anchor, scene: Scene, path: string, issues: ValidationIssue[]) {
  if (anchor.x < 0 || anchor.x > scene.image.width || anchor.y < 0 || anchor.y > scene.image.height) {
    issues.push(issue("anchor.out_of_bounds", path, "锚点坐标必须在图片范围内"));
  }

  if (anchor.zoom !== undefined && (anchor.zoom < MIN_ZOOM || anchor.zoom > MAX_ZOOM)) {
    issues.push(issue("anchor.zoom_out_of_range", path, "锚点 zoom 必须在允许范围内"));
  }

  if (
    anchor.visibleMinZoom !== undefined &&
    (anchor.visibleMinZoom < MIN_ZOOM || anchor.visibleMinZoom > MAX_ZOOM)
  ) {
    issues.push(issue("anchor.visible_min_zoom_out_of_range", path, "最小可见 zoom 必须在允许范围内"));
  }

  if (
    anchor.visibleMaxZoom !== undefined &&
    (anchor.visibleMaxZoom < MIN_ZOOM || anchor.visibleMaxZoom > MAX_ZOOM)
  ) {
    issues.push(issue("anchor.visible_max_zoom_out_of_range", path, "最大可见 zoom 必须在允许范围内"));
  }

  if (
    anchor.visibleMinZoom !== undefined &&
    anchor.visibleMaxZoom !== undefined &&
    anchor.visibleMinZoom > anchor.visibleMaxZoom
  ) {
    issues.push(issue("anchor.visible_zoom_invalid", path, "最小可见 zoom 不能大于最大可见 zoom"));
  }

  if (!anchor.region) {
    return;
  }

  if (
    !isFiniteNumber(anchor.region.x) ||
    !isFiniteNumber(anchor.region.y) ||
    !isFiniteNumber(anchor.region.width) ||
    !isFiniteNumber(anchor.region.height)
  ) {
    issues.push(issue("hotspot.invalid_region", `${path}.region`, "热点区域必须包含数字 x/y/width/height"));
    return;
  }

  if (anchor.region.width <= 0 || anchor.region.height <= 0) {
    issues.push(issue("hotspot.invalid_size", `${path}.region`, "热点区域宽高必须大于 0"));
  }

  if (
    anchor.region.x < 0 ||
    anchor.region.y < 0 ||
    anchor.region.x + anchor.region.width > scene.image.width ||
    anchor.region.y + anchor.region.height > scene.image.height
  ) {
    issues.push(issue("hotspot.out_of_bounds", `${path}.region`, "热点区域必须在图片范围内"));
  }
}

function validateAction(
  anchor: Anchor,
  project: InteractiveMapProject,
  sceneById: Map<string, Scene>,
  path: string,
  issues: ValidationIssue[]
) {
  const action = anchor.action;

  if (action.type === "panel") {
    if (!action.content.title.trim()) {
      issues.push(issue("panel.title_required", `${path}.action.content.title`, "panel action 需要标题"));
    }
    return;
  }

  if (action.type === "url") {
    const url = action.url.trim();
    if (!url) {
      issues.push(issue("url.empty", `${path}.action.url`, "url action 不能为空"));
      return;
    }

    if (/^javascript:/i.test(url)) {
      issues.push(issue("url.invalid_protocol", `${path}.action.url`, "url action 不允许 javascript 协议"));
    }
    return;
  }

  const targetScene = sceneById.get(action.targetSceneId);
  if (!targetScene) {
    issues.push(issue("scene_action.invalid_target", `${path}.action.targetSceneId`, "scene action 目标 Scene 不存在"));
    return;
  }

  if (action.focusAnchorId) {
    const focusAnchor = targetScene.anchors.find((targetAnchor) => targetAnchor.id === action.focusAnchorId);
    if (!focusAnchor) {
      issues.push(
        issue("scene_action.invalid_focus_anchor", `${path}.action.focusAnchorId`, "focusAnchorId 必须属于目标 Scene")
      );
    }
  }
}

export function validateProject(
  project: InteractiveMapProject,
  images: ImageAsset[],
  mode: ValidationMode
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const imageByPath = new Map(images.map((image) => [image.path, image]));
  const sceneById = new Map<string, Scene>();
  const anchorIds = new Set<string>();
  const sceneIds = new Set<string>();

  if (project.schemaVersion !== SCHEMA_VERSION) {
    issues.push(issue("project.schema_version", "schemaVersion", "schemaVersion 不匹配"));
  }

  if (!project.startSceneId) {
    issues.push(issue("project.start_scene_required", "startSceneId", "必须指定起始 Scene"));
  }

  for (const [sceneIndex, scene] of project.scenes.entries()) {
    const scenePath = `scenes.${sceneIndex}`;

    if (sceneIds.has(scene.id)) {
      issues.push(issue("scene.duplicate_id", `${scenePath}.id`, "Scene ID 必须唯一"));
    }
    sceneIds.add(scene.id);
    sceneById.set(scene.id, scene);

    if (!isDocsImagePath(scene.image.url)) {
      issues.push(issue("image.invalid_path", `${scenePath}.image.url`, "图片路径必须指向 docs/img 下的 PNG"));
    }

    if (isRuntimeImageUrl(scene.image.url)) {
      issues.push(issue("image.runtime_url", `${scenePath}.image.url`, "项目数据不能保存运行时 URL 或 data URL"));
    }

    const sourceImage = imageByPath.get(scene.image.url);
    if (!sourceImage) {
      issues.push(issue("image.missing_source", `${scenePath}.image.url`, "图片路径不在当前 docs/img 图片列表中"));
    } else if (sourceImage.width !== scene.image.width || sourceImage.height !== scene.image.height) {
      issues.push(issue("image.dimension_mismatch", `${scenePath}.image`, "图片元信息与原始图片不一致"));
    }

    validateViewState(scene.initialView, `${scenePath}.initialView`, scene.image, issues);

    for (const [anchorIndex, anchor] of scene.anchors.entries()) {
      const anchorPath = `${scenePath}.anchors.${anchorIndex}`;
      if (anchorIds.has(anchor.id)) {
        issues.push(issue("anchor.duplicate_id", `${anchorPath}.id`, "Anchor ID 必须在项目内唯一"));
      }
      anchorIds.add(anchor.id);
      validateAnchorBounds(anchor, scene, anchorPath, issues);
    }
  }

  if (!project.scenes.some((scene) => scene.id === project.startSceneId)) {
    issues.push(issue("project.invalid_start_scene", "startSceneId", "起始 Scene 不存在"));
  }

  if (mode === "draft") {
    return issues;
  }

  const projectImagePaths = new Set(project.scenes.map((scene) => scene.image.url));
  for (const image of images) {
    if (!projectImagePaths.has(image.path)) {
      issues.push(issue("project.missing_scene_for_image", "scenes", `缺少图片 ${image.path} 对应的 Scene`));
    }
  }

  if (project.scenes.length !== images.length) {
    issues.push(issue("project.scene_count", "scenes", "Scene 数量必须覆盖 docs/img 当前全部图片"));
  }

  for (const [sceneIndex, scene] of project.scenes.entries()) {
    const scenePath = `scenes.${sceneIndex}`;
    for (const [anchorIndex, anchor] of scene.anchors.entries()) {
      validateAction(anchor, project, sceneById, `${scenePath}.anchors.${anchorIndex}`, issues);
    }
  }

  return issues;
}

export function parseProjectJson(text: string): { project?: InteractiveMapProject; issues: ValidationIssue[] } {
  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    return {
      issues: [issue("json.invalid", "project.json", "project.json 不是合法 JSON")]
    };
  }

  const issues: ValidationIssue[] = [];
  if (!isObject(payload)) {
    return {
      issues: [issue("json.invalid_root", "project.json", "project.json 根节点必须是对象")]
    };
  }

  if (payload.schemaVersion !== SCHEMA_VERSION) {
    issues.push(issue("project.schema_version", "schemaVersion", "schemaVersion 不匹配"));
  }

  if (typeof payload.id !== "string") {
    issues.push(issue("project.id_required", "id", "项目 ID 必须是字符串"));
  }

  if (typeof payload.title !== "string") {
    issues.push(issue("project.title_required", "title", "项目标题必须是字符串"));
  }

  if (typeof payload.startSceneId !== "string") {
    issues.push(issue("project.start_scene_required", "startSceneId", "起始 Scene 必须是字符串"));
  }

  if (!Array.isArray(payload.scenes)) {
    issues.push(issue("project.scenes_required", "scenes", "scenes 必须是数组"));
  }

  if (issues.length > 0) {
    return { issues };
  }

  const project = payload as InteractiveMapProject;
  for (const [sceneIndex, scene] of project.scenes.entries()) {
    const scenePath = `scenes.${sceneIndex}`;
    if (!isObject(scene)) {
      issues.push(issue("scene.invalid", scenePath, "Scene 必须是对象"));
      continue;
    }

    if (typeof scene.id !== "string" || typeof scene.name !== "string") {
      issues.push(issue("scene.invalid_identity", scenePath, "Scene 必须包含 id 和 name"));
    }

    if (!isObject(scene.image) || typeof scene.image.url !== "string") {
      issues.push(issue("image.invalid", `${scenePath}.image`, "Scene image 必须包含 url"));
    } else if (!isFiniteNumber(scene.image.width) || !isFiniteNumber(scene.image.height)) {
      issues.push(issue("image.invalid_dimensions", `${scenePath}.image`, "Scene image 必须包含 width 和 height"));
    }

    if (!Array.isArray(scene.anchors)) {
      issues.push(issue("anchors.invalid", `${scenePath}.anchors`, "anchors 必须是数组"));
      continue;
    }

    for (const [anchorIndex, anchor] of scene.anchors.entries()) {
      const anchorPath = `${scenePath}.anchors.${anchorIndex}`;
      if (!isObject(anchor) || typeof anchor.id !== "string" || !isFiniteNumber(anchor.x) || !isFiniteNumber(anchor.y)) {
        issues.push(issue("anchor.invalid", anchorPath, "锚点必须包含 id、x 和 y"));
        continue;
      }

      if (
        "region" in anchor &&
        anchor.region !== undefined &&
        (!isObject(anchor.region) ||
          !isFiniteNumber(anchor.region.x) ||
          !isFiniteNumber(anchor.region.y) ||
          !isFiniteNumber(anchor.region.width) ||
          !isFiniteNumber(anchor.region.height))
      ) {
        issues.push(issue("hotspot.invalid_region", `${anchorPath}.region`, "热点区域必须包含数字 x/y/width/height"));
      }
    }
  }

  return {
    project: issues.length === 0 ? project : undefined,
    issues
  };
}

export function serializeProject(project: InteractiveMapProject): string {
  const cleanProject: InteractiveMapProject = {
    ...project,
    scenes: project.scenes.map((scene) => ({
      ...scene,
      image: {
        url: scene.image.url,
        width: scene.image.width,
        height: scene.image.height,
        alt: scene.image.alt
      },
      anchors: scene.anchors.map((anchor) => ({
        ...anchor,
        style: { ...anchor.style },
        action: { ...anchor.action }
      }))
    }))
  };

  return `${JSON.stringify(cleanProject, null, 2)}\n`;
}
