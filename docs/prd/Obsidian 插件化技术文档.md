# Obsidian 插件化技术文档

## 1. 技术目标

本文基于 `docs/prd/Obsidian 插件化.md`，定义 Obsidian 插件 MVP 的实现方案。

MVP 目标是在当前仓库中新增一个独立 Obsidian 插件目录：

```text
ob_img_hotpod/
```

插件需要在 Obsidian Vault 内支持：

- 从图片文件打开交互式图片 View。
- 查找、创建、读取和保存同名 sidecar JSON。
- 在 Obsidian 自定义 View 中运行 React + Leaflet 编辑器。
- 支持编辑模式和只读预览模式。
- 支持基于 `targetImagePath` 的图片跳转和回退。
- 支持从当前图片开始导出可达图为单页 HTML。

## 2. 总体架构

### 2.1 分层

```text
┌─────────────────────────────────────────────────────────────┐
│ Obsidian Host                                               │
│ Plugin / ItemView / Commands / Vault API / Notice            │
└──────────────────────────────┬──────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────┐
│ ob_img_hotpod 插件适配层                                      │
│ 文件识别 / sidecar 读写 / 图片 URL / 图片二进制 / HTML 写入     │
└──────────────────────────────┬──────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────┐
│ React Editor Runtime                                         │
│ Toolbar / Image List / LeafletCanvas / Inspector / Preview    │
└──────────────────────────────┬──────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────┐
│ Shared Domain Logic                                          │
│ types / coordinates / validation / action / html export       │
└─────────────────────────────────────────────────────────────┘
```

### 2.2 插件目录

Obsidian 插件放在当前仓库根目录的新目录下：

```text
ob_img_hotpod/
```

建议首版作为独立插件工程维护，不直接复用根目录 Vite 应用的入口文件。当前 Web MVP 的通用逻辑可以复制或抽取到插件内的 `src/shared/`，后续再抽成正式共享包。

## 3. 目录结构

推荐结构：

```text
ob_img_hotpod/
  manifest.json
  package.json
  tsconfig.json
  esbuild.config.mjs
  styles.css
  README.md
  src/
    main.ts
    constants.ts
    plugin/
      ImageHotpodPlugin.ts
      settings.ts
    views/
      ImageHotpodView.ts
      mountReactApp.tsx
    react/
      AppRoot.tsx
      components/
        Toolbar.tsx
        ImageList.tsx
        LeafletCanvas.tsx
        InspectorPanel.tsx
        ValidationPanel.tsx
    adapters/
      obsidianFiles.ts
      obsidianImages.ts
      obsidianSidecars.ts
      obsidianHtmlExport.ts
    shared/
      types.ts
      sidecar.ts
      coordinates.ts
      validation.ts
      actionRunner.ts
      standaloneHtml.ts
```

### 3.1 根目录文件

| 文件 | 作用 |
| --- | --- |
| `manifest.json` | Obsidian 插件元信息 |
| `package.json` | 插件依赖和构建脚本 |
| `tsconfig.json` | 插件 TypeScript 配置 |
| `esbuild.config.mjs` | 按 Obsidian sample plugin 风格构建 `main.js` |
| `styles.css` | 插件 View 样式和 Leaflet 样式覆盖 |

### 3.2 产物

Obsidian 最终加载以下文件：

```text
ob_img_hotpod/
  manifest.json
  main.js
  styles.css
```

开发时可以把整个 `ob_img_hotpod` 目录复制或软链到测试 Vault：

```text
<Vault>/.obsidian/plugins/ob-img-hotpod/
```

## 4. Obsidian 插件入口

### 4.1 Plugin 主类

`ImageHotpodPlugin` 继承 Obsidian `Plugin`。

职责：

- 注册自定义 View。
- 注册命令。
- 注册文件菜单入口。
- 加载和保存插件设置。
- 打开指定图片对应的交互式 View。
- 为 React App 提供 Vault API 适配器。

核心伪代码：

```ts
export default class ImageHotpodPlugin extends Plugin {
  async onload() {
    await this.loadSettings();

    this.registerView(IMAGE_HOTPOD_VIEW_TYPE, (leaf) => {
      return new ImageHotpodView(leaf, this);
    });

    this.addCommand({
      id: "open-as-interactive-image",
      name: "Open as interactive image",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!file || !isSupportedImagePath(file.path)) return false;
        if (!checking) this.openImage(file.path);
        return true;
      }
    });

    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, file) => {
        if (isSupportedImagePath(file.path) || isSidecarPath(file.path)) {
          menu.addItem((item) => {
            item.setTitle("Open as interactive image");
            item.onClick(() => this.openFile(file.path));
          });
        }
      })
    );
  }
}
```

### 4.2 自定义 View

`ImageHotpodView` 继承 Obsidian `ItemView`。

职责：

- 持有当前打开的 `imagePath`。
- 在 `onOpen` 中挂载 React root。
- 在 `onClose` 中卸载 React root。
- 向 React App 注入 `plugin` 和 adapters。
- 控制 View 标题和图标。

状态流：

```text
plugin.openImage(imagePath)
  -> workspace.getLeaf / getRightLeaf / getLeaf
  -> leaf.setViewState({
       type: IMAGE_HOTPOD_VIEW_TYPE,
       state: { imagePath }
     })
  -> ImageHotpodView.setState
  -> React AppRoot 加载 imagePath
```

## 5. 文件模型

### 5.1 支持图片

MVP 支持静态图片：

```text
.png
.jpg
.jpeg
.webp
```

判断函数：

```ts
function isSupportedImagePath(path: string): boolean {
  return /\.(png|jpe?g|webp)$/i.test(path);
}
```

### 5.2 Sidecar 命名

```text
Demo/home.png
-> Demo/home.imghotpod.json

Demo/a.b.png
-> Demo/a.b.imghotpod.json
```

实现函数：

```ts
function toSidecarPath(imagePath: string): string {
  return imagePath.replace(/\.[^/.]+$/, ".imghotpod.json");
}
```

反向解析：

```ts
function sidecarToImagePath(sidecar: ImageSidecar): string {
  return sidecar.imagePath;
}
```

### 5.3 关于 `.imghotpod.json` 打开方式

Obsidian 的扩展注册通常以文件最终扩展名为单位。`home.imghotpod.json` 的最终扩展名仍是 `json`，不适合通过注册 `json` 扩展接管打开方式，否则会影响 Vault 中所有普通 JSON 文件。

因此 MVP 技术决策：

- 保留 `.imghotpod.json` 作为 sidecar 文件名，便于用户识别和手动查看。
- 不用 `registerExtensions(["json"], ...)` 接管 JSON。
- 通过命令、文件菜单和路径后缀 `endsWith(".imghotpod.json")` 判断打开 sidecar。
- 如果后续需要双击直接进入自定义 View，可以新增非复合扩展 `.imghotpod`，再用 Obsidian 扩展注册。

## 6. Sidecar 数据结构

### 6.1 TypeScript 类型

```ts
export const SIDECAR_SCHEMA_VERSION = "imghotpod-image/v1";

export type HotpodSidecar = {
  schemaVersion: typeof SIDECAR_SCHEMA_VERSION;
  imagePath: string;
  imageWidth: number;
  imageHeight: number;
  anchors: HotpodAnchor[];
};

export type HotpodAnchor = {
  id: string;
  title: string;
  description: string;
  x: number;
  y: number;
  zoom?: number;
  visibleMinZoom?: number;
  visibleMaxZoom?: number;
  region: HotspotRegion;
  style: AnchorStyle;
  action: SceneAction;
};

export type SceneAction = {
  type: "scene";
  targetImagePath: string;
  focusAnchorId?: string | null;
};
```

### 6.2 与当前 Web MVP 类型差异

| Web MVP | Obsidian MVP |
| --- | --- |
| `InteractiveMapProject` | `HotpodSidecar` |
| `Scene` | 当前图片文件 |
| `SceneImage.url` | `imagePath` |
| `targetSceneId` | `targetImagePath` |
| `project.json` dirty | 当前 sidecar dirty |

Obsidian 版本仍复用图片像素坐标、热点矩形、Leaflet `L.CRS.Simple` 和 `ImageOverlay` 的渲染方式。

## 7. Vault 适配器

### 7.1 文件查找

适配器：`src/adapters/obsidianFiles.ts`

职责：

- 根据 Vault 相对路径获取 `TFile`。
- 判断路径是否为支持图片。
- 判断路径是否为 sidecar。
- 获取当前目录图片列表。

```ts
type ObsidianFiles = {
  getFile(path: string): TFile | null;
  fileExists(path: string): boolean;
  listSiblingImages(imagePath: string): TFile[];
};
```

当前目录图片列表规则：

- 只扫描当前图片所在目录。
- 不递归子目录。
- 只返回 `.png/.jpg/.jpeg/.webp`。
- 按文件名升序排序。

### 7.2 图片运行时 URL

适配器：`src/adapters/obsidianImages.ts`

职责：

- 把 Vault 图片文件转成 Leaflet 可用 URL。
- 获取图片实际宽高。
- 读取图片二进制用于导出。

运行时预览：

```text
TFile
  -> app.vault.getResourcePath(file)
  -> Leaflet ImageOverlay
```

图片尺寸读取：

```text
resourceUrl
  -> new Image()
  -> onload
  -> naturalWidth / naturalHeight
```

导出读取：

```text
TFile
  -> app.vault.readBinary(file)
  -> ArrayBuffer
  -> Blob / base64 data URL
```

### 7.3 Sidecar 读写

适配器：`src/adapters/obsidianSidecars.ts`

职责：

- 计算 sidecar 路径。
- 读取 sidecar JSON。
- 创建空 sidecar。
- 保存 sidecar。
- 处理解析失败和 schema 不支持。

读取流程：

```text
imagePath
  -> toSidecarPath(imagePath)
  -> fileExists(sidecarPath)
  -> read JSON if exists
  -> parse + validate basic schema
  -> return sidecar or empty draft
```

保存流程：

```text
sidecar
  -> serialize JSON
  -> if file exists: vault.modify(file, json)
  -> else: vault.create(sidecarPath, json)
```

保存不自动写入 base64、resource URL、blob URL 或本机绝对路径。

## 8. React App 设计

### 8.1 顶层状态

`AppRoot` 持有：

```ts
type AppState = {
  imagePath: string;
  sidecarPath: string;
  sidecar: HotpodSidecar;
  imageUrl: string;
  imageSize: { width: number; height: number };
  siblingImages: ImageListItem[];
  mode: "edit" | "preview";
  selectedTool: "select" | "anchor";
  selectedAnchorId?: string;
  dirty: boolean;
  lastSavedAt?: string;
  validationIssues: ValidationIssue[];
  previewHistory: PreviewHistoryEntry[];
  currentView?: ViewState;
  loadingState: "loading" | "ready" | "error";
  errorMessage?: string;
};
```

### 8.2 启动加载

```text
AppRoot mounted with imagePath
  -> loadImageContext(imagePath)
  -> get image TFile
  -> get resource URL
  -> read image size
  -> read sidecar or create empty draft
  -> list sibling images
  -> render editor
```

如果 sidecar 的 `imageWidth/imageHeight` 与实际图片尺寸不同：

- 状态区显示尺寸变化提示。
- 不自动迁移热点坐标。
- 继续渲染。

### 8.3 编辑状态更新

每次创建、删除、移动或编辑热点：

```text
update sidecar in React state
dirty = true
validationIssues = validateDraft(sidecar)
```

保存成功：

```text
write sidecar
dirty = false
lastSavedAt = now
```

## 9. Leaflet 画布

### 9.1 坐标系统

继续使用当前 Web MVP 的方案：

```text
CRS: L.CRS.Simple
bounds: [[0, 0], [imageHeight, imageWidth]]
anchor render: L.latLng(anchor.y, anchor.x)
region render: [[region.y, region.x], [region.y + h, region.x + w]]
```

存储坐标始终是图片像素坐标，不存 Leaflet 原始 `[lat, lng]`。

### 9.2 编辑模式

工具行为：

- `select`：平移、缩放、选择已有热点。
- `anchor`：左键拖拽框选矩形热点。
- 单击空白区域不创建热点。
- 创建热点时默认 action 为 `scene`，默认目标可以设置为当前目录下一张图片；如果没有其他图片，则目标为空并提示待配置。

### 9.3 预览模式

预览渲染：

- 热点区域默认透明。
- hover 时显示边框或弱高亮。
- cursor 使用 pointer。
- 点击只执行 `scene` action。
- 不允许拖动或编辑热点。

## 10. 图片跳转与回退

### 10.1 跳转流程

```text
click hotspot
  -> if dirty: block and show save prompt
  -> validate targetImagePath
  -> push current { imagePath, view } to history
  -> loadImageContext(targetImagePath)
  -> if target has sidecar: render anchors
  -> else: render empty anchors
  -> fitBounds target image
```

如果 `focusAnchorId` 存在：

```text
load target sidecar
  -> find focus anchor
  -> setView(anchor.x, anchor.y, anchor.zoom)
```

如果 `focusAnchorId` 不存在或无效：

- 预览跳转可以回退为 `fitBounds`。
- 校验面板应提示 focus anchor 无效。

### 10.2 回退流程

```text
click back
  -> pop history
  -> loadImageContext(history.imagePath)
  -> restore history.view
```

回退不修改 sidecar，不改变 dirty。

## 11. 校验设计

### 11.1 校验分层

| 校验模式 | 使用场景 | 严格程度 |
| --- | --- | --- |
| `draft` | 编辑中和保存前 | 允许目标图片缺失 |
| `preview` | 进入预览和执行跳转 | 当前操作目标必须有效 |
| `export` | 导出单页 HTML | 所有可达图片和 sidecar 必须有效 |

### 11.2 draft 校验

- schemaVersion 正确。
- imagePath 是 Vault 相对路径。
- imagePath 与当前图片一致。
- anchor 坐标在图片范围内。
- region 在图片范围内。
- zoom 在允许范围内。

### 11.3 preview 校验

- 当前图片存在。
- 当前图片尺寸可读取。
- 点击热点的 `targetImagePath` 非空。
- 点击热点的目标图片存在。
- 如果配置 `focusAnchorId`，目标 sidecar 中应存在该锚点。

### 11.4 export 校验

- 从当前图片开始可达图遍历不失败。
- 所有 targetImagePath 都存在。
- 所有存在 sidecar 的 JSON 都可解析。
- 所有热点 region 均有效。
- 所有图片二进制均可读取。
- 所有图片均可转换为 data URL。

## 12. 单页 HTML 导出设计

### 12.1 导出入口

导出按钮只在预览模式显示。

导出状态：

```ts
type ExportState =
  | { status: "idle" }
  | { status: "running" }
  | { status: "error"; message: string };
```

运行中按钮显示：

```text
生成 HTML...
```

### 12.2 可达图遍历

从当前图片开始深度优先或广度优先遍历。

```text
queue = [startImagePath]
visited = new Set()

while queue not empty:
  imagePath = queue.pop()
  if visited has imagePath: continue
  visited.add(imagePath)
  sidecar = read sidecar if exists
  for anchor in sidecar.anchors:
    queue.push(anchor.action.targetImagePath)
```

循环引用通过 `visited` 去重，不报错。

### 12.3 导出图结构

```ts
type ExportedGraph = {
  schemaVersion: "imghotpod-html/v1";
  startImagePath: string;
  images: ExportedImage[];
};

type ExportedImage = {
  path: string;
  name: string;
  width: number;
  height: number;
  dataUrl: string;
  anchors: HotpodAnchor[];
};
```

### 12.4 HTML 生成

HTML 生成模块：`src/shared/standaloneHtml.ts`

职责：

- 安全序列化 `ExportedGraph`。
- 内嵌 Viewer CSS。
- 内嵌 Viewer runtime。
- 引用 Leaflet CDN。
- 显示项目标题或起始图片名。
- 显示图片数量、当前图片名、回退按钮。
- 渲染图片列表。
- 渲染 Leaflet 画布。
- 执行只读跳转和回退。

安全要求：

- JSON 序列化必须处理 `</script>`。
- Viewer 渲染文本必须使用 `textContent` 或等价转义。
- 不执行 sidecar 文本字段中的 HTML。

### 12.5 HTML 写入

Obsidian 插件内导出结果写入当前图片目录：

```text
Demo/interactive-map.html
```

如果文件已存在，MVP 可以覆盖前先提示；首版也可以生成带时间戳的文件名：

```text
interactive-map-20260508-153000.html
```

建议 MVP 固定文件名并覆盖前确认，避免输出过多文件。

## 13. 构建方案

### 13.1 技术栈

插件工程使用：

- TypeScript
- React
- React DOM
- Leaflet
- Obsidian API
- esbuild

`package.json` 依赖建议：

```json
{
  "dependencies": {
    "leaflet": "^1.9.4",
    "react": "^19.2.6",
    "react-dom": "^19.2.6"
  },
  "devDependencies": {
    "obsidian": "latest",
    "typescript": "^6.0.3",
    "esbuild": "latest"
  }
}
```

### 13.2 构建输出

构建命令：

```text
npm run build
```

输出：

```text
ob_img_hotpod/main.js
ob_img_hotpod/styles.css
ob_img_hotpod/manifest.json
```

开发命令：

```text
npm run dev
```

用于 watch 构建 `main.js`。

### 13.3 React 和 Leaflet 打包

MVP 将 React、React DOM 和 Leaflet 打包进插件 `main.js`。

原因：

- Obsidian 插件内部 View 不应依赖 CDN。
- Vault 内编辑和预览需要稳定运行。
- 单页 HTML 导出才允许使用 Leaflet CDN。

Leaflet CSS 可以：

- 在 `styles.css` 中引入必要样式。
- 或复制 Leaflet 样式的必要部分。

MVP 推荐在构建中保留 Leaflet 默认 CSS 的等价样式，避免 marker/pane/control 样式缺失。

## 14. 与当前 Web MVP 的复用策略

### 14.1 直接复用思路

可迁移的逻辑：

- 图片像素坐标。
- Hotspot region。
- Leaflet CRS.Simple 渲染方式。
- 框选创建热点。
- 透明热点预览。
- 回退历史。
- 单页 HTML Viewer 的设计。
- data URL 导出流程。

### 14.2 不直接复用的部分

不直接复用：

- `InteractiveMapProject` 作为主存储。
- `Scene` 和 `targetSceneId` 作为主跳转模型。
- `docs/img` 静态资源解析。
- Express 本地服务。
- 浏览器下载 `downloadText`。

### 14.3 首版代码组织建议

为了降低插件工程和现有 Web App 的构建耦合，首版建议将必要共享逻辑复制到：

```text
ob_img_hotpod/src/shared/
```

后续如果 Web App 和 Obsidian 插件都长期维护，再抽成：

```text
packages/imghotpod-core/
```

## 15. 错误处理

| 错误 | 处理 |
| --- | --- |
| 当前文件不是图片 | Notice + View 内错误状态 |
| sidecar 不存在 | 创建内存空配置，不写文件 |
| sidecar JSON 解析失败 | 不覆盖原文件，显示解析错误 |
| schemaVersion 不支持 | 拒绝加载，提示版本不兼容 |
| imagePath 与当前图片不一致 | 提示配置不匹配 |
| 图片加载失败 | 画布显示错误 |
| 图片尺寸变化 | 显示提示，不自动迁移坐标 |
| dirty 时切换图片 | 阻止切换，提示保存或放弃 |
| targetImagePath 为空 | 预览点击失败并提示 |
| targetImagePath 缺失 | 预览点击失败并提示目标路径 |
| 导出读图失败 | 终止导出，显示失败图片路径 |
| 导出 HTML 写入失败 | 显示 Obsidian Notice 和状态错误 |

## 16. 测试策略

### 16.1 单元测试

优先覆盖纯函数：

- `toSidecarPath`
- `isSupportedImagePath`
- sidecar parse/serialize
- draft/preview/export validation
- reachable graph traversal
- safe JSON serialization
- data URL conversion helper

### 16.2 手动验收

准备测试 Vault：

```text
Demo/
  home.png
  detail.png
  checkout.webp
```

验收流程：

1. 从 `home.png` 执行 `Open as interactive image`。
2. 无 sidecar 时进入空热点编辑器。
3. 框选热点并选择 `detail.png`。
4. 保存后生成 `home.imghotpod.json`。
5. 关闭并重新打开 `home.png`，热点恢复。
6. 切换预览，点击热点跳到 `detail.png`。
7. `detail.png` 无 sidecar 时正常显示空热点。
8. 点击回退，恢复 `home.png` 和原视图。
9. dirty 状态下尝试切换图片，被阻止并提示保存。
10. 导出 `interactive-map.html`。
11. 在浏览器打开 HTML，确认图片列表、热点跳转和回退可用。

## 17. 风险与取舍

### 17.1 复合后缀打开限制

`home.imghotpod.json` 便于人类识别，但不适合作为 Obsidian 原生扩展注册目标。MVP 使用命令和文件菜单打开 sidecar。后续如果需要双击 sidecar 直接进入 View，可以新增 `.imghotpod` 文件格式。

### 17.2 路径重命名

sidecar 使用 Vault 相对路径。图片移动或重命名后，`imagePath` 和 `targetImagePath` 可能失效。MVP 只提示错误，不自动修复。

### 17.3 图片尺寸变化

用户替换同名图片后，旧热点坐标可能不再准确。MVP 不自动迁移，仅提示尺寸变化。

### 17.4 插件体积

React、React DOM、Leaflet 打包进插件会增加 `main.js` 体积。MVP 接受该取舍，换取插件内部稳定运行。

### 17.5 Obsidian 移动端

移动端触控、文件访问和性能边界不同。MVP 以桌面端为目标，不承诺移动端完整体验。

## 18. 实施顺序建议

1. 初始化 `ob_img_hotpod` 插件工程。
2. 实现插件 `manifest.json`、构建脚本和基础 `Plugin` 类。
3. 注册 `ImageHotpodView` 并完成 React 挂载/卸载。
4. 实现图片路径识别、sidecar 路径计算和当前目录图片列表。
5. 实现图片 resource URL 和图片尺寸读取。
6. 实现 sidecar 读取、空配置创建和保存。
7. 迁移 Leaflet 画布，支持图片显示、平移和缩放。
8. 实现编辑模式框选热点和属性面板。
9. 实现预览模式跳转、图片列表切换和回退。
10. 实现校验分层。
11. 实现可达图遍历和单页 HTML 导出。
12. 补充单元测试和测试 Vault 手动验收。
