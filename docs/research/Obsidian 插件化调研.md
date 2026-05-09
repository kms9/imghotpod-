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

进一步调研后，Obsidian MVP 更推荐采用“图片文件 + 同名 sidecar 配置文件”的模型，而不是优先采用中心化 `project.imghotpod.json`。

原因：

- Obsidian 用户天然围绕文件组织内容。
- 通过同名配置文件可以直接判断某张图片是否已有热点和跳转配置。
- 图片可以独立存在，没有配置时也可以作为跳转目标。
- 移动、复制、分享单张图片及其配置时，文件关系更直观。
- 中心化项目文件可以作为后续增强能力，用于项目标题、全局排序、起始页和批量管理。

## MVP 目标

Obsidian 插件 MVP 需要支持完整流程验证：

1. 用户在 Vault 中打开一张图片。
2. 插件查找是否存在同名 sidecar 配置文件。
3. 插件在 Obsidian 自定义 View 中打开图片画布。
4. 用户在编辑模式下框选热点区域。
5. 用户为热点选择目标图片。
6. 用户保存当前图片的 sidecar 配置文件。
7. 用户切换到预览模式验证跳转、回退和图片选择。
8. 用户导出单页 HTML，导出的 HTML 内嵌所有可达图片的 data URL，可独立打开。

## 推荐方案：图片同名 Sidecar 配置

Obsidian MVP 推荐使用同名 sidecar 文件作为图片热点配置的主存储。

示例：

```text
Demo/
  home.png
  home.imghotpod.json

  detail.png
  detail.imghotpod.json

  checkout.png
```

含义：

- `home.png` 是原始图片。
- `home.imghotpod.json` 是 `home.png` 的热点和跳转配置。
- `detail.png` 有自己的热点和跳转配置。
- `checkout.png` 没有同名配置文件，表示它目前没有热点，但仍然可以作为跳转目标。

这种模型下，“当前图片是否有对应跳转配置”的判断非常直接：

```text
imagePath = Demo/home.png
sidecarPath = Demo/home.imghotpod.json
```

如果 sidecar 文件存在，插件读取并渲染热点；如果不存在，插件以空热点配置打开图片。

### Sidecar 数据契约

sidecar 文件建议使用独立于 Web MVP 中 `InteractiveMapProject` 的轻量结构：

```json
{
  "schemaVersion": "imghotpod-image/v1",
  "imagePath": "Demo/home.png",
  "imageWidth": 1920,
  "imageHeight": 1080,
  "anchors": [
    {
      "id": "anchor-01",
      "title": "进入详情页",
      "description": "",
      "x": 450,
      "y": 265,
      "zoom": 1,
      "region": {
        "x": 360,
        "y": 220,
        "width": 180,
        "height": 90
      },
      "style": {
        "color": "#2d5f9a",
        "size": 16
      },
      "action": {
        "type": "scene",
        "targetImagePath": "Demo/detail.png",
        "focusAnchorId": null
      }
    }
  ]
}
```

关键变化：

- `imagePath` 保存当前图片的 Vault 相对路径。
- `action.targetImagePath` 保存跳转目标图片的 Vault 相对路径。
- 不使用 `targetSceneId` 作为 Obsidian MVP 的主跳转标识。
- 不保存 Obsidian resource URL、blob URL、base64 或本机绝对路径。

### 为什么不用 targetSceneId

当前 Web MVP 中 `scene.id` 来源于中心化项目结构，适合 `project -> scenes -> anchors` 的数据模型。

Obsidian 中用户面对的是文件系统。对于 sidecar 模型，图片路径比 scene id 更稳定、更可解释，也更容易跨文件跳转：

```text
targetImagePath = Demo/detail.png
```

如果后续引入中心化项目集合，可以在项目层生成临时 scene id，但 sidecar 文件里仍建议保留图片路径作为真实引用。

## Sidecar 模型下的用户流程

### 从图片打开

用户在 Obsidian 文件列表中选中或打开图片，例如：

```text
Demo/home.png
```

插件提供命令：

```text
Open as interactive image
```

执行后：

- 插件确认当前文件是图片。
- 插件计算 sidecar 路径 `Demo/home.imghotpod.json`。
- 如果 sidecar 存在，读取配置。
- 如果 sidecar 不存在，创建内存中的空配置。
- 插件打开自定义 View 并渲染图片画布。

### 从配置文件打开

插件也可以注册自定义扩展：

```text
.imghotpod.json
```

用户打开 `home.imghotpod.json` 时：

- 插件读取配置中的 `imagePath`。
- 插件找到对应图片文件。
- 插件打开自定义 View。

如果图片文件不存在，View 显示资源缺失错误。

### 编辑模式

编辑模式应运行在插件自己的 `ItemView` 中，不应改造 Obsidian 默认图片预览器。

编辑流程：

```text
用户打开 home.png
  -> 插件查找 home.imghotpod.json
  -> 读取图片和配置
  -> app.vault.getResourcePath(home.png)
  -> Leaflet ImageOverlay 渲染图片
  -> 用户框选热点
  -> 右侧选择目标图片
  -> 保存写回 home.imghotpod.json
```

编辑模式能力：

- 使用 Leaflet 显示当前图片。
- select 模式支持平移和缩放。
- anchor 模式必须通过左键框选创建热点。
- 单击空白区域不创建点锚点。
- 右侧属性面板编辑热点标题、描述、区域、缩放和目标图片。
- 目标图片选择来自当前目录或配置范围内的图片文件。
- 保存时写入当前图片的 sidecar 文件。

目标图片候选可以先限制在当前图片同目录：

```text
Demo/*.png
Demo/*.jpg
Demo/*.jpeg
Demo/*.webp
```

后续再扩展为用户配置的搜索范围。

### 正常预览和跳转

预览模式与编辑模式共用同一个 `ItemView`，只是切换为只读状态。

预览流程：

```text
当前图片 home.png
  -> 读取 home.imghotpod.json
  -> 渲染透明热点
  -> 用户点击热点
  -> action.targetImagePath = Demo/detail.png
  -> 加载 detail.png
  -> 查找 detail.imghotpod.json
  -> 渲染 detail 的热点
```

如果目标图片没有 sidecar 文件：

- 插件仍然跳转并显示目标图片。
- 目标图片热点列表为空。
- 用户可以切回编辑模式后为目标图片创建配置。

回退历史记录：

```json
{
  "imagePath": "Demo/home.png",
  "view": {
    "x": 960,
    "y": 540,
    "zoom": 0
  }
}
```

回退时：

- 恢复上一张图片。
- 恢复上一视图中心和缩放。
- 不修改任何 sidecar 文件。

### 图片选择

预览模式需要提供图片选择能力。

MVP 中图片列表可以来自当前目录：

```text
Demo/
  home.png
  detail.png
  checkout.png
```

点击图片列表项时：

- 加载对应图片。
- 查找对应 sidecar。
- 记录切换前的图片路径和视图到回退历史。

### Sidecar 模型下的单页 HTML 导出

导出 HTML 时，从当前图片开始收集所有可达图片。

示例：

```text
home.png
  -> home.imghotpod.json
  -> target: detail.png
  -> detail.imghotpod.json
  -> target: checkout.png
```

导出流程：

```text
startImagePath
  -> 读取 start sidecar
  -> 遍历 scene action 的 targetImagePath
  -> 递归读取目标图片 sidecar
  -> 收集所有可达图片
  -> 读取 Vault 图片二进制
  -> 转换为 data URL
  -> 生成 standalone exported graph
  -> 生成 interactive-map.html
```

导出数据结构可以从 sidecar 图转换为 HTML Viewer 使用的图结构：

```json
{
  "schemaVersion": "imghotpod-html/v1",
  "startImagePath": "Demo/home.png",
  "images": [
    {
      "path": "Demo/home.png",
      "name": "home.png",
      "width": 1920,
      "height": 1080,
      "dataUrl": "data:image/png;base64,...",
      "anchors": []
    }
  ]
}
```

导出的 HTML：

- 不依赖 Vault。
- 不依赖 Obsidian。
- 图片使用 data URL。
- Leaflet 可以继续通过 CDN 加载。
- 支持图片列表、热点跳转、回退。
- 不提供编辑能力。

## Sidecar 方案与中心化项目方案对比

| 维度 | Sidecar 方案 | 中心化项目方案 |
| --- | --- | --- |
| Obsidian 文件心智 | 更贴近文件系统 | 更像独立应用 |
| 判断图片是否有配置 | 查找同名 sidecar 即可 | 需要扫描项目 scenes |
| 单图迁移 | 图片和配置一起移动更直观 | 需要维护项目引用 |
| 全局排序和起始页 | MVP 弱一些 | 天然支持 |
| 多图片批量管理 | 需要后续增强 | 天然支持 |
| 跳转引用 | `targetImagePath` | `targetSceneId` |
| MVP 推荐程度 | 推荐 | 暂不作为主路径 |
 
结论：Obsidian MVP 优先采用 sidecar 方案。中心化项目方案保留为后续“项目集合”能力。

## 备选方案：中心化项目流程

以下流程来自早期调研，适合后续做“项目集合”能力，不建议作为 Obsidian MVP 主路径。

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

### Sidecar JSON

Obsidian MVP 的主存储是图片同名 sidecar JSON：

```json
{
  "schemaVersion": "imghotpod-image/v1",
  "imagePath": "HotspotDemo/images/home.png",
  "imageWidth": 1920,
  "imageHeight": 1080,
  "anchors": []
}
```

`imagePath` 和 `anchors[*].action.targetImagePath` 保存 Vault 相对路径，例如：

```text
HotspotDemo/images/home.png
HotspotDemo/images/detail.png
```

sidecar JSON 不保存：

- base64 图片。
- Obsidian resource URL。
- blob URL。
- 本机绝对路径。
- HTTP 本地服务地址。

### 中心化项目 JSON

中心化 `project.imghotpod.json` 可以作为后续增强能力，用于项目标题、起始图片、全局排序和批量管理。

如果后续引入中心化项目文件，仍应遵守：

- 项目文件只保存 Vault 相对图片路径。
- 不保存图片二进制或 data URL。
- 可以在运行时从图片路径派生 scene id，但不应替代真实文件引用。

### 导出 HTML

导出 HTML 中的图片引用替换为：

```text
data:image/png;base64,...
```

该替换只发生在导出副本中，不回写 sidecar JSON 或中心化项目 JSON。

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
- 从图片文件打开交互式图片 View。
- 查找、创建、读取和保存同名 sidecar JSON。
- 编辑模式。
- 预览模式。
- 基于 `targetImagePath` 的图片跳转 action。
- 回退逻辑。
- 图片列表选择。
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
- 中心化 `project.imghotpod.json` 项目集合能力。

## 风险与问题

### 图片宽高获取

插件扫描 Vault 图片后需要知道图片宽高。可以通过临时 `Image()` 加载 `getResourcePath()` 返回的资源 URL 获取宽高。

风险：

- 大图加载会耗时。
- 需要错误处理。

### Vault 文件路径稳定性

sidecar JSON 使用 Vault 相对路径保存当前图片和目标图片。用户移动或重命名图片后，配置可能找不到资源。

MVP 可以先提示缺失资源，不做自动修复。

### Obsidian View 生命周期

React root 需要在 View 打开时挂载，在 View 关闭时卸载，避免内存泄漏。

### 文件写入冲突

如果用户在外部修改了 sidecar JSON，直接保存可能覆盖外部修改。

MVP 可以先采用简单保存策略，后续再增加保存前版本检查。

### 插件内外导出策略差异

插件内部 Leaflet 建议打包，导出 HTML 允许 CDN。两套运行环境需要保持相同的数据解释逻辑。

## 建议下一步

1. 将本文转化为 PRD：`docs/prd/Obsidian 插件化.md`。
2. 使用 `$openspec-explore` 检查产品完整性。
3. 使用 `$openspec-propose` 输出正式 spec。
4. 再使用 `$openspec-apply-change` 进入实现。
