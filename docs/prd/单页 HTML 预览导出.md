# 单页 HTML 预览导出需求文档

## 1. 背景

当前 Leaflet 图片画布 MVP 已支持基于 `docs/img` 的编辑器、热点框选、`scene` 图片跳转、内置只读预览、`project.json` 保存/导入/导出。

下一步需要在当前预览能力基础上，提供一个可以脱离编辑器运行的交付物：用户在预览页点击导出后生成一个单独的 `.html` 文件，文件内包含预览运行所需的项目配置、图片数据、样式和脚本。接收方双击打开该 HTML，即可看到和当前内置预览一致的只读交互效果。

本阶段导出的 HTML 需要内嵌项目和图片数据，但允许通过 CDN 加载 Leaflet JS/CSS。因此它是“单文件 HTML 交付物”，不依赖本地项目目录和开发服务器；但不是完全离线交付物。

## 2. 目标

实现“导出单页 HTML 预览”的能力：

* 导出结果是一个独立 HTML 文件。
* HTML 文件内嵌当前项目配置。
* HTML 文件内嵌当前项目使用到的图片。
* HTML 文件不依赖本地 `docs/img` 目录。
* HTML 文件不依赖运行中的开发服务器。
* HTML 文件允许通过 CDN 加载 Leaflet。
* HTML 文件打开后呈现只读预览体验。

## 3. 非目标

本阶段不做：

* 导出 zip 包。
* 独立 CMS 发布。
* 多文件静态站点发布。
* 在线图片托管。
* 编辑器功能导出。
* Leaflet JS/CSS 离线内嵌。
* `panel` action 展示。
* `url` action 跳转。
* GSAP 或复杂动画编排。
* 自动压缩图片。
* 图片瓦片化。

## 4. 用户场景

### 场景 1：编辑者导出可分享预览

1. 编辑者在编辑器中完成热点配置。
2. 编辑者点击“导出 HTML”。
3. 系统执行完整校验。
4. 校验通过后下载 `interactive-map.html`。
5. 编辑者把该 HTML 发给他人。
6. 对方双击打开 HTML，即可查看只读交互地图。

### 场景 2：脱离开发环境演示

1. 编辑者在本机导出单页 HTML。
2. 把 HTML 拷贝到无开发环境的电脑。
3. 电脑可访问 Leaflet CDN。
4. 打开 HTML 后仍能显示所有图片。
5. 点击热点可在图片之间跳转。

## 5. 功能需求

### FR-001 导出入口

预览页面顶部工具栏新增“导出 HTML”按钮。

按钮行为：

* 点击后执行完整业务校验。
* 校验失败时不下载文件，并在当前校验区域展示错误。
* 生成过程中按钮显示“生成 HTML...”并禁用重复点击。
* 校验通过后生成并下载单页 HTML。
* 导出成功或失败都不应切换当前编辑器模式。

### FR-002 导出文件命名

默认下载文件名：

```text
interactive-map.html
```

后续可以扩展为使用项目标题生成文件名，但 MVP 固定文件名即可。

### FR-003 图片内嵌

导出时，系统需要把项目中每个 Scene 使用的图片转成 data URL，并写入 HTML。

要求：

* 图片以 `data:image/png;base64,...` 形式内嵌。
* HTML 中不保留对 `/assets/docs-img/...` 的运行时依赖。
* HTML 中不依赖 `docs/img` 相对路径加载图片。
* 原始 `project.json` 保存逻辑不变，仍然不写图片二进制。

### FR-004 项目配置内嵌

导出 HTML 中需要内嵌当前项目配置。

配置内容包括：

* `schemaVersion`
* `id`
* `title`
* `createdAt`
* `updatedAt`
* `startSceneId`
* `scenes`
* `anchors`
* `region`
* `style`
* `scene action`

导出 HTML 时，系统应生成一个只用于 HTML 的 `exportedProject`：

* `exportedProject` 基于当前项目深拷贝生成。
* `exportedProject.scenes[*].image.url` 替换为对应图片的 data URL。
* `exportedProject` 不回写到编辑器状态。
* 当前编辑器内的 `project` 和保存/导出的 `project.json` 仍然保留原始 `docs/img/...` 图片路径。
* 导出失败时不改变 `dirty`，不修改当前项目，也不影响继续编辑或预览。

### FR-005 只读预览交互

导出的 HTML 打开后，需要支持当前内置预览的核心交互：

* 默认进入 `startSceneId`。
* 顶部展示项目标题、Scene 总数、当前 Scene 名称和回退按钮。
* 左侧展示 Scene 图片列表。
* 点击左侧 Scene 可直接切换图片。
* 中间使用 Leaflet 显示图片画布。
* 支持拖拽图片。
* 支持滚轮缩放。
* 支持双击缩放。
* 支持点击热点执行 `scene` 图片跳转。
* 支持回退到上一次跳转或手动选择图片前的位置。
* 支持热点默认透明，鼠标悬停时显示可点击状态。

### FR-006 只读限制

导出的 HTML 不提供任何编辑能力：

* 不显示属性面板。
* 不允许新增热点。
* 不允许拖动锚点。
* 不允许删除锚点。
* 不允许保存。
* 不允许导入。
* 不允许导出。

### FR-007 action 支持范围

单页 HTML MVP 只执行 `scene` action。

行为：

* `scene.targetSceneId` 有效时，切换到目标 Scene。
* `scene.focusAnchorId` 有效时，切换后聚焦目标锚点。
* 没有 `focusAnchorId` 时，目标图片默认 `fitBounds` 整图显示。

兼容处理：

* 历史 `panel` action 不执行。
* 历史 `url` action 不执行。
* 不支持的 action 不应导致页面崩溃。

### FR-008 单文件运行

导出的 HTML 必须可以通过以下方式运行：

* 浏览器直接打开本地文件。
* 无需启动 Node 服务。
* 无需访问 `localhost`。
* 无需额外图片文件。
* 无需额外 `project.json` 文件。
* 需要网络访问 Leaflet CDN。

如果无法访问 CDN，HTML 可以显示加载失败提示；完全离线版本放入后续扩展。

### FR-009 文件体积提示

当前 `docs/img` 图片约 14MB。图片转 base64 后，单页 HTML 预计约 20MB 以上。

MVP 可以接受该体积，但导出前应在产品设计上保留提示空间：

* 当前导出会内嵌全部图片。
* 图片越多，HTML 文件越大。
* 大文件打开可能需要更长时间。

实际提示 UI 可以后续补充，首版可先不做阻断。

### FR-010 导出失败处理

导出失败时：

* 不下载 HTML。
* 不改变 `dirty`。
* 不修改当前项目数据。
* 不退出预览模式。
* 不清空预览历史。
* 在现有校验 / 状态区域展示失败原因。

建议错误类型：

* 图片 fetch 失败。
* 图片 Blob 转 data URL 失败。
* HTML 生成失败。
* CDN 版本配置缺失。

## 6. 数据流

```text
当前 project
  ↓
完整业务校验
  ↓
收集 project.scenes[*].image.url
  ↓
resolveImageUrl(url)
  ↓
fetch 图片 Blob
  ↓
Blob 转 data URL
  ↓
深拷贝 project 为 exportedProject
  ↓
将 exportedProject.scenes[*].image.url 替换为 data URL
  ↓
生成单页 HTML 字符串
  ↓
下载 interactive-map.html
```

导出 HTML 内部运行时：

```text
读取内嵌 exportedProject
  ↓
初始化只读 Viewer
  ↓
Leaflet 使用 SceneImage.url 中的 data URL 渲染 ImageOverlay
  ↓
渲染透明热点区域
  ↓
执行 scene action / 回退 / Scene 列表切换
```

## 7. 技术方案建议

### 方案选择

推荐使用轻量 Viewer template，而不是把完整 React 编辑器打进 HTML。

原因：

* 导出文件只需要预览，不需要编辑器。
* 可减少导出体积。
* 可避免把导入、保存、属性面板等编辑逻辑暴露给观看者。
* 可让导出 HTML 更稳定。

### HTML 内容结构

单页 HTML 建议包含：

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Leaflet 图片画布预览</title>
    <style>
      /* Viewer CSS */
    </style>
    <link
      rel="stylesheet"
      href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
    />
  </head>
  <body>
    <div id="app"></div>
    <script>
      window.__PROJECT__ = {};
    </script>
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <script>
      /* Viewer runtime */
    </script>
  </body>
</html>
```

### Viewer runtime 职责

Viewer runtime 只需要实现：

* 渲染顶部项目标题、Scene 总数、当前 Scene 名称和回退按钮。
* 渲染左侧 Scene 列表。
* 初始化 Leaflet map。
* 根据当前 Scene 渲染 `ImageOverlay`。
* 根据当前 Scene 渲染热点矩形。
* 点击热点执行 `scene` action。
* 维护 preview history。
* 执行回退。
* 响应窗口 resize。

## 8. 校验规则

点击“导出 HTML”时复用当前完整校验：

* Scene 必须覆盖 `docs/img` 当前全部图片。
* 图片路径必须有效。
* 坐标必须在图片范围内。
* zoom 必须在允许范围内。
* 热点区域必须在图片范围内。
* `scene.targetSceneId` 必须存在。
* `focusAnchorId` 如存在，必须属于目标 Scene。

额外校验：

* 每张图片必须能被 fetch 成功。
* 每张图片必须能转成 data URL。
* 任一图片转换失败时，不下载 HTML，并提示失败图片路径。
* 导出失败不能改变 `dirty` 或当前项目状态。

## 9. 验收标准

1. 预览页面顶部有“导出 HTML”入口。
2. 校验失败时不会下载 HTML。
3. 生成过程中按钮显示“生成 HTML...”并禁用重复点击。
4. 校验通过后下载 `interactive-map.html`。
5. 导出失败时不改变 `dirty`，不修改当前项目，不退出预览模式。
6. 断开本地开发服务器后，HTML 仍可打开。
7. HTML 可通过 CDN 加载 Leaflet。
8. HTML 内所有图片都能显示。
9. HTML 顶部显示项目标题、Scene 总数、当前 Scene 名称和回退按钮。
10. HTML 默认显示起始 Scene。
11. HTML 左侧 Scene 列表可以切换任一图片。
12. HTML 中热点默认透明，悬停时显示可点击状态。
13. 点击热点可跳转目标 Scene。
14. 跳转目标没有 `focusAnchorId` 时，目标图片整图显示。
15. 跳转目标有 `focusAnchorId` 时，目标图片聚焦到指定锚点。
16. 回退按钮可返回跳转或手动选图前的位置。
17. HTML 中不出现编辑器属性面板。
18. HTML 中不能新增、拖动、删除锚点。
19. HTML 内嵌的 `project.scenes[*].image.url` 为 data URL。
20. HTML 运行时不通过 `/assets/docs-img/...` 或 `docs/img/...` 加载图片。

## 10. 风险与约束

### 文件体积

图片 base64 会带来约 33% 体积膨胀。当前图片合计约 14MB，单页 HTML 预计约 20MB 以上。

处理策略：

* MVP 接受该体积。
* 后续如图片数量增多，改为 zip 导出。

### 浏览器安全限制

HTML 本地打开时不能依赖 fetch 本地图片文件，因此所有图片必须在导出时内嵌完成。

### Leaflet 依赖

本阶段允许通过 CDN 加载 Leaflet JS 和 CSS。因此：

* 导出 HTML 不依赖本地服务器和图片文件。
* 导出 HTML 需要网络访问 CDN。
* 如果需要完全离线运行，后续再把 Leaflet JS/CSS 内嵌或打包进 HTML。

## 11. 后续扩展

后续可以演进：

* 导出 zip 包。
* 导出带独立图片目录的静态站点。
* 完全离线版本，内嵌 Leaflet JS/CSS。
* 图片压缩选项。
* 按需选择导出部分 Scene。
* 支持 `panel` action。
* 支持 `url` action。
* 支持自定义 HTML 标题和品牌样式。
* 支持生成分享页元信息。
