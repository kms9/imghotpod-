# Obsidian 插件化需求文档

## 1. 背景

当前 Leaflet 图片画布 MVP 已经支持基于本地图片的热点框选、图片间跳转、编辑模式、只读预览、回退逻辑、显式 JSON 保存，以及单页 HTML 预览导出。

下一阶段需要将这套能力迁移为 Obsidian 插件，让用户可以在 Obsidian Vault 内围绕图片文件完成交互热点配置、预览跳转和单页 HTML 导出。

Obsidian 版本不应直接照搬当前 Web App 的中心化 `project.json` 模型。Obsidian 用户天然以文件为核心管理内容，因此 MVP 优先采用“图片文件 + 同名 sidecar 配置文件”的模型。

## 2. 产品目标

Obsidian 插件 MVP 需要跑通以下完整流程：

1. 用户在 Vault 中选择或打开一张图片。
2. 插件根据图片路径查找同名 sidecar 配置文件。
3. 如果 sidecar 存在，读取已有热点配置。
4. 如果 sidecar 不存在，以空配置打开，不立即创建文件。
5. 插件在 Obsidian 自定义 View 中显示 Leaflet 图片画布。
6. 用户在编辑模式下框选热点区域。
7. 用户为热点选择目标图片。
8. 用户保存当前图片的 sidecar 配置。
9. 用户切换到预览模式验证图片跳转、回退和图片选择。
10. 用户从当前图片开始导出单页 HTML，HTML 内嵌所有可达图片并可独立打开。

## 3. 非目标

MVP 不做：

- 中心化 `project.imghotpod.json` 项目集合。
- 递归扫描整个 Vault。
- Markdown 阅读模式嵌入渲染。
- Obsidian 移动端完整适配。
- 发布到 Obsidian 社区插件市场。
- 多人协同和冲突合并。
- 图片重命名或移动后的自动修复。
- 图片裁剪、压缩、重采样或瓦片化。
- `panel` action 展示。
- `url` action 跳转。
- GIF 动图语义。
- 完全离线 Leaflet 内嵌导出。

中心化项目文件可以作为后续增强能力，用于项目标题、起始图片、全局排序和批量管理，但不作为 Obsidian MVP 的主路径。

## 4. 核心概念

### 4.1 图片文件

插件支持的静态图片扩展：

```text
.png
.jpg
.jpeg
.webp
```

MVP 不支持 `.gif` 动图语义。后续如果需要支持 GIF，应先明确热点坐标是否绑定首帧、播放状态或时间点。

### 4.2 Sidecar 配置文件

每张图片可以有一个同名 sidecar 配置文件。

命名规则：

```text
Demo/home.png
-> Demo/home.imghotpod.json

Demo/a.b.png
-> Demo/a.b.imghotpod.json
```

判断当前图片是否有热点配置：

```text
sidecarPath = 去掉图片扩展名 + ".imghotpod.json"
```

如果 sidecar 文件存在，插件读取并渲染热点。

如果 sidecar 文件不存在，插件以内存中的空配置打开图片。只有用户点击保存时，才创建 sidecar 文件。

### 4.3 跳转目标

Obsidian MVP 中，热点跳转目标使用 Vault 相对图片路径：

```text
targetImagePath = "Demo/detail.png"
```

不使用当前 Web MVP 的 `targetSceneId` 作为主引用。原因是 Obsidian 中真实稳定的对象是文件路径，而不是中心化项目里的 Scene id。

## 5. 用户角色

| 角色 | 说明 |
| --- | --- |
| Obsidian 编辑者 | 在 Vault 中打开图片、创建热点、配置跳转、保存 sidecar、导出 HTML |
| Obsidian 观看者 | 在插件预览模式中点击热点、切换图片、回退 |
| HTML 接收者 | 脱离 Obsidian 打开导出的单页 HTML 只读查看交互效果 |
| 开发者 | 维护插件、适配 Obsidian API、复用现有 Leaflet 与导出逻辑 |

## 6. 用户流程

### 6.1 从图片打开交互式 View

1. 用户在 Obsidian 文件列表中选中或打开图片。
2. 用户执行命令：

```text
Open as interactive image
```

3. 插件确认当前文件是支持的图片类型。
4. 插件计算 sidecar 路径。
5. 插件读取 sidecar；如果不存在，则创建内存空配置。
6. 插件打开自定义 `ItemView`。
7. View 使用 Leaflet 渲染当前图片。

### 6.2 从 sidecar 打开

插件可以注册 `.imghotpod.json` 扩展对应的自定义 View。

用户打开 sidecar 文件时：

1. 插件读取 sidecar JSON。
2. 插件读取 `imagePath`。
3. 插件查找对应图片文件。
4. 如果图片存在，打开交互式图片 View。
5. 如果图片不存在，显示资源缺失错误。

### 6.3 编辑模式

编辑模式运行在插件自己的 `ItemView` 中，不改造 Obsidian 默认图片预览器。

编辑能力：

- 使用 Leaflet 显示当前图片。
- 支持拖拽和平移图片。
- 支持滚轮缩放和双击缩放。
- 默认工具为 `select`。
- `select` 模式下点击空白区域不新增热点。
- `anchor` 模式下必须通过左键框选矩形区域创建热点。
- 单击图片空白区域不能创建点锚点。
- 热点保存 `region.x/y/width/height`。
- `anchor.x/y` 保存为热点区域中心点。
- 右侧属性面板支持编辑热点标题、描述、区域、聚焦 zoom、样式和目标图片。
- 新增热点默认 action 为 `scene`。
- action 目标通过图片选择器选择。
- 保存时写入当前图片的 sidecar 文件。

### 6.4 目标图片选择

MVP 中，目标图片候选范围为当前图片所在目录下的静态图片文件。

示例：

```text
Demo/
  home.png
  detail.png
  checkout.webp
  readme.md
```

目标选择列表应包含：

```text
home.png
detail.png
checkout.webp
```

不递归子目录，不扫描整个 Vault。

### 6.5 保存

保存是图片级操作，不是项目级操作。

保存行为：

- 用户点击保存后，插件创建或更新当前图片的 sidecar 文件。
- 保存不要求完整跳转校验通过。
- 保存成功后将当前图片 dirty 状态设置为 false。
- 保存成功后记录最近保存时间。
- 保存失败时显示错误，不清空当前编辑状态。

如果用户打开图片后没有做任何修改，不应自动创建 sidecar 文件。

### 6.6 Dirty 状态

Obsidian MVP 使用图片级 dirty 状态：

```json
{
  "currentImagePath": "Demo/home.png",
  "currentSidecarPath": "Demo/home.imghotpod.json",
  "dirty": true
}
```

当用户创建、移动、删除或修改热点属性时，当前图片 dirty 变为 true。

当 dirty 为 true 且用户尝试跳转到其他图片、从图片列表切换图片或关闭 View 时，MVP 应提示用户先保存或放弃修改。为降低实现复杂度，首版可以阻止跳转并提示保存。

## 7. 预览模式

预览模式与编辑模式共用同一个 Obsidian `ItemView`，但切换为只读状态。

预览能力：

- 不允许新增热点。
- 不允许拖动热点。
- 不允许删除热点。
- 不显示编辑表单或禁用编辑表单。
- 热点默认全透明。
- 鼠标悬停热点时显示可点击状态和手型光标。
- 点击热点执行 `scene` action。
- 支持图片列表选择。
- 支持回退。

### 7.1 图片跳转

点击热点时：

1. 插件读取 `action.targetImagePath`。
2. 插件确认目标图片存在。
3. 插件记录当前图片路径、视图中心和缩放到回退历史。
4. 插件加载目标图片。
5. 插件查找目标图片 sidecar。
6. 如果目标 sidecar 存在，渲染目标热点。
7. 如果目标 sidecar 不存在，显示目标图片且热点为空。

如果 `targetImagePath` 指向的图片不存在，预览不应静默失败，应显示错误：

```text
目标图片不存在: Demo/detail.png
```

### 7.2 回退

回退历史结构：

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

用户点击回退按钮时：

- 恢复上一张图片。
- 恢复上一视图中心和缩放。
- 不修改任何 sidecar 文件。

### 7.3 图片列表选择

预览模式需要显示当前目录的图片列表。

用户点击图片列表中的图片时：

- 如果当前图片 dirty 为 true，提示用户先保存或放弃。
- 如果允许切换，记录当前图片路径和视图到回退历史。
- 加载目标图片和对应 sidecar。

## 8. 数据结构

### 8.1 Sidecar JSON

sidecar JSON 示例：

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

约束：

- `schemaVersion` 固定为 `imghotpod-image/v1`。
- `imagePath` 保存 Vault 相对图片路径。
- `imageWidth/imageHeight` 保存创建或最近保存时的图片尺寸快照。
- `anchors[*].x/y` 使用图片像素坐标。
- `anchors[*].region` 使用图片像素坐标。
- `action.type` MVP 只支持 `scene`。
- `targetImagePath` 保存 Vault 相对图片路径。

sidecar JSON 不保存：

- base64 图片。
- Obsidian resource URL。
- blob URL。
- 本机绝对路径。
- HTTP 本地服务地址。

### 8.2 图片尺寸变化

插件打开图片时应读取实际图片宽高。

如果实际图片尺寸与 sidecar 中保存的 `imageWidth/imageHeight` 不一致：

- 插件显示尺寸变化提示。
- 插件允许用户继续查看。
- 现有热点坐标先按原像素坐标展示。
- MVP 不自动缩放或迁移热点坐标。

## 9. 校验规则

### 9.1 保存校验

保存 sidecar 时需要基础校验：

- JSON 可序列化。
- `imagePath` 指向当前图片。
- 图片路径为 Vault 相对路径。
- 锚点坐标在图片范围内。
- 热点区域在图片范围内。
- zoom 在允许范围内。

保存不强制要求目标图片存在，允许用户保存未完成草稿。

### 9.2 预览校验

进入预览和执行跳转时需要业务校验：

- 当前图片存在。
- sidecar schemaVersion 支持。
- 当前图片尺寸可读取。
- 热点区域有效。
- `scene` action 的 `targetImagePath` 非空。
- 跳转时目标图片存在。
- `focusAnchorId` 如果存在，应能在目标图片 sidecar 中找到。

### 9.3 导出校验

导出单页 HTML 前需要完整校验：

- 当前图片存在。
- 从当前图片开始的所有可达目标图片都存在。
- 所有可达 sidecar 都可解析。
- 所有可达热点区域在对应图片范围内。
- 所有可达 `targetImagePath` 都有效。
- 图片二进制可读取。
- 图片可转换为 data URL。

## 10. 单页 HTML 导出

### 10.1 导出入口

预览模式显示“导出 HTML”按钮。

导出时：

- 按钮显示“生成 HTML...”。
- 禁止重复点击。
- 导出失败时显示具体错误。
- 导出失败不修改 sidecar。
- 导出失败不改变 dirty。
- 导出失败不清空预览历史。

### 10.2 导出范围

MVP 从当前图片开始，只导出可达图片。

可达图片定义：

```text
当前图片
  -> 当前 sidecar 的 scene action targetImagePath
  -> 目标图片 sidecar 的 scene action targetImagePath
  -> ...
```

不导出当前目录中的所有图片。

导出遍历必须处理循环引用。

示例：

```text
home.png -> detail.png -> home.png
```

实现上需要维护：

```text
visitedImagePaths
```

已经访问过的图片不重复处理。

### 10.3 导出数据

导出时生成只用于 HTML 的图结构：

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

导出数据不回写 sidecar 文件。

### 10.4 HTML Viewer

导出的 HTML：

- 文件名默认为 `interactive-map.html`。
- 内嵌导出图结构。
- 内嵌所有可达图片的 data URL。
- 允许通过 CDN 加载 Leaflet。
- 不依赖 Obsidian。
- 不依赖 Vault。
- 不依赖本地开发服务器。
- 支持图片列表。
- 支持透明热点。
- 支持热点跳转。
- 支持回退。
- 不提供编辑、保存、导入或再次导出能力。

## 11. Obsidian 技术适配要求

### 11.1 插件入口

插件需要提供：

- 自定义 `ItemView`。
- 打开交互式图片的命令。
- 可选 ribbon icon。
- 可选 `.imghotpod.json` 自定义扩展 View。
- 插件设置页。

### 11.2 文件 API

插件应通过 Obsidian Vault API 访问文件：

- 使用 Vault 相对路径定位图片和 sidecar。
- 使用 `getResourcePath` 或等价 API 获取图片运行时 URL。
- 使用文本读写 API 读取和保存 sidecar JSON。
- 使用二进制读取 API 读取图片并导出 data URL。

插件不应在 sidecar 中保存运行时 URL。

### 11.3 Leaflet 策略

Obsidian 插件内部编辑器应将 Leaflet 作为插件依赖打包。

导出的单页 HTML 允许通过 CDN 加载 Leaflet。

## 12. 页面结构

Obsidian 自定义 View 建议布局：

```text
┌──────────────────────────────────────────────────────────────┐
│ Toolbar: 图片名 | 编辑/预览 | 保存 | 回退 | 导出 HTML          │
├───────────────┬──────────────────────────────┬───────────────┤
│ 图片列表       │ Leaflet 图片画布              │ 属性/校验面板   │
│ 当前目录图片   │ 热点区域 / 透明热点            │ 热点配置        │
│ 可收起         │                              │ 保存状态        │
└───────────────┴──────────────────────────────┴───────────────┘
```

预览模式下：

- 右侧属性面板隐藏或只显示只读状态。
- 图片列表仍可用。
- 导出 HTML 按钮可用。
- 回退按钮可用。

## 13. 异常状态

| 场景 | MVP 行为 |
| --- | --- |
| 当前文件不是支持图片 | 提示不支持该文件类型 |
| sidecar JSON 解析失败 | 显示配置文件格式错误，不覆盖原文件 |
| sidecar schemaVersion 不支持 | 拒绝加载并提示版本不兼容 |
| sidecar imagePath 与当前图片不一致 | 显示配置和图片不匹配 |
| 当前图片缺失 | 显示资源缺失错误 |
| 目标图片缺失 | 预览跳转失败并显示目标路径 |
| 图片宽高读取失败 | 显示图片加载失败 |
| 热点区域越界 | 保存提示或预览/导出校验失败 |
| dirty 状态下切换图片 | 提示先保存或放弃修改 |
| 导出过程中图片读取失败 | 终止导出并显示失败原因 |
| 导出循环引用 | 使用 visited 集合去重，不报错 |

## 14. 验收标准

MVP 完成后应满足：

1. 用户可以从 Obsidian 图片文件打开交互式 View。
2. 没有 sidecar 的图片可以正常打开为空热点状态。
3. 用户创建热点后点击保存，会生成同名 `.imghotpod.json`。
4. 重新打开图片时能恢复热点配置。
5. 用户可以为热点选择当前目录中的目标图片。
6. 预览模式下点击热点可以跳转到目标图片。
7. 目标图片没有 sidecar 时也能显示图片，只是没有热点。
8. 回退按钮可以返回上一张图片和上一视图。
9. dirty 状态下切换图片会提示用户处理未保存修改。
10. 目标图片缺失时，预览和导出能显示明确错误。
11. 导出 HTML 从当前图片开始收集可达图片，并能处理循环引用。
12. 导出的 HTML 不依赖 Obsidian 或 Vault，可以在浏览器中打开并完成图片跳转和回退。
