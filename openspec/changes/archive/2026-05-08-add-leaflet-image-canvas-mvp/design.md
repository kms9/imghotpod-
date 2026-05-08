## Context

当前需求来自 `docs/prd/Leaflet 图片画布.md`：构建一个 Leaflet-only 的图片画布 MVP。应用以 Node.js + TypeScript 独立 Web 应用形式运行，前端使用 React + Vite。MVP demo 阶段使用 `docs/img` 目录下当前全部 8 张本地 PNG 原始图片，每张图片作为一个 Scene，支持在图片上编辑锚点、配置点击行为、内置只读预览，并通过显式 `project.json` 保存、导出和导入恢复。

仓库当前还没有既有 OpenSpec specs，因此这是一个新能力。该能力主要影响独立 Web 应用结构、Node TypeScript 本地服务、项目数据模型、资源解析层、Leaflet 渲染层、锚点编辑器、预览 Viewer、导入导出和校验模块。

关键约束：

- P0 可以使用 Node TypeScript 本地服务提供 Web 应用和图片资源，但不使用数据库，不把 `localStorage` 作为项目数据闭环。
- 不把图片写入 `project.json`，只保存 `docs/img` 相对路径和图片元信息；运行时通过资源解析层转换成浏览器可访问 URL。
- 不做 GSAP、CMS、登录权限、多人协作、复杂瓦片、AI 锚点识别和自动播放路径。
- P0 必须覆盖 `docs/img` 当前全部 8 张图片；锚点和热点数量按流程验证需要配置，不设置每个 Scene 的强制数量下限。

## Goals / Non-Goals

**Goals:**

- 用 Leaflet `L.CRS.Simple` 和 `L.ImageOverlay` 把本地图片渲染为可缩放、可拖拽的非地理地图。
- 自动基于 `docs/img` 全量原始图片生成 Scene，并保持每张图片独立 bounds 和锚点数据。
- 提供 `assetResolver` 和 Node TypeScript 图片服务扩展点，使 demo 阶段的 `docs/img` 与后续本地文件服务器共享同一资源访问抽象。
- 使用图片像素坐标 `x/y` 存储锚点和视角位置，通过封装函数转换为 Leaflet `[y, x]` 坐标。
- 支持左键框选热点区域、选择、取消选择、拖动、删除和属性编辑；单击图片不创建点锚点。
- select 模式下支持 Sketch 风格的图片平移：鼠标拖拽、空格抓手、Mac 触控板双指平移和修饰键滚动缩放。
- Scene 列表支持收起和展开，收起时释放主画布宽度，避免遮挡或压缩主要图片查看区域。
- 支持在 `scene` action 中通过当前项目图片选择目标 Scene。
- 当前 MVP 仅通过 `scene` action 支持图片之间跳转；`panel` 和 `url` 不进入当前交互路径。
- 预览跳转维护历史栈，用户可以回退到上一次点击前的 Scene 和视图。
- 提供内置只读预览，复用同一项目配置执行观看者行为。
- 保存、导出和导入显式 `project.json`，并提供完整业务校验。
- 区分草稿保存和完整校验：保存允许未完成配置，预览和导出必须通过完整校验。

**Non-Goals:**

- 不实现生产级静态 zip 导出。
- 不实现云端图片上传、图片压缩、图片内嵌、断点上传或 CDN 托管。
- 不实现完整本地素材库管理、目录选择 UI 或图片索引数据库；P0 只预留本地文件服务器扩展点。
- 不实现用户账号、权限、多人协作或 CMS。
- 不实现瓦片化、聚合、复杂叙事动画、GSAP 时间线、AI 自动生成锚点。
- 不把 `localStorage` 作为项目恢复机制。

## Decisions

### 使用原生 Leaflet 实例封装

采用原生 Leaflet，而不是强依赖 React-Leaflet。编辑器会频繁改变 image overlay、marker、layer group、拖动状态和事件监听；原生 Leaflet 通过 `useRef` 管理 map 实例更直接，避免组件 props 与 Leaflet 实例状态不同步。

备选方案：React-Leaflet。该方案更 React 化，但 MapContainer 创建后部分 props 不再自动改变，编辑器场景下反而需要绕过组件封装操作底层实例。

### 使用 `L.CRS.Simple` + `L.ImageOverlay`

每张图片按 bounds `[[0, 0], [imageHeight, imageWidth]]` 加载为静态图片地图，满足图片画布 MVP 的缩放、拖拽和 marker 叠加需求。

备选方案：瓦片地图。瓦片化适合超大图，但当前 `docs/img` 图片尺寸一致且可直接加载，P0 使用 ImageOverlay 更快、更少复杂度。

### 使用图片像素坐标作为主存储

项目 JSON 存储 `x/y` 像素坐标，不存百分比，也不直接存 Leaflet lat/lng。所有 Leaflet 交互通过 `imagePointToLatLng(x, y)` 和 `latLngToImagePoint(latlng)` 转换。

备选方案：百分比坐标。百分比适配友好，但编辑器拖动、校验、截图标注和区域定位更需要像素精度。

### Scene 覆盖 `docs/img` 全量图片

P0 基于 `docs/img` 当前全部 8 张图片创建 8 个 Scene。Scene 顺序按目录文件排序确定，`startSceneId` 默认指向排序后的第一张图片。后续如果图片目录变化，重新生成 Scene 时以实际目录为准。

备选方案：只选 3 张图片。该方案能更快验证三图跳转，但当前需求已经明确“理解图片的逻辑上都用上”，所以 P0 全量使用目录图片。

### 使用资源解析层隔离图片来源

项目数据中的 `SceneImage.url` 保存稳定的相对资源路径，例如 `docs/img/example.png`。Leaflet 渲染前通过 `assetResolver.resolve(scene.image.url)` 转换为浏览器可访问 URL。demo 阶段可解析为 `/assets/docs-img/example.png`，后续本地文件服务器可解析为 `http://localhost:<port>/assets/example.png` 或同源静态资源路径。

备选方案：在 `project.json` 中直接保存最终可访问 URL。该方案短期简单，但会把项目数据绑定到当前运行环境，后续切换本地文件服务器、端口或部署路径时会破坏导入恢复。

### Node TypeScript 本地服务保持克制

P0 的 Node TypeScript server 只负责运行独立 Web 应用、暴露 `docs/img` 静态资源、提供图片列表和元信息接口。推荐预留 `GET /api/images` 返回图片 `path`、`url`、`width`、`height`、`alt` 等字段。后续如果需要统一本地图片资源，可以在该层扩展目录配置、索引和权限，不影响 Leaflet 与项目数据层。

备选方案：P0 只使用 Vite 静态资源，不写 Node server。该方案更快，但无法体现“独立 Web 应用 + 后续本地文件服务器”的运行模型；因此 P0 至少应保留 Node server 目录和图片服务边界。

### `project.json` 只保存配置

`project.json` 保存项目、Scene、图片相对路径、图片宽高、锚点、热点区域 `region`、action 和 schemaVersion。图片文件保持在 `docs/img`，不写入 JSON，不转 data URL。

备选方案：把图片转 data URL 写入 JSON。该方案便于单文件迁移，但会产生 JSON 体积和浏览器存储风险，不符合当前“原始图片数据为准”的要求。

### 保存、导出和导入的语义分离

保存生成或更新 `project.json` 草稿，可包含未完成配置；导出生成通过完整校验的 `project.json`；导入先做基础解析和结构校验，允许载入草稿并显示 validationErrors，预览和导出前再执行完整业务校验。

备选方案：导入时直接完整校验并阻断。该方案会导致未完成草稿无法恢复，不符合草稿保存需求。

### 当前 action 仅执行图片跳转

当前 MVP 的热点点击只执行 `scene` action。跳转前记录当前 Scene 到预览历史，跳转到目标 Scene 后默认 `fitBounds` 展示整张图片；如果配置了有效 `focusAnchorId`，才聚焦到目标锚点。

备选方案：在 marker click 中分散编写业务逻辑。该方案短期简单，但后续扩展 action 类型会污染 Leaflet 渲染层。

## Risks / Trade-offs

- `docs/img` 文件名包含空格和中文字符 → 使用 URL 编码或 Vite 静态资源导入策略，校验时以可加载结果为准。
- Node 本地文件服务与 Vite dev server 的资源路径可能不一致 → 统一通过 `assetResolver` 生成运行时 URL，测试覆盖资源路径转换。
- 目录图片数量变化导致既有 `project.json` 与当前目录不一致 → 导入后显示校验错误，要求用户重新生成或修正 Scene。
- 保存草稿不强制完整校验可能产生不可预览项目 → 编辑器展示 validationErrors，预览和导出前阻断。
- 全量 8 张图片和可选热点区域会产生较多 marker/path layer → P0 数量仍可控；后续如数量增长再考虑聚合或虚拟化。
- 原生 Leaflet 与 React 状态同步复杂 → 以项目数据为 source of truth，Leaflet marker/layer 不进入项目 JSON，数据变化后主动重渲染相关 layer。

## Migration Plan

这是新增能力，不涉及既有数据迁移。

实施顺序建议：

1. 建立 Node.js + TypeScript + React + Vite 的独立 Web 应用骨架。
2. 建立 `assetResolver`、图片清单和 Node 图片服务边界，读取 `docs/img` 当前全部图片。
3. 基于图片列表生成初始项目和 Scene。
4. 完成坐标转换、Scene 渲染、锚点渲染和基础编辑。
5. 完成 action runner、内置只读预览和三类 action。
6. 完成 `project.json` 保存、导入、导出和校验。

回退策略：该能力以新增模块和页面为主，如实现中出现问题，可以隐藏入口或回退到只读示例项目，不影响其他业务模块。

## Open Questions

- P0 的 `project.json` 保存先使用下载行为，File System Access API 覆盖保存延后。
