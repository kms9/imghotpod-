下面是一版 **Leaflet-only MVP 需求文档 + 技术文档 v0.1**。我把之前未确定的问题都收敛成了推荐方案：**先不做 GSAP，不做复杂叙事动画，不做后台 CMS，先做三张图片的可编辑交互地图和可导出的只读展示端。**

---

# 一、MVP 产品需求文档 PRD

## 1. 项目定位

项目名称暂定为：**Interactive Image Map MVP**

目标是做一个基于 Leaflet 的静态图片交互编辑器，让用户可以在至少三张图片上添加锚点、配置点击行为，并导出一个可独立展示的只读效果。

Leaflet 官方本身支持“非地理地图”场景，例如大扫描图、游戏地图等，并推荐使用 `L.CRS.Simple` 建立简单平面坐标系，再用 `L.ImageOverlay` 把图片放入指定 bounds 中；这正好匹配我们要做的“静态图片地图化”需求。([Leaflet][1])

---

## 2. MVP 核心目标

### 必须实现

1. 支持创建一个项目。
2. 项目内至少支持 **3 张图片**，每张图片作为一个独立 Scene。
3. 每张图片可以：

   * 缩放
   * 拖拽
   * 添加锚点
   * 拖动锚点
   * 删除锚点
   * 编辑锚点标题、描述、类型和点击行为
4. 支持锚点点击后：

   * 打开详情面板
   * 跳转到另一张图片 Scene
   * 打开外部 / 内部链接
5. 支持导出：

   * `project.json`
   * 只读展示页面所需配置
6. 支持导入已有 `project.json` 继续编辑。
7. 支持预览展示效果。

---

## 3. 暂不做的内容

MVP 阶段不做：

* GSAP 镜头编排
* 自动播放讲解路径
* AI 自动识别锚点
* 后台 CMS
* 多人协作
* 权限系统
* 复杂瓦片地图
* 视频时间点跳转
* 复杂知识图谱关系线
* 实时保存到数据库

原因是：当前最重要的是验证 **图片坐标系统、编辑器、锚点配置、三图切换、导出展示** 这条主链路。

---

## 4. 用户角色

| 角色  | 说明                          |
| --- | --------------------------- |
| 编辑者 | 上传图片、添加锚点、配置跳转、导出项目         |
| 观看者 | 打开导出的展示页面，浏览图片并点击锚点         |
| 开发者 | 接入项目数据、扩展 action 类型、后续接 CMS |

---

## 5. 核心使用流程

### 编辑流程

1. 用户进入编辑器。
2. 创建新项目。
3. 添加至少 3 张图片：

   * 总览图
   * 局部图 A
   * 局部图 B
4. 选择某张图片进入编辑。
5. 在图片上点击，新增锚点。
6. 拖动锚点调整位置。
7. 在右侧面板编辑锚点信息。
8. 配置锚点点击行为。
9. 点击预览。
10. 导出项目。

### 展示流程

1. 用户打开展示页面。
2. 默认进入第一张图片。
3. 用户拖拽 / 缩放图片。
4. 用户点击锚点。
5. 系统根据锚点 action 执行：

   * 打开详情面板
   * 切换到另一张图片
   * 打开链接

---

## 6. 页面结构

### 编辑器页面

建议布局：

```text
┌──────────────────────────────────────────────┐
│ 顶部工具栏：项目名 / 导入 / 导出 / 预览 / 模式切换 │
├──────────────┬───────────────────┬───────────┤
│ Scene 列表    │ Leaflet 图片画布     │ 属性面板   │
│ - 图片 1      │                   │ 锚点配置   │
│ - 图片 2      │                   │ Scene 配置 │
│ - 图片 3      │                   │ 校验结果   │
└──────────────┴───────────────────┴───────────┘
```

### 展示页面

建议布局：

```text
┌──────────────────────────────────────────────┐
│ 顶部：项目标题 / Scene 切换 / 返回总览          │
├──────────────────────────────┬───────────────┤
│ Leaflet 展示画布               │ 详情面板       │
│ 锚点 / 图片 / 缩放 / 拖拽        │ 可展开/收起     │
└──────────────────────────────┴───────────────┘
```

---

## 7. 功能需求

## FR-001 项目管理

编辑器需要支持：

* 创建项目
* 修改项目名称
* 导入 `project.json`
* 导出 `project.json`
* 进入预览模式

推荐方案：**MVP 不接后端，全部在浏览器内完成。**

本地编辑数据可以先存在前端状态和 `localStorage` 中，导出时生成完整 JSON 文件。

---

## FR-002 Scene 管理

每张图片是一个 Scene。

每个项目至少包含 3 个 Scene。

Scene 字段包括：

* Scene ID
* Scene 标题
* 图片地址
* 图片原始宽度
* 图片原始高度
* 默认视角
* 锚点列表

推荐方案：**Scene 是一级数据结构，不要把三张图片做成三个完全独立项目。**

这样后续才能实现“点击锚点进入另一张图”。

---

## FR-003 图片显示

每个 Scene 使用 Leaflet 加载为静态图片地图。

推荐方案：

* MVP 使用 `L.ImageOverlay`
* 使用 `L.CRS.Simple`
* 图片 bounds 固定为：

```js
[
  [0, 0],
  [imageHeight, imageWidth]
]
```

Leaflet 官方 `ImageOverlay` 的创建方式就是传入图片 URL 和对应 bounds；这适合 MVP 的单图显示。([Leaflet][2])

---

## FR-004 图片拖拽与缩放

展示端和编辑端都需要支持：

* 鼠标拖拽
* 触控拖拽
* 滚轮缩放
* 双击缩放
* 适配容器大小

推荐方案：

* `minZoom` 根据图片尺寸自动计算
* `maxZoom` 初版固定为 `4`
* 打开 Scene 时自动 `fitBounds`

Leaflet 的 `fitBounds` 可用于显示完整范围，`flyTo` 可用于平滑移动到指定中心和缩放等级。([Leaflet][1]) ([Leaflet][2])

---

## FR-005 锚点新增

编辑模式下，用户点击图片空白区域，可以新增锚点。

新增锚点默认字段：

```json
{
  "title": "新锚点",
  "description": "",
  "x": 0,
  "y": 0,
  "zoom": 2,
  "action": {
    "type": "panel"
  }
}
```

推荐方案：**锚点坐标统一保存为图片像素坐标 `x/y`。**

不要保存百分比，也不要直接保存 Leaflet 的 `[lat, lng]`。Leaflet 在 `CRS.Simple` 下仍然使用 `[y, x]` 风格的坐标顺序，官方文档也明确提醒这里容易和 `[x, y]` 混淆。([Leaflet][1])

---

## FR-006 锚点拖动

编辑模式下，锚点必须可以拖动。

拖动结束后更新锚点的 `x/y` 坐标。

Leaflet Marker 原生支持 `draggable` 选项，可以设置 marker 是否支持鼠标或触控拖动。([Leaflet][2])

---

## FR-007 锚点属性编辑

右侧属性面板支持编辑：

| 字段             | 是否必填  | 说明                      |
| -------------- | ----- | ----------------------- |
| title          | 是     | 锚点标题                    |
| description    | 否     | 详情面板描述                  |
| x              | 是     | 图片像素坐标 x                |
| y              | 是     | 图片像素坐标 y                |
| zoom           | 是     | 点击后聚焦缩放等级               |
| visibleMinZoom | 否     | 低于该 zoom 不显示            |
| visibleMaxZoom | 否     | 高于该 zoom 不显示            |
| action.type    | 是     | 点击行为                    |
| action payload | 视类型而定 | 例如目标 Scene ID、URL、内容 ID |

---

## FR-008 锚点点击行为

MVP 只保留 3 种 action。

### 1. panel

点击后打开右侧详情面板。

```json
{
  "type": "panel",
  "content": {
    "title": "知识点 A",
    "body": "这里是说明内容"
  }
}
```

### 2. scene

点击后切换到另一张图片。

```json
{
  "type": "scene",
  "targetSceneId": "scene_detail_a",
  "focusAnchorId": "anchor_003"
}
```

### 3. url

点击后打开一个链接。

```json
{
  "type": "url",
  "url": "/course/chapter-1",
  "openInNewTab": false
}
```

推荐方案：**MVP 不做 videoTime、step、route、modal-image 等复杂类型。**

先用这三种覆盖核心场景。

---

## FR-009 展示端预览

编辑器中点击“预览”，进入只读模式。

只读模式下：

* 不允许新增锚点
* 不允许拖动锚点
* 不显示编辑面板
* 点击锚点执行 action
* 支持返回编辑器

---

## FR-010 导出

MVP 导出两种内容：

### 第一阶段必须支持

导出：

```text
project.json
```

这个文件包含：

* 项目信息
* Scene 列表
* 图片元信息
* 锚点信息
* action 配置

### 第二阶段建议支持

导出：

```text
interactive-map-export.zip
├── index.html
├── assets/
│   ├── scene-1.png
│   ├── scene-2.png
│   └── scene-3.png
├── project.json
└── viewer.js
```

推荐方案：**先做 JSON 导出 + 内置展示端预览，再做静态 zip 导出。**

这样可以先验证数据结构，不会过早卡在打包细节上。

---

## 8. 验收标准

MVP 完成的最低验收标准：

1. 可以创建一个包含 3 张图片的项目。
2. 每张图片都能正常显示、拖拽、缩放。
3. 每张图片至少能添加 5 个锚点。
4. 锚点可以拖动并更新坐标。
5. 锚点可以配置 `panel / scene / url` 三种行为。
6. 从图片 1 的锚点可以跳到图片 2。
7. 从图片 2 的锚点可以跳到图片 3。
8. 展示模式下不能编辑锚点。
9. 导出的 `project.json` 再次导入后，数据不丢失。
10. 只读展示端可以根据导出的 JSON 正确渲染。

---

# 二、技术文档 TDD

## 1. 技术选型

推荐技术栈：

| 模块   | 推荐方案                      | 原因                            |
| ---- | ------------------------- | ----------------------------- |
| 前端框架 | React + TypeScript        | 方便做编辑器状态和属性面板                 |
| 构建工具 | Vite                      | 轻量，适合 MVP                     |
| 地图引擎 | Leaflet                   | 已支持图片、Marker、拖拽、缩放            |
| 动画   | 暂不引入 GSAP                 | MVP 阶段用 Leaflet 原生能力          |
| 数据格式 | 自定义 JSON Schema           | 比 GeoJSON 更适合存 action/content |
| 样式   | CSS Modules / Tailwind 均可 | 不影响核心                         |
| 存储   | localStorage + JSON 文件    | MVP 不接后端                      |

建议在 React 项目里**直接封装原生 Leaflet 实例**，不强依赖 React-Leaflet。原因是编辑器里会频繁改变 map、marker、image overlay 等实例状态，而 React-Leaflet 的 `MapContainer` props 除了 children 之外在创建后是不可变的，后续变化不会自动影响已创建的 Leaflet Map 实例。([react-leaflet.js.org][3])

---

## 2. 总体架构

```text
src/
├── app/
│   ├── EditorPage.tsx
│   ├── ViewerPage.tsx
│   └── PreviewPage.tsx
├── components/
│   ├── SceneList.tsx
│   ├── Toolbar.tsx
│   ├── AnchorPropertyPanel.tsx
│   └── DetailPanel.tsx
├── leaflet/
│   ├── createLeafletMap.ts
│   ├── sceneRenderer.ts
│   ├── anchorRenderer.ts
│   └── coordinate.ts
├── store/
│   ├── projectStore.ts
│   └── editorStore.ts
├── schema/
│   ├── project.types.ts
│   └── validateProject.ts
├── export/
│   ├── exportProjectJson.ts
│   └── importProjectJson.ts
└── viewer/
    ├── ViewerEngine.ts
    └── actionRunner.ts
```

---

## 3. 核心数据模型

### Project

```ts
export interface InteractiveMapProject {
  schemaVersion: "1.0";
  projectId: string;
  title: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
  startSceneId: string;
  scenes: Scene[];
}
```

### Scene

```ts
export interface Scene {
  id: string;
  title: string;
  description?: string;
  image: SceneImage;
  initialView?: ViewState;
  anchors: Anchor[];
}
```

### SceneImage

```ts
export interface SceneImage {
  id: string;
  url: string;
  width: number;
  height: number;
  alt?: string;
}
```

### ViewState

```ts
export interface ViewState {
  x: number;
  y: number;
  zoom: number;
}
```

### Anchor

```ts
export interface Anchor {
  id: string;
  sceneId: string;
  title: string;
  description?: string;

  x: number;
  y: number;
  zoom: number;

  visibleMinZoom?: number;
  visibleMaxZoom?: number;

  style?: AnchorStyle;
  action: AnchorAction;
}
```

### AnchorStyle

```ts
export interface AnchorStyle {
  type?: "dot" | "label" | "number" | "custom";
  color?: string;
  icon?: string;
}
```

### AnchorAction

```ts
export type AnchorAction =
  | PanelAction
  | SceneAction
  | UrlAction;

export interface PanelAction {
  type: "panel";
  content: {
    title: string;
    body: string;
    imageUrl?: string;
  };
}

export interface SceneAction {
  type: "scene";
  targetSceneId: string;
  focusAnchorId?: string;
}

export interface UrlAction {
  type: "url";
  url: string;
  openInNewTab?: boolean;
}
```

---

## 4. 示例项目 JSON

```json
{
  "schemaVersion": "1.0",
  "projectId": "demo_project_001",
  "title": "三图交互地图 MVP",
  "description": "Leaflet-only MVP 示例",
  "createdAt": "2026-05-08T00:00:00.000Z",
  "updatedAt": "2026-05-08T00:00:00.000Z",
  "startSceneId": "scene_overview",
  "scenes": [
    {
      "id": "scene_overview",
      "title": "总览图",
      "image": {
        "id": "img_overview",
        "url": "./assets/overview.png",
        "width": 2400,
        "height": 1600,
        "alt": "总览图"
      },
      "initialView": {
        "x": 1200,
        "y": 800,
        "zoom": -1
      },
      "anchors": [
        {
          "id": "anchor_to_detail_a",
          "sceneId": "scene_overview",
          "title": "进入局部图 A",
          "description": "点击进入第二张图片",
          "x": 760,
          "y": 540,
          "zoom": 1.5,
          "action": {
            "type": "scene",
            "targetSceneId": "scene_detail_a"
          }
        }
      ]
    },
    {
      "id": "scene_detail_a",
      "title": "局部图 A",
      "image": {
        "id": "img_detail_a",
        "url": "./assets/detail-a.png",
        "width": 2000,
        "height": 1400
      },
      "anchors": [
        {
          "id": "anchor_panel_001",
          "sceneId": "scene_detail_a",
          "title": "知识点说明",
          "x": 920,
          "y": 430,
          "zoom": 2,
          "action": {
            "type": "panel",
            "content": {
              "title": "知识点说明",
              "body": "这里是展示端右侧面板内容。"
            }
          }
        }
      ]
    },
    {
      "id": "scene_detail_b",
      "title": "局部图 B",
      "image": {
        "id": "img_detail_b",
        "url": "./assets/detail-b.png",
        "width": 2000,
        "height": 1400
      },
      "anchors": []
    }
  ]
}
```

---

## 5. 坐标系统设计

### 推荐结论

统一使用：

```text
存储坐标：图片像素坐标 x / y
Leaflet 坐标： [y, x]
```

Leaflet 官方文档明确指出，`CRS.Simple` 下坐标通常会以 `[y, x]` 形式使用，而不是我们直觉上的 `[x, y]`；官方也建议封装 wrapper 来避免混乱。([Leaflet][1])

### 坐标转换函数

```ts
import L from "leaflet";

export function imagePointToLatLng(x: number, y: number): L.LatLng {
  return L.latLng(y, x);
}

export function latLngToImagePoint(latlng: L.LatLng) {
  return {
    x: Math.round(latlng.lng),
    y: Math.round(latlng.lat)
  };
}

export function getImageBounds(width: number, height: number): L.LatLngBoundsExpression {
  return [
    [0, 0],
    [height, width]
  ];
}
```

### 为什么不用百分比坐标

不建议 MVP 使用百分比坐标，因为：

* 编辑器拖动时需要精确像素
* Leaflet bounds 本来就可以和图片像素对齐
* 后续做锚点校准、截图标注、区域框选时，像素坐标更直观
* 百分比可以在导出或适配层计算，但不作为主存储格式

---

## 6. Leaflet 初始化方案

```ts
import L from "leaflet";
import { getImageBounds } from "./coordinate";

export function createLeafletImageMap(
  container: HTMLElement,
  image: { url: string; width: number; height: number }
) {
  const bounds = getImageBounds(image.width, image.height);

  const map = L.map(container, {
    crs: L.CRS.Simple,
    minZoom: -4,
    maxZoom: 4,
    zoomControl: true,
    attributionControl: false,
    maxBounds: bounds,
    maxBoundsViscosity: 0.8
  });

  const imageLayer = L.imageOverlay(image.url, bounds).addTo(map);

  map.fitBounds(bounds);

  return {
    map,
    imageLayer,
    bounds
  };
}
```

`maxBounds` 可以限制用户拖出图片边界；Leaflet API 中也有 `setMaxBounds` 方法用于限制地图视图范围。([Leaflet][2])

---

## 7. Scene 渲染方案

Scene 切换时：

1. 清理当前图片 layer。
2. 清理当前锚点 layer group。
3. 加载新 Scene 的 image overlay。
4. 渲染新 Scene 的 anchors。
5. 如果有 `initialView`，执行 `setView`。
6. 否则执行 `fitBounds`。

推荐使用 `LayerGroup` 管理一组锚点，因为 Leaflet 官方文档中 `LayerGroup` 就是用于把多个 marker/layer 组合成一个整体，便于统一添加或移除。([Leaflet][4])

```ts
let anchorLayerGroup: L.LayerGroup | null = null;

export function renderScene(map: L.Map, scene: Scene) {
  if (anchorLayerGroup) {
    anchorLayerGroup.remove();
  }

  anchorLayerGroup = L.layerGroup().addTo(map);

  scene.anchors.forEach(anchor => {
    const marker = createAnchorMarker(anchor);
    marker.addTo(anchorLayerGroup!);
  });
}
```

---

## 8. 锚点渲染方案

```ts
export function createAnchorMarker(anchor: Anchor, editable = false) {
  const marker = L.marker(imagePointToLatLng(anchor.x, anchor.y), {
    draggable: editable,
    icon: L.divIcon({
      className: "anchor-marker-wrapper",
      html: `<button class="anchor-marker" data-anchor-id="${anchor.id}">${anchor.title}</button>`,
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    })
  });

  return marker;
}
```

编辑模式下：

```ts
marker.on("dragend", () => {
  const latlng = marker.getLatLng();
  const point = latLngToImagePoint(latlng);

  updateAnchor(anchor.id, {
    x: point.x,
    y: point.y
  });
});
```

展示模式下：

```ts
marker.on("click", () => {
  focusAnchor(map, anchor);
  runAnchorAction(anchor.action);
});
```

---

## 9. 新增锚点方案

```ts
map.on("click", event => {
  if (!editorState.isEditMode) return;
  if (editorState.selectedTool !== "anchor") return;

  const point = latLngToImagePoint(event.latlng);

  const anchor: Anchor = {
    id: crypto.randomUUID(),
    sceneId: currentScene.id,
    title: "新锚点",
    x: point.x,
    y: point.y,
    zoom: map.getZoom(),
    action: {
      type: "panel",
      content: {
        title: "新锚点",
        body: ""
      }
    }
  };

  addAnchorToCurrentScene(anchor);
});
```

---

## 10. 锚点点击聚焦

MVP 使用 Leaflet 原生 `flyTo`，不引入 GSAP。

```ts
export function focusAnchor(map: L.Map, anchor: Anchor) {
  map.flyTo(
    imagePointToLatLng(anchor.x, anchor.y),
    anchor.zoom,
    {
      animate: true,
      duration: 0.8
    }
  );
}
```

Leaflet 的 `flyTo` 本身就是执行平滑 pan + zoom 动画的 API，因此足够覆盖 MVP 的点击聚焦需求。([Leaflet][2])

---

## 11. Action Runner 设计

```ts
export function runAnchorAction(action: AnchorAction, context: ViewerContext) {
  switch (action.type) {
    case "panel":
      context.openPanel(action.content);
      break;

    case "scene":
      context.switchScene(action.targetSceneId, action.focusAnchorId);
      break;

    case "url":
      if (action.openInNewTab) {
        window.open(action.url, "_blank");
      } else {
        window.location.href = action.url;
      }
      break;

    default:
      assertNever(action);
  }
}
```

推荐方案：**所有点击行为都走 Action Runner，不要在 Marker click 里直接写业务逻辑。**

这样后续增加 `videoTime`、`step`、`modalImage`、`route` 时不会污染 Leaflet 层。

---

## 12. 编辑器状态设计

编辑器至少需要这些状态：

```ts
interface EditorState {
  mode: "edit" | "preview";
  selectedSceneId: string;
  selectedAnchorId?: string;
  selectedTool: "select" | "anchor" | "pan";
  project: InteractiveMapProject;
  dirty: boolean;
  validationErrors: ValidationError[];
}
```

推荐方案：

* React state 管 UI
* Leaflet 实例由 `useRef` 保存
* 项目数据变化后主动调用 renderer 更新地图
* 不把 Leaflet marker 实例直接塞进项目 JSON

---

## 13. 数据校验规则

导出前必须校验：

| 校验项                        | 规则                        |
| -------------------------- | ------------------------- |
| schemaVersion              | 必须存在                      |
| projectId                  | 必须存在                      |
| startSceneId               | 必须指向真实 Scene              |
| scenes                     | 至少 3 个                    |
| scene.id                   | 全项目唯一                     |
| image.width / image.height | 必须大于 0                    |
| anchor.id                  | 全项目唯一                     |
| anchor.sceneId             | 必须指向当前 Scene              |
| anchor.x / y               | 必须在图片范围内                  |
| action.type                | 必须是 `panel / scene / url` |
| scene action               | `targetSceneId` 必须存在      |
| url action                 | URL 不能为空                  |

---

## 14. 导入 / 导出设计

### 导出 JSON

```ts
export function exportProjectJson(project: InteractiveMapProject) {
  const json = JSON.stringify(project, null, 2);
  const blob = new Blob([json], { type: "application/json" });

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");

  a.href = url;
  a.download = `${project.projectId}.json`;
  a.click();

  URL.revokeObjectURL(url);
}
```

### 导入 JSON

```ts
export async function importProjectJson(file: File) {
  const text = await file.text();
  const project = JSON.parse(text) as InteractiveMapProject;

  validateProject(project);

  return project;
}
```

---

## 15. 展示端设计

展示端只接受 `project.json`。

展示端职责：

* 加载项目
* 渲染起始 Scene
* 渲染锚点
* 响应 action
* 显示详情面板
* 切换 Scene
* 不提供任何编辑功能

建议展示端 URL：

```text
/viewer?project=/exports/demo_project_001/project.json
```

或静态模式：

```text
/index.html
/project.json
/assets/scene-1.png
/assets/scene-2.png
/assets/scene-3.png
```

---

## 16. 三张图片的推荐组织方式

推荐使用以下结构：

```text
Scene 1：总览图
  - 锚点 A：进入局部图 A
  - 锚点 B：进入局部图 B
  - 锚点 C：打开总览说明面板

Scene 2：局部图 A
  - 锚点 A1：打开详情面板
  - 锚点 A2：跳转到局部图 B
  - 锚点 A3：返回总览图

Scene 3：局部图 B
  - 锚点 B1：打开详情面板
  - 锚点 B2：跳转到局部图 A
  - 锚点 B3：返回总览图
```

这样可以完整验证：

* 多图切换
* 锚点编辑
* 面板内容
* 回到总览
* 导出展示

---

# 三、之前未确定问题的建议方案

| 未确定问题             | 建议方案                     | 原因                               |
| ----------------- | ------------------------ | -------------------------------- |
| 是否使用 GSAP         | MVP 不使用                  | Leaflet 原生 `flyTo` 已够用           |
| 单图还是瓦片            | MVP 用 `ImageOverlay`     | 简单、开发快、适合三图验证                    |
| 坐标存像素还是百分比        | 存图片像素 x/y                | 精准、易调试、符合编辑器需求                   |
| Leaflet 坐标混乱怎么办   | 统一封装转换函数                 | 避免 `[y,x]` 和 `[x,y]` 写反          |
| 三张图怎么组织           | 用 Scene 模型               | 方便图间跳转                           |
| 锚点 action 做多少种    | 只做 `panel / scene / url` | 覆盖核心 MVP                         |
| 是否做 CMS           | 不做                       | 先验证本地编辑与导出                       |
| 是否做登录权限           | 不做                       | MVP 没必要                          |
| 是否做自动保存           | localStorage 暂存          | 防止刷新丢失                           |
| 是否导出完整网页          | 第二阶段做 zip                | 第一阶段先保证 JSON 稳定                  |
| 是否用 GeoJSON       | 不作为主格式                   | 我们需要 action/content，GeoJSON 不够贴合 |
| 是否支持锚点层级          | 数据预留字段，MVP 不做 UI         | 避免过早复杂化                          |
| 是否支持锚点聚合          | MVP 不做                   | 三图验证阶段锚点数量有限                     |
| 图片很大怎么办           | MVP 限制图片尺寸，后续再切瓦片        | 先降低复杂度                           |
| 是否用 React-Leaflet | 不强依赖                     | 原生 Leaflet 更适合编辑器频繁操作            |

---

# 四、MVP 开发里程碑

## Milestone 1：Leaflet 图片画布

交付内容：

* 初始化项目
* 加载单张图片
* 支持拖拽缩放
* 支持 `fitBounds`
* 支持坐标转换

验收：

* 一张图片可以完整显示
* 点击任意位置能输出图片坐标

---

## Milestone 2：Scene 系统

交付内容：

* 项目 JSON
* 三张图片 Scene
* Scene 列表
* Scene 切换
* 每张图独立 bounds

验收：

* 可以在三张图片之间切换
* 每张图片保持自己的锚点数据

---

## Milestone 3：锚点编辑器

交付内容：

* 点击新增锚点
* 拖动锚点
* 删除锚点
* 右侧属性面板
* 更新标题、描述、action

验收：

* 锚点位置和配置可以被修改
* 坐标保存正确
* 切换 Scene 后锚点不丢失

---

## Milestone 4：展示端预览

交付内容：

* 只读 Viewer
* 点击锚点聚焦
* 打开详情面板
* Scene 跳转
* URL 跳转

验收：

* 展示端不允许编辑
* 所有 action 正常执行

---

## Milestone 5：导入导出

交付内容：

* 导出 `project.json`
* 导入 `project.json`
* 数据校验
* 错误提示

验收：

* 导出后重新导入，三张图片和锚点完全恢复
* 无效 action 会提示错误

---

# 五、建议的第一版开发优先级

## P0 必做

1. Leaflet 静态图片加载
2. 三 Scene 数据结构
3. 图片坐标转换
4. 新增锚点
5. 拖动锚点
6. 属性编辑
7. `panel` action
8. `scene` action
9. JSON 导入导出
10. 只读预览

## P1 再做

1. `url` action
2. 锚点样式配置
3. 锚点显示 zoom 条件
4. localStorage 自动保存
5. 静态 zip 导出

## P2 后续做

1. 图片瓦片化
2. 锚点聚合
3. 多步骤讲解
4. GSAP 动画增强
5. CMS 后台
6. AI 自动生成锚点

---

# 六、最终推荐结论

这个 MVP 的核心不是“做一个炫酷动画”，而是先把 **三张图片、锚点编辑、动作配置、JSON 导出、展示端加载** 这条链路跑通。

我建议现在就按这个技术路线执行：

```text
React + TypeScript
        ↓
原生 Leaflet 实例封装
        ↓
CRS.Simple + ImageOverlay
        ↓
Scene / Anchor / Action JSON Schema
        ↓
编辑器模式 + 展示模式
        ↓
project.json 导入导出
```

这版完成后，项目就从“效果讨论”进入“可配置交互地图引擎”的雏形阶段。后面无论加 GSAP、AI 锚点、CMS，还是教育知识图谱，都可以建立在这个 MVP 之上。

[1]: https://leafletjs.com/examples/crs-simple/crs-simple.html "Non-geographical maps - Leaflet - a JavaScript library for interactive maps"
[2]: https://leafletjs.com/reference.html "Documentation - Leaflet - a JavaScript library for interactive maps"
[3]: https://react-leaflet.js.org/docs/api-map/ "Map creation and interactions | React Leaflet"
[4]: https://leafletjs.com/examples/layers-control/ "Layer Groups and Layers Control - Leaflet - a JavaScript library for interactive maps"
