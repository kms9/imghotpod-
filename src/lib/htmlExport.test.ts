import { describe, expect, it } from "vitest";
import { JSDOM } from "jsdom";

import {
  buildExportedProject,
  createStandaloneHtml,
  exportStandaloneHtml,
  filenameFromTitle,
  LEAFLET_CSS_CDN,
  LEAFLET_JS_CDN,
  safeSerializeJsonForHtml
} from "./htmlExport";
import { STATIC_IMAGE_ASSETS } from "./imageManifest";
import { applyDemoAnchors, createProjectFromImages } from "./project";
import type { Anchor, InteractiveMapProject } from "./types";

function completeProject(): InteractiveMapProject {
  return applyDemoAnchors(createProjectFromImages(STATIC_IMAGE_ASSETS, "2026-05-08T00:00:00.000Z"));
}

describe("standalone HTML export", () => {
  it("builds an exported project with data URL images without mutating the source project", async () => {
    const project = completeProject();
    const originalFirstImageUrl = project.scenes[0].image.url;
    const exportedProject = await buildExportedProject(
      project,
      async (imageUrl) => {
        return `data:image/png;base64,ZmFrZQ==#${imageUrl.length}`;
      },
      "导出标题"
    );

    expect(exportedProject).not.toBe(project);
    expect(exportedProject.title).toBe("导出标题");
    expect(project.title).toBe("Leaflet 图片画布 MVP");
    expect(exportedProject.scenes[0].image.url).toMatch(/^data:image\/png;base64,/);
    expect(project.scenes[0].image.url).toBe(originalFirstImageUrl);
    expect(exportedProject.scenes.map((scene) => scene.image.url)).not.toEqual(
      project.scenes.map((scene) => scene.image.url)
    );
  });

  it("safely serializes JSON for inline HTML script data", () => {
    const serialized = safeSerializeJsonForHtml({
      title: "</script><img src=x onerror=alert(1)>",
      ampersand: "&"
    });

    expect(serialized).not.toContain("</script>");
    expect(serialized).not.toContain("<img");
    expect(serialized).toContain("\\u003C/script\\u003E");
    expect(serialized).toContain("\\u0026");
    expect(JSON.parse(serialized).title).toBe("</script><img src=x onerror=alert(1)>");
  });

  it("rejects image read failures without mutating the source project", async () => {
    const project = completeProject();
    const before = JSON.stringify(project);

    await expect(
      exportStandaloneHtml(project, {
        readImageDataUrl: async () => {
          throw new Error("图片读取失败");
        }
      })
    ).rejects.toThrow("图片读取失败");

    expect(JSON.stringify(project)).toBe(before);
  });

  it("generates HTML with Leaflet CDN, viewer runtime, top bar, and data URL images", async () => {
    const project = completeProject();
    const exportedProject = await buildExportedProject(project, async () => "data:image/png;base64,ZmFrZQ==");
    const html = createStandaloneHtml(exportedProject);

    expect(html).toContain(LEAFLET_CSS_CDN);
    expect(html).toContain(LEAFLET_JS_CDN);
    expect(html).toContain("viewer-topbar");
    expect(html).toContain("scene-list");
    expect(html).toContain("scene-list-toggle");
    expect(html).toContain("Leaflet 加载失败");
    expect(html).toContain("data:image/png;base64,ZmFrZQ==");
    expect(html).not.toContain("project-meta");
    expect(html).not.toContain("8 Scenes");
    expect(html).not.toContain("/assets/docs-img");
    expect(html).not.toContain("docs/img/");
  });

  it("creates safe HTML filenames from export titles", () => {
    expect(filenameFromTitle(" 产品 预览 ")).toBe("产品-预览.html");
    expect(filenameFromTitle('a/b:c*"d')).toBe("a-b-c-d.html");
    expect(filenameFromTitle(" ")).toBe("interactive-map.html");
  });

  it("runs the exported viewer without a dev server and supports image selection, hotspot navigation, and back", async () => {
    const project = createProjectFromImages(STATIC_IMAGE_ASSETS.slice(0, 2), "2026-05-08T00:00:00.000Z");
    const hotspot: Anchor = {
      id: "scene-01-hotspot-01",
      title: "Go",
      description: "",
      x: 50,
      y: 40,
      zoom: 1,
      region: { x: 10, y: 10, width: 80, height: 60 },
      style: { color: "#2d5f9a", size: 16 },
      action: { type: "scene", targetSceneId: "scene-02" }
    };
    project.scenes[0].anchors.push(hotspot);

    const exportedProject = await buildExportedProject(project, async (imageUrl) => {
      return imageUrl.endsWith("(1).png") ? "data:image/png;base64,scene01" : "data:image/png;base64,scene02";
    });
    const dom = new JSDOM(createStandaloneHtml(exportedProject), { runScripts: "outside-only" });
    const imageOverlayUrls: string[] = [];
    const rectangles: Array<{ handlers: Record<string, () => void> }> = [];
    let center = { lat: 0, lng: 0 };
    let zoom = 0;

    const fakeMap = {
      setMaxBounds: () => fakeMap,
      invalidateSize: () => fakeMap,
      fitBounds: (bounds: [[number, number], [number, number]]) => {
        center = {
          lat: (bounds[0][0] + bounds[1][0]) / 2,
          lng: (bounds[0][1] + bounds[1][1]) / 2
        };
        zoom = 0;
        return fakeMap;
      },
      setView: (latLng: [number, number], nextZoom: number) => {
        center = { lat: latLng[0], lng: latLng[1] };
        zoom = nextZoom;
        return fakeMap;
      },
      getCenter: () => center,
      getZoom: () => zoom
    };

    const fakeLeaflet = {
      CRS: { Simple: {} },
      map: () => fakeMap,
      imageOverlay: (url: string) => {
        imageOverlayUrls.push(url);
        return {
          addTo: () => undefined,
          remove: () => undefined
        };
      },
      layerGroup: () => ({
        addTo: () => ({
          remove: () => undefined
        })
      }),
      rectangle: () => {
        const rectangle = {
          handlers: {} as Record<string, () => void>,
          on(eventName: string, handler: () => void) {
            rectangle.handlers[eventName] = handler;
          },
          setStyle: () => undefined,
          addTo: () => undefined
        };
        rectangles.push(rectangle);
        return rectangle;
      }
    };

    Object.defineProperty(dom.window, "L", { value: fakeLeaflet, configurable: true });
    const scripts = Array.from(dom.window.document.querySelectorAll("script")) as HTMLScriptElement[];
    const runtime = scripts.at(-1)?.textContent;
    expect(runtime).toBeTruthy();
    dom.window.eval(runtime ?? "");

    expect(imageOverlayUrls.at(-1)).toBe("data:image/png;base64,scene01");
    expect(dom.window.document.getElementById("project-title")?.textContent).toBe(project.title);
    const workspace = dom.window.document.querySelector(".viewer-workspace");
    const toggle = dom.window.document.getElementById("scene-list-toggle") as HTMLButtonElement;
    toggle.click();
    expect(workspace?.classList.contains("is-list-hidden")).toBe(true);
    expect(toggle.textContent).toBe("显示列表");

    const sceneButtons = Array.from(dom.window.document.querySelectorAll(".scene-item")) as HTMLButtonElement[];
    sceneButtons[1].click();
    expect(imageOverlayUrls.at(-1)).toBe("data:image/png;base64,scene02");

    dom.window.document.getElementById("back-button")?.click();
    expect(imageOverlayUrls.at(-1)).toBe("data:image/png;base64,scene01");

    rectangles.at(-1)?.handlers.click();
    expect(imageOverlayUrls.at(-1)).toBe("data:image/png;base64,scene02");
  });
});
