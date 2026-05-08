import { createCenteredView } from "./coordinates";
import type { ImagePoint } from "./coordinates";
import {
  DEFAULT_ANCHOR_ZOOM,
  MAX_ZOOM,
  MIN_ZOOM,
  SCHEMA_VERSION,
  type Anchor,
  type AnchorAction,
  type HotspotRegion,
  type ImageAsset,
  type ImageAsset as ProjectImageAsset,
  type InteractiveMapProject,
  type Scene
} from "./types";

function timestamp(): string {
  return new Date().toISOString();
}

function padIndex(index: number): string {
  return String(index + 1).padStart(2, "0");
}

function sceneNameFromPath(path: string, index: number): string {
  const fallback = `Scene ${padIndex(index)}`;
  const fileName = path.split("/").pop();
  return fileName ? fileName.replace(/\.png$/i, "") : fallback;
}

function sceneId(index: number): string {
  return `scene-${padIndex(index)}`;
}

export function createPanelAction(title = "新锚点"): AnchorAction {
  return {
    type: "panel",
    content: {
      title,
      body: ""
    }
  };
}

export function createSceneAction(targetSceneId: string): AnchorAction {
  return {
    type: "scene",
    targetSceneId,
    focusAnchorId: undefined
  };
}

export function createDefaultAnchor(scene: Scene, point: ImagePoint, index = scene.anchors.length + 1): Anchor {
  return {
    id: `${scene.id}-anchor-${String(index).padStart(2, "0")}`,
    title: `锚点 ${index}`,
    description: "",
    x: Math.round(point.x),
    y: Math.round(point.y),
    zoom: DEFAULT_ANCHOR_ZOOM,
    visibleMinZoom: MIN_ZOOM,
    visibleMaxZoom: MAX_ZOOM,
    style: {
      color: "#1f7a62",
      size: 18
    },
    action: createPanelAction(`锚点 ${index}`)
  };
}

export function createHotspotAnchor(
  scene: Scene,
  region: HotspotRegion,
  targetSceneId: string,
  index = scene.anchors.length + 1
): Anchor {
  const x = Math.round(region.x + region.width / 2);
  const y = Math.round(region.y + region.height / 2);

  return {
    id: `${scene.id}-hotspot-${String(index).padStart(2, "0")}`,
    title: `热点 ${index}`,
    description: "",
    x,
    y,
    zoom: DEFAULT_ANCHOR_ZOOM,
    visibleMinZoom: MIN_ZOOM,
    visibleMaxZoom: MAX_ZOOM,
    region: {
      x: Math.round(region.x),
      y: Math.round(region.y),
      width: Math.round(region.width),
      height: Math.round(region.height)
    },
    style: {
      color: "#2d5f9a",
      size: 16
    },
    action: createSceneAction(targetSceneId)
  };
}

export function createProjectFromImages(images: ImageAsset[], now = timestamp()): InteractiveMapProject {
  const scenes = images.map<Scene>((image, index) => ({
    id: sceneId(index),
    name: sceneNameFromPath(image.path, index),
    order: index + 1,
    image: {
      url: image.path,
      width: image.width,
      height: image.height,
      alt: image.alt
    },
    initialView: createCenteredView(image, 0),
    anchors: []
  }));

  return {
    schemaVersion: SCHEMA_VERSION,
    id: "project-leaflet-image-canvas",
    title: "Leaflet 图片画布 MVP",
    createdAt: now,
    updatedAt: now,
    startSceneId: scenes[0]?.id ?? "",
    scenes
  };
}

export function updateProject(project: InteractiveMapProject, patch: Partial<InteractiveMapProject>): InteractiveMapProject {
  return {
    ...project,
    ...patch,
    updatedAt: timestamp()
  };
}

export function updateScene(
  project: InteractiveMapProject,
  sceneIdValue: string,
  updater: (scene: Scene) => Scene
): InteractiveMapProject {
  return updateProject(project, {
    scenes: project.scenes.map((scene) => (scene.id === sceneIdValue ? updater(scene) : scene))
  });
}

export function addAnchor(project: InteractiveMapProject, sceneIdValue: string, anchor: Anchor): InteractiveMapProject {
  return updateScene(project, sceneIdValue, (scene) => ({
    ...scene,
    anchors: [...scene.anchors, anchor]
  }));
}

export function updateAnchor(
  project: InteractiveMapProject,
  sceneIdValue: string,
  anchorId: string,
  patch: Partial<Anchor>
): InteractiveMapProject {
  return updateScene(project, sceneIdValue, (scene) => ({
    ...scene,
    anchors: scene.anchors.map((anchor) => (anchor.id === anchorId ? { ...anchor, ...patch } : anchor))
  }));
}

export function deleteAnchor(
  project: InteractiveMapProject,
  sceneIdValue: string,
  anchorId: string
): InteractiveMapProject {
  return updateScene(project, sceneIdValue, (scene) => ({
    ...scene,
    anchors: scene.anchors.filter((anchor) => anchor.id !== anchorId)
  }));
}

export function createActionForType(type: AnchorAction["type"], project: InteractiveMapProject): AnchorAction {
  if (type === "scene") {
    return {
      type: "scene",
      targetSceneId: project.startSceneId,
      focusAnchorId: undefined
    };
  }

  if (type === "url") {
    return {
      type: "url",
      url: "",
      openInNewTab: true
    };
  }

  return createPanelAction();
}

export function applyImageAssetsToProject(
  project: InteractiveMapProject,
  images: ProjectImageAsset[]
): InteractiveMapProject {
  const imageByPath = new Map(images.map((image) => [image.path, image]));

  return {
    ...project,
    scenes: project.scenes.map((scene) => {
      const image = imageByPath.get(scene.image.url);
      if (!image) {
        return scene;
      }

      return {
        ...scene,
        image: {
          url: image.path,
          width: image.width,
          height: image.height,
          alt: image.alt
        }
      };
    })
  };
}

export function applyDemoAnchors(project: InteractiveMapProject): InteractiveMapProject {
  const demoPositions = [
    [0.18, 0.24],
    [0.44, 0.3],
    [0.68, 0.42],
    [0.32, 0.66],
    [0.78, 0.72]
  ] as const;

  return updateProject(project, {
    scenes: project.scenes.map((scene, sceneIndex, scenes) => {
      const nextScene = scenes[(sceneIndex + 1) % scenes.length];
      const anchors = demoPositions.map<Anchor>((position, anchorIndex) => {
        const id = `${scene.id}-demo-anchor-${String(anchorIndex + 1).padStart(2, "0")}`;
        const x = Math.round(scene.image.width * position[0]);
        const y = Math.round(scene.image.height * position[1]);
        const title = `Scene ${padIndex(sceneIndex)}.${anchorIndex + 1}`;
        let action: AnchorAction = {
          type: "panel",
          content: {
            title,
            body: `${scene.name} 的演示信息`
          }
        };

        if (anchorIndex === 1) {
          action = {
            type: "scene",
            targetSceneId: nextScene?.id ?? project.startSceneId
          };
        }

        if (anchorIndex === 2) {
          action = {
            type: "url",
            url: "https://example.com",
            openInNewTab: true
          };
        }

        return {
          id,
          title,
          description: "",
          x,
          y,
          zoom: DEFAULT_ANCHOR_ZOOM,
          visibleMinZoom: MIN_ZOOM,
          visibleMaxZoom: MAX_ZOOM,
          style: {
            color: anchorIndex === 1 ? "#2d5f9a" : anchorIndex === 2 ? "#9a5d2d" : "#1f7a62",
            size: 18
          },
          action
        };
      });

      return {
        ...scene,
        anchors
      };
    })
  });
}
