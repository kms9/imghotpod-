# Obsidian 插件化调研

## 背景

当前项目已经完成 Leaflet 图片画布 MVP 的核心流程：基于图片生成 Scene、框选热点、设置图片间跳转、编辑模式、预览模式、回退逻辑、保存 `project.json`，以及导出单页 HTML 预览。

下一步需要评估：如何将当前 Web MVP 转化为 Obsidian 插件，让用户可以在 Obsidian Vault 内完成同样的完整流程。

参考资料：

- Obsidian Developer Docs: https://docs.obsidian.md/
- Build a plugin: https://docs.obsidian.md/Plugins/Getting%20started/Build%20a%20plugin
- Vault API: https://docs.obsidian.md/Plugins/Vault
- Sample Plugin: https://github.com/obsidianmd/obsidian-sample-plugin

## 调研结论

可以实现 Obsidian 插件化，但不建议把当前 Web App 原样搬进 Obsidian。

更合理的方式是将当前逻辑拆成三层：

- 共享业务层：复用项目数据模型、坐标转换、校验、action 执行、单页 HTML 导出生成逻辑。
- Obsidian 适配层：替换图片发现、图片 URL 解析、项目文件保存、HTML 文件输出。
- 插件宿主层：使用 Obsidian Plugin、Command、Custom View、Notice 和 Vault API 提供入口与文件能力。

## MVP 目标

Obsidian 插件 MVP 需要支持完整流程验证：

1. 用户在 Vault 中选择或配置一个图片目录。
2. 插件基于目录中的图片创建项目 Scene。
3. 插件在 Obsidian 自定义 View 中打开图片画布。
4. 用户在编辑模式下框选热点区域。
5. 用户为热点选择目标图片 Scene。
6. 用户保存项目 JSON 到 Vault。
7. 用户切换到预览模式验证跳转、回退和 Scene 选择。
8. 用户导出单页 HTML，导出的 HTML 内嵌图片 data URL，可独立打开。

## 推荐用户流程

### 创建项目

用户在 Vault 中准备图片目录，例如：

```text
HotspotDemo/images/
```

插件提供命令：

```text
Create image canvas project
```

执行后：

- 插件扫描图片目录。
- 每张图片生成一个 Scene。
- 创建项目文件：

```text
HotspotDemo/project.imghotpod.json
```

### 打开项目

插件提供命令：

```text
Open image canvas project
```

用户选择或从当前文件打开 `project.imghotpod.json` 后：

- 插件打开自定义 View。
- View 读取项目 JSON。
- View 根据项目里的图片相对路径加载 Vault 图片。
- 默认进入编辑模式。

### 编辑模式

编辑模式保留当前 MVP 的核心能力：

- 左侧 Scene 列表。
- 中间 Leaflet 图片画布。
- 右侧热点属性面板。
- select 模式平移图片。
- anchor 模式左键框选热点区域。
- 热点 action 仅支持 `scene` 跳转。
- 目标 Scene 通过当前项目已有图片选择。
- 保存按钮将项目写回 Vault JSON 文件。

### 预览模式

预览模式保留当前 MVP 的只读能力：

- 禁止新增、拖动、删除或编辑热点。
- 热点默认透明。
- 鼠标悬停热点时显示手型和可点击状态。
- 点击热点跳转到目标 Scene。
- 支持回退到上一 Scene 和上一视图。
- 支持从 Scene 列表直接选择任意图片预览。

### 导出单页 HTML

预览模式显示：

```text
导出 HTML
```

点击后：

- 插件执行完整项目校验。
- 插件读取项目中每张图片对应的 Vault 文件。
- 插件将图片转为 base64 data URL。
- 插件生成 `exportedProject`，不修改当前项目 JSON。
- 插件生成单页 HTML。
- 插件写入 Vault：

```text
HotspotDemo/interactive-map.html
```

导出的 HTML：

- 内嵌项目 JSON。
- 内嵌图片 data URL。
- 可以通过 CDN 加载 Leaflet。
- 支持只读预览、Scene 列表、热点跳转、回退。
- 不提供编辑、保存、导入或再次导出能力。

## 当前逻辑迁移评估

### 可直接复用

以下模块可以作为共享业务层迁移：

```text
src/lib/types.ts
src/lib/project.ts
src/lib/validation.ts
src/lib/coordinates.ts
src/lib/actionRunner.ts
```

这些模块主要处理：

- 项目 Schema。
- Scene 与 Anchor 数据结构。
- 图片像素坐标。
- 热点区域数据。
- `scene` action。
- 项目校验。
- 数据更新。

### 可部分复用

以下模块或组件可以保留主体逻辑，但需要改造输入输出：

```text
src/App.tsx
src/components/LeafletCanvas.tsx
src/components/SceneRail.tsx
src/components/InspectorPanel.tsx
src/styles.css
```

需要改造点：

- 不再从 `STATIC_IMAGE_ASSETS` 初始化项目。
- 不再依赖浏览器下载。
- 不再依赖 `/assets/docs-img/...`。
- 保存和导入由 Obsidian Vault API 接管。
- 错误提示同时写入 View 内状态和 Obsidian Notice。

### 需要替换

以下逻辑在 Obsidian 插件中需要替换：

```text
src/main.tsx
src/lib/assets.ts
src/lib/assetResolver.ts
src/lib/imageManifest.ts
server/index.ts
```

替换原因：

- Obsidian 插件不需要 Express 本地服务。
- 图片来源不是固定 `docs/img`。
- 图片运行时 URL 应由 Obsidian 提供。
- 插件入口不是浏览器 HTML，而是 Obsidian Plugin 主类。

## Obsidian 插件架构建议

建议以官方 sample plugin 为基础创建插件工程。

推荐目录结构：

```text
obsidian-plugin/
  manifest.json
  main.ts
  styles.css
  src/
    main.ts
    ImageCanvasPlugin.ts
    views/
      ImageCanvasView.ts
    adapters/
      obsidianAssets.ts
      obsidianProjectStore.ts
      obsidianHtmlExport.ts
    react/
      AppRoot.tsx
    shared/
      types.ts
      project.ts
      validation.ts
      coordinates.ts
      actionRunner.ts
```

### Plugin 主类

职责：

- 注册命令。
- 注册 ribbon icon。
- 注册自定义 View。
- 加载和保存插件设置。
- 打开项目 View。

建议命令：

```text
Create image canvas project
Open image canvas project
Export current image canvas as HTML
```

### 自定义 View

职责：

- 在 Obsidian Workspace 中承载 React 应用。
- 接收当前项目文件路径。
- 挂载和卸载 React root。
- 与 Obsidian Plugin 主类通信。

### Obsidian Assets Adapter

职责：

- 扫描 Vault 图片目录。
- 过滤图片文件。
- 获取图片宽高。
- 将 Vault 图片路径解析为 Leaflet 可用 URL。

编辑和预览时的数据流：

```text
Vault 图片文件
  -> TFile
  -> app.vault.getResourcePath(file)
  -> Leaflet ImageOverlay
```

### Obsidian Project Store

职责：

- 创建项目 JSON。
- 读取项目 JSON。
- 保存项目 JSON。
- 避免覆盖外部修改。
- 保持项目 JSON 内图片路径为 Vault 相对路径。

项目保存时的数据流：

```text
InteractiveMapProject
  -> serializeProject()
  -> project.imghotpod.json
  -> Vault 文件
```

### Obsidian HTML Export Adapter

职责：

- 执行完整校验。
- 根据项目图片路径读取 Vault 图片文件。
- 转换为 data URL。
- 生成单页 HTML。
- 写入 `interactive-map.html`。
- 失败时不修改项目、不改变 dirty、不影响当前预览历史。

导出数据流：

```text
project.imghotpod.json
  -> scenes[*].image.url
  -> Vault TFile
  -> ArrayBuffer
  -> base64 data URL
  -> exportedProject
  -> standalone HTML
  -> Vault interactive-map.html
```

## 数据契约

### 项目 JSON

Obsidian 插件内的项目 JSON 仍沿用当前数据模型：

```json
{
  "schemaVersion": "leaflet-image-canvas/v1",
  "id": "project-leaflet-image-canvas",
  "title": "Leaflet 图片画布 MVP",
  "startSceneId": "scene-01",
  "scenes": []
}
```

`scenes[*].image.url` 保存 Vault 相对路径，例如：

```text
HotspotDemo/images/scene-01.png
```

项目 JSON 不保存：

- base64 图片。
- Obsidian resource URL。
- blob URL。
- 本机绝对路径。
- HTTP 本地服务地址。

### 导出 HTML

导出 HTML 中的 `exportedProject.scenes[*].image.url` 替换为：

```text
data:image/png;base64,...
```

该替换只发生在导出副本中，不回写项目 JSON。

## Leaflet 策略

Obsidian 插件内部编辑器建议将 Leaflet 作为插件依赖打包。

原因：

- 插件内部 View 应尽量避免依赖 CDN。
- Obsidian 插件加载应更稳定。
- 当前编辑和预览需要 Leaflet 核心交互。

单页 HTML 导出可以继续使用 CDN 加载 Leaflet。

原因：

- 当前需求已允许导出 HTML 依赖 CDN。
- 可以降低 HTML 文件体积。
- HTML 内部图片仍然使用 data URL，不依赖 Vault。

## MVP 范围

### 包含

- 桌面端 Obsidian 插件。
- 基于 Vault 图片目录创建项目。
- 打开和保存项目 JSON。
- 编辑模式。
- 预览模式。
- Scene 跳转 action。
- 回退逻辑。
- Scene 列表选择。
- 单页 HTML 导出。
- 导出失败错误提示。

### 不包含

- 移动端完整支持。
- 多人协同冲突处理。
- Obsidian Markdown 嵌入渲染。
- 发布到 Obsidian 社区插件市场。
- panel/url action 恢复。
- 自动同步外部图片目录变化。
- 图片裁剪、压缩或重采样。
- 多项目管理后台。

## 风险与问题

### 图片宽高获取

插件扫描 Vault 图片后需要知道图片宽高。可以通过临时 `Image()` 加载 `getResourcePath()` 返回的资源 URL 获取宽高。

风险：

- 大图加载会耗时。
- 需要错误处理。

### Vault 文件路径稳定性

项目 JSON 使用 Vault 相对路径保存图片。用户移动或重命名图片后，项目会找不到资源。

MVP 可以先提示缺失资源，不做自动修复。

### Obsidian View 生命周期

React root 需要在 View 打开时挂载，在 View 关闭时卸载，避免内存泄漏。

### 文件写入冲突

如果用户在外部修改了项目 JSON，直接保存可能覆盖外部修改。

MVP 可以先采用简单保存策略，后续再增加保存前版本检查。

### 插件内外导出策略差异

插件内部 Leaflet 建议打包，导出 HTML 允许 CDN。两套运行环境需要保持相同的数据解释逻辑。

## 建议下一步

1. 将本文转化为 PRD：`docs/prd/Obsidian 插件化.md`。
2. 使用 `$openspec-explore` 检查产品完整性。
3. 使用 `$openspec-propose` 输出正式 spec。
4. 再使用 `$openspec-apply-change` 进入实现。
