import { describe, expect, it } from "vitest";

import { getUrlOpenTarget } from "./actionRunner";
import { imagePointToLatLng, latLngToImagePoint } from "./coordinates";
import { STATIC_IMAGE_ASSETS } from "./imageManifest";
import { applyDemoAnchors, createHotspotAnchor, createProjectFromImages } from "./project";
import { parseProjectJson, serializeProject, validateProject } from "./validation";
import type { InteractiveMapProject, UrlAction } from "./types";

function cloneProject(project: InteractiveMapProject): InteractiveMapProject {
  return structuredClone(project) as InteractiveMapProject;
}

function completeProject(): InteractiveMapProject {
  return applyDemoAnchors(createProjectFromImages(STATIC_IMAGE_ASSETS, "2026-05-08T00:00:00.000Z"));
}

function issueCodes(project: InteractiveMapProject): Set<string> {
  return new Set(validateProject(project, STATIC_IMAGE_ASSETS, "complete").map((issue) => issue.code));
}

describe("leaflet image canvas project", () => {
  it("creates one Scene per docs/img image and keeps relative image paths", () => {
    const project = createProjectFromImages(STATIC_IMAGE_ASSETS, "2026-05-08T00:00:00.000Z");

    expect(project.scenes).toHaveLength(8);
    expect(project.startSceneId).toBe("scene-01");
    expect(project.scenes.map((scene) => scene.image.url)).toEqual(STATIC_IMAGE_ASSETS.map((image) => image.path));
    expect(project.scenes.every((scene) => scene.image.url.startsWith("docs/img/"))).toBe(true);
  });

  it("creates demo anchors that pass full validation and chain Scene actions", () => {
    const project = completeProject();
    const issues = validateProject(project, STATIC_IMAGE_ASSETS, "complete");

    expect(issues).toEqual([]);
    expect(project.scenes.every((scene) => scene.anchors.length === 5)).toBe(true);

    const sceneActions = project.scenes.map((scene) => scene.anchors.find((anchor) => anchor.action.type === "scene"));
    expect(sceneActions).toHaveLength(8);
    expect(sceneActions[0]?.action).toMatchObject({ type: "scene", targetSceneId: "scene-02" });
    expect(sceneActions[7]?.action).toMatchObject({ type: "scene", targetSceneId: "scene-01" });
  });

  it("does not require every Scene to contain five anchors", () => {
    const project = createProjectFromImages(STATIC_IMAGE_ASSETS, "2026-05-08T00:00:00.000Z");

    expect(validateProject(project, STATIC_IMAGE_ASSETS, "complete")).toEqual([]);
  });

  it("stores and validates rectangular hotspot regions", () => {
    const project = createProjectFromImages(STATIC_IMAGE_ASSETS, "2026-05-08T00:00:00.000Z");
    const scene = project.scenes[0];
    const hotspot = createHotspotAnchor(scene, { x: 100, y: 120, width: 240, height: 160 }, "scene-02");
    project.scenes[0].anchors.push(hotspot);

    expect(hotspot).toMatchObject({
      x: 220,
      y: 200,
      region: { x: 100, y: 120, width: 240, height: 160 },
      action: { type: "scene", targetSceneId: "scene-02" }
    });
    expect(validateProject(project, STATIC_IMAGE_ASSETS, "complete")).toEqual([]);

    const broken = cloneProject(project);
    broken.scenes[0].anchors[0].region = {
      x: broken.scenes[0].image.width - 10,
      y: 0,
      width: 20,
      height: 20
    };
    expect(issueCodes(broken)).toContain("hotspot.out_of_bounds");
  });

  it("converts between image pixel coordinates and Leaflet coordinates", () => {
    expect(imagePointToLatLng({ x: 123, y: 456 })).toEqual([456, 123]);
    expect(latLngToImagePoint({ lat: 456.4, lng: 122.6 })).toEqual({ x: 123, y: 456 });
  });

  it("keeps project.json free of image binaries and runtime image URLs", () => {
    const project = completeProject();
    const json = serializeProject(project);
    const parsed = parseProjectJson(json);

    expect(parsed.issues).toEqual([]);
    expect(parsed.project?.scenes[0]?.image.url).toBe(STATIC_IMAGE_ASSETS[0]?.path);
    expect(json).not.toContain("data:image");
    expect(json).not.toContain("/assets/docs-img");
  });

  it("reports complete validation errors for broken project data", () => {
    const project = completeProject();

    const emptyUrl = cloneProject(project);
    emptyUrl.scenes[0].anchors[0].action = { type: "url", url: "", openInNewTab: true };
    expect(issueCodes(emptyUrl)).toContain("url.empty");

    const outOfBounds = cloneProject(project);
    outOfBounds.scenes[0].anchors[0].x = outOfBounds.scenes[0].image.width + 1;
    expect(issueCodes(outOfBounds)).toContain("anchor.out_of_bounds");

    const duplicateScene = cloneProject(project);
    duplicateScene.scenes[1].id = duplicateScene.scenes[0].id;
    expect(issueCodes(duplicateScene)).toContain("scene.duplicate_id");

    const invalidSceneRef = cloneProject(project);
    invalidSceneRef.scenes[0].anchors[1].action = { type: "scene", targetSceneId: "missing-scene" };
    expect(issueCodes(invalidSceneRef)).toContain("scene_action.invalid_target");

    const invalidFocusRef = cloneProject(project);
    invalidFocusRef.scenes[0].anchors[1].action = {
      type: "scene",
      targetSceneId: "scene-02",
      focusAnchorId: "missing-anchor"
    };
    expect(issueCodes(invalidFocusRef)).toContain("scene_action.invalid_focus_anchor");

    const invalidImage = cloneProject(project);
    invalidImage.scenes[0].image.url = "docs/img/missing.png";
    expect(issueCodes(invalidImage)).toContain("image.missing_source");
  });

  it("uses new tabs for external URL actions and honors internal URL settings", () => {
    const external: UrlAction = { type: "url", url: "https://example.com", openInNewTab: false };
    const internalCurrent: UrlAction = { type: "url", url: "/preview", openInNewTab: false };
    const internalNewTab: UrlAction = { type: "url", url: "/preview", openInNewTab: true };

    expect(getUrlOpenTarget(external)).toBe("_blank");
    expect(getUrlOpenTarget(internalCurrent)).toBe("_self");
    expect(getUrlOpenTarget(internalNewTab)).toBe("_blank");
  });
});
