## Why

当前需求已经从效果探索收敛为一个流程验证 MVP：构建一个基于 Node.js + TypeScript 的独立 Web 应用，并在 demo 阶段基于 `docs/img` 目录下的本地原始图片构建可编辑交互图片画布。现在需要把 PRD 固化为可实现、可验收的 OpenSpec 需求，以便后续按任务实现并验证完整闭环。

该变化解决的是“静态图片如何被地图化编辑、配置锚点、预览交互、保存配置并再次导入恢复”的问题。MVP 不追求 CMS、权限或复杂动画，优先验证图片坐标系统、编辑器、锚点 action、内置预览和 JSON 配置流转；同时预留本地文件服务器方向，便于后续统一使用本地图片资源。

## What Changes

- 新增一个基于 Leaflet 的图片画布编辑器能力。
- 应用以 Node.js + TypeScript 独立 Web 应用形式实现，前端使用 React + Vite。
- 使用 `docs/img` 目录下当前全部 8 张原始 PNG 图片生成 Scene，每张图片对应一个独立 Scene。
- 图片资源通过 `assetResolver` 或 Node 本地文件服务转换为浏览器可访问 URL，Leaflet 渲染层不直接绑定文件系统路径。
- 每个 Scene 支持缩放、拖拽、左键框选热点区域、拖动热点、删除热点、编辑热点属性。
- select 模式支持 Sketch 风格的图片平移，包括空格抓手、鼠标拖拽和 Mac 触控板双指平移。
- 左侧 Scene 列表支持收起和展开，收起后主画布自动扩展。
- 锚点坐标使用图片像素坐标 `x/y`；热点区域额外保存矩形 `region`，不强制每个 Scene 的锚点数量下限。
- 当前 MVP 仅在 UI 和预览中支持 `scene` action，用于图片之间跳转；`panel` 和 `url` 保留为历史数据结构兼容，不作为当前产品路径。
- 预览模式支持跳转历史回退；点击热点跳转后默认 `fitBounds` 展示目标整图，除非显式配置目标锚点聚焦。
- 预览模式下热点区域默认全透明，仅鼠标悬停时显示可点击状态。
- 提供编辑器内置只读预览，预览中不能新增、拖动、删除或编辑锚点。
- 提供显式 `project.json` 保存、导出和导入恢复能力。
- `project.json` 只保存配置数据和图片相对路径，不保存图片二进制、data URL 或浏览器本地存储数据。
- 预览和导出前执行完整业务校验；保存草稿不强制通过完整校验。
- 不引入 GSAP、CMS、登录权限、多人协作、复杂瓦片化、AI 锚点识别或自动播放路径。

## Capabilities

### New Capabilities

- `leaflet-image-canvas`: 基于 `docs/img` 全量本地图片的 Leaflet 图片画布编辑、锚点配置、内置预览、显式 JSON 保存、导入导出和校验能力。

### Modified Capabilities

无。

## Impact

- 前端应用需要新增或调整 React + TypeScript 编辑器页面、内置预览页面和相关组件。
- 需要引入或使用 Leaflet 原生实例封装，使用 `L.CRS.Simple` 与 `L.ImageOverlay` 渲染非地理图片画布。
- 需要新增项目 schema、导入导出、校验、坐标转换、Scene 渲染、锚点渲染和 action runner 相关模块。
- 需要读取 `docs/img` 下的原始图片文件作为 P0 demo 资产源，并在项目配置中保存相对路径。
- 需要新增资源解析层，并为后续 Node 本地文件服务器预留 `/api/images` 或等价图片列表接口。
- 输出数据以 `project.json` 为主，不依赖后端、数据库或 `localStorage` 作为项目数据闭环。
