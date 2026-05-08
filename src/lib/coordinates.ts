import type { SceneImage, ViewState } from "./types";

export type ImagePoint = {
  x: number;
  y: number;
};

export type LatLngLike = {
  lat: number;
  lng: number;
};

export type ImageBoundsExpression = [[number, number], [number, number]];

export function imagePointToLatLng(point: ImagePoint): [number, number] {
  return [point.y, point.x];
}

export function latLngToImagePoint(latLng: LatLngLike): ImagePoint {
  return {
    x: Math.round(latLng.lng),
    y: Math.round(latLng.lat)
  };
}

export function getImageBounds(image: Pick<SceneImage, "width" | "height">): ImageBoundsExpression {
  return [
    [0, 0],
    [image.height, image.width]
  ];
}

export function clampImagePoint(point: ImagePoint, image: Pick<SceneImage, "width" | "height">): ImagePoint {
  return {
    x: Math.min(image.width, Math.max(0, point.x)),
    y: Math.min(image.height, Math.max(0, point.y))
  };
}

export function createCenteredView(image: Pick<SceneImage, "width" | "height">, zoom = 0): ViewState {
  return {
    x: Math.round(image.width / 2),
    y: Math.round(image.height / 2),
    zoom
  };
}
