## 1. 项目基础与资产发现

- [x] 1.1 确认独立 Web 应用结构，补齐 Node.js + TypeScript + React + Vite 运行入口和基础页面路由。
- [x] 1.2 安装并接入 Leaflet 及必要样式，确保地图容器可在编辑器页面正常挂载。
- [x] 1.3 实现 `docs/img` 图片资产发现或静态清单，按稳定排序生成当前全部图片列表。
- [x] 1.4 实现 `assetResolver`，将 `SceneImage.url` 中的相对资源路径转换为浏览器可访问 URL。
- [x] 1.5 建立 Node TypeScript 本地图片服务边界，预留 `GET /api/images` 或等价图片列表能力。
- [x] 1.6 基于图片列表创建初始 `InteractiveMapProject`，为每张图片生成独立 Scene，并将 `startSceneId` 指向第一张图片。

## 2. 数据模型与校验

- [x] 2.1 定义 `InteractiveMapProject`、`Scene`、`SceneImage`、`ViewState`、`Anchor`、`AnchorAction` 等 TypeScript 类型。
- [x] 2.2 实现项目创建、Scene 更新、锚点新增、锚点更新、锚点删除等纯数据操作函数。
- [x] 2.3 实现完整业务校验，覆盖 `docs/img` 全量 Scene、图片路径、坐标范围、zoom 范围、ID 唯一性和引用完整性。
- [x] 2.4 区分草稿保存校验与预览/导出完整校验，保存允许未完成配置，预览和导出必须阻断错误项目。

## 3. Leaflet 图片画布

- [x] 3.1 实现 `imagePointToLatLng`、`latLngToImagePoint` 和 `getImageBounds` 坐标转换函数。
- [x] 3.2 实现 Leaflet Map 初始化，使用 `L.CRS.Simple`、`L.ImageOverlay` 和 `[[0, 0], [image.height, image.width]]` bounds。
- [x] 3.3 实现 Scene 渲染和切换逻辑，切换时清理旧 image overlay 与锚点 layer group。
- [x] 3.4 实现默认 `fitBounds`、拖拽、滚轮缩放、双击缩放和 bounds 约束。
- [x] 3.5 在 select 模式下支持空格抓手、鼠标拖拽、Mac 触控板双指平移和修饰键滚动缩放。
- [x] 3.6 修正 Scene 数据更新后的视图重置逻辑，避免新增或选中热点时被 `initialView.zoom` 自动放大。

## 4. 锚点编辑器

- [x] 4.1 实现编辑器状态，包含 `mode`、`selectedSceneId`、`selectedAnchorId`、`selectedTool`、`dirty`、`lastSavedAt` 和 `validationErrors`。
- [x] 4.2 实现 Scene 列表、顶部工具栏、Leaflet 画布和右侧属性面板布局。
- [x] 4.3 在编辑模式且 `selectedTool` 为 `anchor` 时，禁止点击图片空白区域创建点锚点。
- [x] 4.4 支持锚点选择、取消选择、拖动更新 `x/y`、删除确认，并在数据变更后标记 `dirty`。
- [x] 4.5 在属性面板支持编辑锚点 title、description、x、y、zoom、visibleMinZoom、visibleMaxZoom、style、热点区域和 `scene` action 跳转目标。
- [x] 4.6 防止点击已有锚点时穿透触发画布空白点击新增锚点。
- [x] 4.7 支持在 anchor 工具下左键框选矩形热点区域，并保存 `region.x/y/width/height`。
- [x] 4.8 在属性面板中支持通过当前项目图片选择 `scene` action 的目标 Scene。
- [x] 4.9 支持左侧 Scene 列表收起和展开，并在收起时释放主画布宽度。
- [x] 4.10 限制 Leaflet 画布在中间工作区内，确保图片 layer 不遮挡右侧属性面板。

## 5. Action 与只读预览

- [x] 5.1 实现 `focusAnchor`，点击锚点时使用 Leaflet `flyTo` 聚焦到锚点的 `x/y` 和 zoom。
- [x] 5.2 预览交互收敛为仅执行 `scene` action 图片跳转。
- [x] 5.3 跳转后默认对目标图片执行 `fitBounds`，避免目标图片缩放过大。
- [x] 5.4 实现 `scene` action 切换目标 Scene，并在存在有效 `focusAnchorId` 时聚焦目标锚点。
- [x] 5.5 实现预览跳转历史和回退按钮，并恢复跳转前视图中心和缩放。
- [x] 5.6 实现编辑器内置只读预览，进入前执行完整校验，预览中禁止新增、拖动、删除和编辑锚点。
- [x] 5.7 支持从预览返回编辑器，并恢复进入预览前的 Scene 和可恢复的选中锚点。
- [x] 5.8 在预览模式提供 Scene 图片选择入口，允许直接选择任一图片进行只读预览并支持回退。

## 6. 保存、导入与导出

- [x] 6.1 实现保存 `project.json` 草稿，保存后将 `dirty` 置为 false 并记录 `lastSavedAt`。
- [x] 6.2 实现导出 `project.json`，导出前执行完整业务校验，失败时不下载文件并展示错误。
- [x] 6.3 实现导入 `project.json`，恢复项目、Scene、锚点和 action 配置，并按 `SceneImage.url` 通过资源解析层加载原始图片。
- [x] 6.4 确保 `project.json` 只包含配置、图片相对路径和图片元信息，不包含图片二进制、data URL、运行时绝对 URL 或 Leaflet 实例数据。

## 7. 验收与测试

- [x] 7.1 验证新项目可基于 `docs/img` 当前全部 8 张图片创建 8 个 Scene。
- [x] 7.2 验证每张图片都能显示、拖拽、缩放，并只能通过框选创建热点区域。
- [x] 7.3 验证锚点拖动后保存为图片像素坐标 `x/y`，重新渲染位置不偏移。
- [x] 7.4 验证 `scene` action 图片跳转、目标整图显示和回退按钮。
- [x] 7.5 验证可通过 `scene` action 从 Scene 01 串联跳转到 Scene 08，并可从最后一张返回起始 Scene。
- [x] 7.6 验证预览模式不能新增、拖动、删除或编辑锚点。
- [x] 7.7 验证保存后的 `project.json` 和导出的 `project.json` 均可再次导入并恢复图片路径、锚点和 action。
- [x] 7.8 验证无效图片路径、历史空 URL action、越界坐标、重复 ID、无效 Scene 引用和无效 `focusAnchorId` 都会产生 validationErrors。
- [x] 7.9 验证完整校验不再要求每个 Scene 至少 5 个锚点，并会校验热点区域是否在图片范围内。
- [x] 7.10 验证预览模式热点默认全透明，悬停时才显示可点击状态。
- [x] 7.11 验证 select 模式平移手势和 Scene 列表收起后主画布扩展。
- [x] 7.12 验证预览模式可通过左侧 Scene 图片列表直接选择任一图片，并可通过回退返回选择前视图。
