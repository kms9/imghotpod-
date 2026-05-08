import type { Anchor, AnchorAction, InteractiveMapProject, PanelAction, SceneAction, UrlAction } from "./types";

export type PanelActionEffect = {
  type: "panel";
  anchor: Anchor;
  content: PanelAction["content"];
};

export type SceneActionEffect = {
  type: "scene";
  targetSceneId: string;
  focusAnchorId?: string;
};

export type UrlActionEffect = {
  type: "url";
  url: string;
  target: "_self" | "_blank";
};

export type ActionEffect = PanelActionEffect | SceneActionEffect | UrlActionEffect;

export function isExternalUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

export function getUrlOpenTarget(action: UrlAction): "_self" | "_blank" {
  if (isExternalUrl(action.url)) {
    return "_blank";
  }

  return action.openInNewTab ? "_blank" : "_self";
}

export function resolveActionEffect(
  action: AnchorAction,
  anchor: Anchor,
  project: InteractiveMapProject
): ActionEffect | undefined {
  if (action.type === "panel") {
    return {
      type: "panel",
      anchor,
      content: action.content
    };
  }

  if (action.type === "scene") {
    return resolveSceneEffect(action, project);
  }

  return {
    type: "url",
    url: action.url,
    target: getUrlOpenTarget(action)
  };
}

function resolveSceneEffect(action: SceneAction, project: InteractiveMapProject): SceneActionEffect | undefined {
  const targetScene = project.scenes.find((scene) => scene.id === action.targetSceneId);
  if (!targetScene) {
    return undefined;
  }

  const focusAnchorExists = action.focusAnchorId
    ? targetScene.anchors.some((anchor) => anchor.id === action.focusAnchorId)
    : false;

  return {
    type: "scene",
    targetSceneId: action.targetSceneId,
    focusAnchorId: focusAnchorExists ? action.focusAnchorId : undefined
  };
}
