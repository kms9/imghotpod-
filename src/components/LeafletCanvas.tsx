import L, { type LeafletMouseEvent } from "leaflet";
import { useEffect, useRef, useState } from "react";

import {
  clampImagePoint,
  getImageBounds,
  imagePointToLatLng,
  latLngToImagePoint,
  type ImagePoint
} from "../lib/coordinates";
import { resolveImageUrl } from "../lib/assetResolver";
import {
  MAX_ZOOM,
  MIN_ZOOM,
  type Anchor,
  type EditorMode,
  type EditorTool,
  type HotspotRegion,
  type Scene,
  type ViewState
} from "../lib/types";

export type FocusRequest = {
  sceneId: string;
  anchorId: string;
  nonce: number;
};

export type ViewRequest = {
  sceneId: string;
  nonce: number;
  type: "fit";
} | {
  sceneId: string;
  nonce: number;
  type: "set";
  view: ViewState;
};

type LeafletCanvasProps = {
  scene: Scene | undefined;
  mode: EditorMode;
  selectedTool: EditorTool;
  selectedAnchorId?: string;
  focusRequest?: FocusRequest;
  layoutKey?: string;
  viewRequest?: ViewRequest;
  onCanvasClick: () => void;
  onHotspotCreate: (region: HotspotRegion) => void;
  onAnchorClick: (anchor: Anchor) => void;
  onAnchorMove: (anchor: Anchor, point: ImagePoint) => void;
  onViewChange?: (view: ViewState) => void;
};

function sanitizeHexColor(color: string): string {
  return /^#[0-9a-f]{6}$/i.test(color) ? color : "#1f7a62";
}

function createAnchorIcon(anchor: Anchor, selected: boolean) {
  const size = Math.min(34, Math.max(12, anchor.style.size));
  const color = sanitizeHexColor(anchor.style.color);
  const className = selected ? "anchor-marker anchor-marker--selected" : "anchor-marker";

  return L.divIcon({
    className: "anchor-marker-shell",
    html: `<span class="${className}" style="--anchor-color:${color};--anchor-size:${size}px"></span>`,
    iconSize: [size + 12, size + 12],
    iconAnchor: [(size + 12) / 2, (size + 12) / 2]
  });
}

function anchorVisibleInPreview(anchor: Anchor, zoom: number): boolean {
  const minZoom = anchor.visibleMinZoom ?? MIN_ZOOM;
  const maxZoom = anchor.visibleMaxZoom ?? MAX_ZOOM;
  return zoom >= minZoom && zoom <= maxZoom;
}

function normalizeRegion(start: ImagePoint, end: ImagePoint): HotspotRegion {
  const x = Math.min(start.x, end.x);
  const y = Math.min(start.y, end.y);
  return {
    x,
    y,
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y)
  };
}

function regionToBounds(region: HotspotRegion): [[number, number], [number, number]] {
  return [
    [region.y, region.x],
    [region.y + region.height, region.x + region.width]
  ];
}

export function LeafletCanvas({
  scene,
  mode,
  selectedTool,
  selectedAnchorId,
  focusRequest,
  layoutKey,
  viewRequest,
  onCanvasClick,
  onHotspotCreate,
  onAnchorClick,
  onAnchorMove,
  onViewChange
}: LeafletCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const overlayRef = useRef<L.ImageOverlay | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const drawingRef = useRef<{ start: ImagePoint; rectangle?: L.Rectangle } | null>(null);
  const [spacePanActive, setSpacePanActive] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(0);

  const fitSceneBounds = (map: L.Map, activeScene: Scene, animate = false) => {
    map.fitBounds(L.latLngBounds(getImageBounds(activeScene.image)), {
      animate,
      duration: animate ? 0.25 : 0,
      padding: [24, 24]
    });
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) {
      return;
    }

    const map = L.map(containerRef.current, {
      attributionControl: false,
      boxZoom: false,
      crs: L.CRS.Simple,
      doubleClickZoom: true,
      maxZoom: MAX_ZOOM,
      minZoom: MIN_ZOOM,
      scrollWheelZoom: true,
      wheelPxPerZoomLevel: 80,
      zoomControl: true,
      zoomDelta: 0.5,
      zoomSnap: 0.25
    });

    mapRef.current = map;
    markerLayerRef.current = L.layerGroup().addTo(map);

    const handleZoomEnd = () => setZoomLevel(map.getZoom());
    map.on("zoomend", handleZoomEnd);

    window.setTimeout(() => map.invalidateSize(), 0);

    return () => {
      map.off("zoomend", handleZoomEnd);
      map.remove();
      mapRef.current = null;
      markerLayerRef.current = null;
      overlayRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const container = containerRef.current;
    if (!map || !container) {
      return;
    }

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });

    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !scene || !onViewChange) {
      return;
    }

    const emitView = () => {
      const center = latLngToImagePoint(map.getCenter());
      onViewChange({
        x: center.x,
        y: center.y,
        zoom: map.getZoom()
      });
    };

    map.on("moveend zoomend", emitView);
    emitView();

    return () => {
      map.off("moveend zoomend", emitView);
    };
  }, [onViewChange, scene]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !scene) {
      return;
    }

    if (overlayRef.current) {
      overlayRef.current.removeFrom(map);
      overlayRef.current = null;
    }

    markerLayerRef.current?.clearLayers();

    const bounds = L.latLngBounds(getImageBounds(scene.image));
    overlayRef.current = L.imageOverlay(resolveImageUrl(scene.image.url), bounds).addTo(map);
    map.setMaxBounds(bounds.pad(0.08));
    map.setMinZoom(MIN_ZOOM);
    map.setMaxZoom(MAX_ZOOM);

    map.invalidateSize();
    fitSceneBounds(map, scene);
    setZoomLevel(map.getZoom());
  }, [scene?.id, scene?.image.height, scene?.image.url, scene?.image.width]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !scene || !layoutKey) {
      return;
    }

    map.invalidateSize({ animate: false });
  }, [layoutKey, scene]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !scene) {
      return;
    }

    const handleClick = (event: LeafletMouseEvent) => {
      if (mode !== "edit" || selectedTool !== "select") {
        return;
      }

      onCanvasClick();
    };

    map.on("click", handleClick);
    return () => {
      map.off("click", handleClick);
    };
  }, [mode, onCanvasClick, scene, selectedTool]);

  useEffect(() => {
    if (mode !== "edit" || selectedTool !== "select") {
      setSpacePanActive(false);
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      const isTextInput =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        (target instanceof HTMLElement && target.isContentEditable);

      if (isTextInput || event.code !== "Space") {
        return;
      }

      event.preventDefault();
      setSpacePanActive(true);
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space") {
        setSpacePanActive(false);
      }
    };

    const handleWindowBlur = () => setSpacePanActive(false);

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleWindowBlur);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleWindowBlur);
      setSpacePanActive(false);
    };
  }, [mode, selectedTool]);

  useEffect(() => {
    const map = mapRef.current;
    const container = containerRef.current;
    if (!map || !container) {
      return;
    }

    const shouldUseSketchGestures = mode === "edit" && selectedTool === "select";
    if (!shouldUseSketchGestures) {
      map.scrollWheelZoom.enable();
      return;
    }

    map.scrollWheelZoom.disable();

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      event.stopPropagation();

      const wantsZoom = event.altKey || event.ctrlKey || event.metaKey;
      if (wantsZoom) {
        const delta = event.deltaY > 0 ? -0.25 : 0.25;
        const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, map.getZoom() + delta));
        map.setZoomAround(map.mouseEventToContainerPoint(event), nextZoom, { animate: false });
        return;
      }

      map.panBy([event.deltaX, event.deltaY], {
        animate: false
      });
    };

    container.addEventListener("wheel", handleWheel, { passive: false });

    return () => {
      container.removeEventListener("wheel", handleWheel);
      map.scrollWheelZoom.enable();
    };
  }, [mode, selectedTool]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !scene) {
      return;
    }

    const clearDraft = () => {
      if (drawingRef.current?.rectangle) {
        drawingRef.current.rectangle.removeFrom(map);
      }
      drawingRef.current = null;
      map.dragging.enable();
      map.getContainer().classList.remove("leaflet-canvas--drawing");
    };

    const handleMouseDown = (event: LeafletMouseEvent) => {
      if (mode !== "edit" || selectedTool !== "anchor" || event.originalEvent.button !== 0) {
        return;
      }

      const start = clampImagePoint(latLngToImagePoint(event.latlng), scene.image);
      drawingRef.current = { start };
      map.dragging.disable();
      map.getContainer().classList.add("leaflet-canvas--drawing");
      L.DomEvent.preventDefault(event.originalEvent);
    };

    const handleMouseMove = (event: LeafletMouseEvent) => {
      if (!drawingRef.current) {
        return;
      }

      const current = clampImagePoint(latLngToImagePoint(event.latlng), scene.image);
      const region = normalizeRegion(drawingRef.current.start, current);
      const shouldShowDraft = region.width >= 4 || region.height >= 4;

      if (!shouldShowDraft) {
        return;
      }

      if (!drawingRef.current.rectangle) {
        drawingRef.current.rectangle = L.rectangle(regionToBounds(region), {
          className: "hotspot-region hotspot-region--draft",
          color: "#2d5f9a",
          dashArray: "5 5",
          fillColor: "#2d5f9a",
          fillOpacity: 0.14,
          interactive: false,
          weight: 2
        }).addTo(map);
      } else {
        drawingRef.current.rectangle.setBounds(regionToBounds(region));
      }
    };

    const handleMouseUp = (event: LeafletMouseEvent) => {
      if (!drawingRef.current) {
        return;
      }

      const start = drawingRef.current.start;
      const current = clampImagePoint(latLngToImagePoint(event.latlng), scene.image);
      const region = normalizeRegion(start, current);
      clearDraft();

      if (region.width >= 8 && region.height >= 8) {
        onHotspotCreate({
          x: Math.round(region.x),
          y: Math.round(region.y),
          width: Math.round(region.width),
          height: Math.round(region.height)
        });
      }

      L.DomEvent.stop(event.originalEvent);
    };

    map.on("mousedown", handleMouseDown);
    map.on("mousemove", handleMouseMove);
    map.on("mouseup", handleMouseUp);

    return () => {
      map.off("mousedown", handleMouseDown);
      map.off("mousemove", handleMouseMove);
      map.off("mouseup", handleMouseUp);
      clearDraft();
    };
  }, [mode, onCanvasClick, onHotspotCreate, scene, selectedTool]);

  useEffect(() => {
    const map = mapRef.current;
    const markerLayer = markerLayerRef.current;
    if (!map || !markerLayer || !scene) {
      return;
    }

    markerLayer.clearLayers();

    for (const anchor of scene.anchors) {
      if (mode === "preview" && !anchorVisibleInPreview(anchor, zoomLevel)) {
        continue;
      }

      if (anchor.region) {
        const rectangle = L.rectangle(regionToBounds(anchor.region), {
          className: [
            "hotspot-region",
            anchor.id === selectedAnchorId ? "hotspot-region--selected" : "",
            mode === "preview" ? "hotspot-region--preview" : ""
          ]
            .filter(Boolean)
            .join(" "),
          color: anchor.id === selectedAnchorId ? "#1f7a62" : sanitizeHexColor(anchor.style.color),
          fillColor: sanitizeHexColor(anchor.style.color),
          fillOpacity: mode === "preview" ? 0 : 0.12,
          interactive: true,
          opacity: mode === "preview" ? 0 : 1,
          weight: anchor.id === selectedAnchorId ? 3 : 2
        });

        rectangle.on("mousedown", (event) => {
          L.DomEvent.stopPropagation(event.originalEvent);
        });

        rectangle.on("click", (event) => {
          L.DomEvent.stopPropagation(event.originalEvent);
          onAnchorClick(anchor);
        });

        rectangle.addTo(markerLayer);
      }

      if (anchor.region && mode === "preview") {
        continue;
      }

      const marker = L.marker(L.latLng(imagePointToLatLng(anchor)), {
        draggable: mode === "edit",
        icon: createAnchorIcon(anchor, anchor.id === selectedAnchorId),
        keyboard: true,
        title: anchor.title
      });

      marker.on("click", (event) => {
        L.DomEvent.stopPropagation(event.originalEvent);
        onAnchorClick(anchor);
      });

      if (mode === "edit") {
        marker.on("dragend", () => {
          const point = clampImagePoint(latLngToImagePoint(marker.getLatLng()), scene.image);
          marker.setLatLng(L.latLng(imagePointToLatLng(point)));
          onAnchorMove(anchor, point);
        });
      }

      marker.addTo(markerLayer);
    }
  }, [mode, onAnchorClick, onAnchorMove, scene, selectedAnchorId, zoomLevel]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !scene || !focusRequest || focusRequest.sceneId !== scene.id) {
      return;
    }

    const anchor = scene.anchors.find((item) => item.id === focusRequest.anchorId);
    if (!anchor) {
      return;
    }

    map.flyTo(L.latLng(imagePointToLatLng(anchor)), anchor.zoom ?? map.getZoom(), {
      duration: 0.35
    });
  }, [focusRequest, scene]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !scene || !viewRequest || viewRequest.sceneId !== scene.id) {
      return;
    }

    if (viewRequest.type === "fit") {
      fitSceneBounds(map, scene, true);
      return;
    }

    if (viewRequest.type === "set") {
      map.setView(L.latLng(imagePointToLatLng(viewRequest.view)), viewRequest.view.zoom, {
        animate: true,
        duration: 0.3
      });
    }
  }, [scene, viewRequest]);

  return (
    <div
      ref={containerRef}
      className={[
        "leaflet-canvas",
        mode === "edit" && selectedTool === "select" ? "leaflet-canvas--pan-enabled" : "",
        spacePanActive ? "leaflet-canvas--space-pan" : ""
      ]
        .filter(Boolean)
        .join(" ")}
    />
  );
}
