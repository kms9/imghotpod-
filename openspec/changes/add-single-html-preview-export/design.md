## Context

现有应用已经有两类导出能力：保存/导出 `project.json`，以及编辑器内置只读预览。`project.json` 导出保持配置纯净，不包含图片二进制、data URL 或运行时 URL；内置预览依赖当前 React 应用、`assetResolver` 和本地服务提供的 `/assets/docs-img/...` 图片资源。

本变更要新增第三种交付形态：从预览页导出一个单独的 `interactive-map.html`。该 HTML 内嵌项目配置和图片 data URL，允许通过 CDN 加载 Leaflet JS/CSS，打开后提供和当前内置预览一致的只读核心交互。

关键约束：

- 导出入口在预览模式显示。
- 导出的 HTML 不依赖 `docs/img`、`/assets/docs-img/...` 或本地开发服务器加载图片。
- 导出的 HTML 允许依赖 Leaflet CDN，因此不是完全离线版本。
- 当前编辑器内的 `project` 不能被导出过程污染；`project.json` 仍保存原始相对图片路径。
- 导出失败不能改变 `dirty`、不能退出预览、不能清空预览历史。

## Goals / Non-Goals

**Goals:**

- 在预览页提供“导出 HTML”能力。
- 生成 `interactive-map.html`，内嵌只读 Viewer runtime、当前项目配置和 base64 图片。
- 为 HTML 导出生成 `exportedProject`，将 `scenes[*].image.url` 替换为 data URL。
- 在导出 HTML 中提供顶部信息栏、Scene 列表、Leaflet 图片画布、透明热点、`scene` action 跳转和回退。
- 复用完整业务校验，并增加图片 fetch / data URL 转换失败处理。
- 导出过程中显示“生成 HTML...”，避免重复点击。

**Non-Goals:**

- 不实现 zip 导出。
- 不实现完全离线 Leaflet 内嵌版本。
- 不导出编辑器 React 应用。
- 不支持导出 HTML 中的编辑能力。
- 不在导出 HTML 中执行 `panel` 或 `url` action。
- 不做图片压缩、瓦片化或按 Scene 选择导出。

## Decisions

### 1. 使用轻量 Viewer template，而不是导出完整 React 应用

导出 HTML 只需要只读预览，不需要编辑、导入、保存、属性面板和 React 状态树。使用轻量 template 可以降低文件复杂度，也避免暴露编辑功能。

替代方案是把 Vite 构建产物和当前 React 应用打进 HTML；这会带来更大体积和更多状态分支，也难以保证导出后只读边界。

### 2. `exportedProject.scenes[*].image.url` 直接替换为 data URL

导出时基于当前 `project` 深拷贝生成 `exportedProject`，逐个 Scene 读取运行时图片 Blob 并转为 data URL，然后把 `SceneImage.url` 替换为该 data URL。这样导出 Viewer 不需要额外的 `imageDataUrlMap` 解析层，仍可用 `scene.image.width/height` 和现有像素坐标模型渲染热点。

编辑器当前项目不变，保存/导出 `project.json` 仍写 `docs/img/...` 相对路径，避免破坏既有数据契约。

### 3. Leaflet JS/CSS 通过 CDN 加载

本阶段目标是单 HTML 交付物，而不是完全离线包。允许 CDN 可减少生成逻辑复杂度和 HTML 文件大小。导出的 HTML 需要在无法加载 CDN 时显示可理解的失败状态。

完全离线版本后续可通过内嵌 Leaflet JS/CSS 或 zip 导出实现。

### 4. 导出失败不影响编辑器状态

导出是一次派生操作，不是项目保存。图片 fetch、data URL 转换或 HTML 生成失败时，只展示错误，不修改 `project`、`dirty`、`mode` 或 `previewHistory`。导出成功也不应把 `dirty` 置为 false，因为 HTML 导出不是项目保存。

### 5. 导出 HTML runtime 只执行 `scene` action

现有产品路径已经收敛到图片间跳转。导出 Viewer 只消费 `scene` action；历史 `panel` / `url` action 忽略且不得导致页面崩溃。这样导出行为和当前预览产品边界一致。

## Risks / Trade-offs

- **CDN 不可访问** → 导出 HTML 无法初始化 Leaflet。Viewer 应显示加载失败提示；完全离线版本放入后续扩展。
- **文件体积较大** → 当前图片约 14MB，base64 后预计 20MB 以上。MVP 接受该体积；生成期间通过“生成 HTML...”状态降低误操作。
- **图片转换耗时** → 多张图片 fetch / Blob 转 data URL 可能让 UI 短暂等待。导出按钮需要禁用重复点击，错误需要可恢复。
- **HTML 内嵌 JSON 安全** → 项目标题、Scene 名称和锚点标题来自项目数据。生成 HTML 时需要安全序列化 JSON，Viewer 渲染文本时使用 `textContent` 或等价转义，避免 `</script>` 或 HTML 注入破坏页面。
- **Viewer 逻辑和内置预览重复** → 轻量 Viewer 会和 React 预览存在部分重复逻辑。MVP 接受重复以换取单文件导出简单性；后续可抽取共享纯函数。
