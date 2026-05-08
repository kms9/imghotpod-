export const SCHEMA_VERSION = "leaflet-image-canvas/v1";
export const MIN_ZOOM = -4;
export const MAX_ZOOM = 4;
export const DEFAULT_ANCHOR_ZOOM = 1;

export type ImageAsset = {
  path: string;
  url: string;
  width: number;
  height: number;
  alt?: string;
};

export type SceneImage = {
  url: string;
  width: number;
  height: number;
  alt?: string;
};

export type ViewState = {
  x: number;
  y: number;
  zoom: number;
};

export type AnchorStyle = {
  color: string;
  size: number;
};

export type HotspotRegion = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type PanelAction = {
  type: "panel";
  content: {
    title: string;
    body: string;
    imageUrl?: string;
  };
};

export type SceneAction = {
  type: "scene";
  targetSceneId: string;
  focusAnchorId?: string;
};

export type UrlAction = {
  type: "url";
  url: string;
  openInNewTab: boolean;
};

export type AnchorAction = PanelAction | SceneAction | UrlAction;

export type Anchor = {
  id: string;
  title: string;
  description: string;
  x: number;
  y: number;
  zoom?: number;
  visibleMinZoom?: number;
  visibleMaxZoom?: number;
  region?: HotspotRegion;
  style: AnchorStyle;
  action: AnchorAction;
};

export type Scene = {
  id: string;
  name: string;
  order: number;
  image: SceneImage;
  initialView?: ViewState;
  anchors: Anchor[];
};

export type InteractiveMapProject = {
  schemaVersion: typeof SCHEMA_VERSION;
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  startSceneId: string;
  scenes: Scene[];
};

export type EditorMode = "edit" | "preview";
export type EditorTool = "select" | "anchor";

export type ValidationIssue = {
  code: string;
  path: string;
  message: string;
  severity: "error" | "warning";
};
