下面是一版 **Leaflet-only MVP 需求文档 + 技术文档 v0.1**。我把之前未确定的问题都收敛成了推荐方案：**先不做 GSAP，不做复杂叙事动画，不做后台 CMS，先把产品做成一个基于 Node.js + TypeScript 的独立 Web 应用；demo 阶段基于 `docs/img` 目录下的本地原始图片做可编辑交互地图，并在编辑器内完成只读预览、显式 JSON 保存、导入导出验证。后续可以演进出本地文件服务器，统一管理和提供图片资源。**

---

# 一、MVP 产品需求文档 PRD

## 1. 项目定位

项目名称暂定为：**Interactive Image Map MVP**

目标是做一个基于 Leaflet 的静态图片交互编辑器，并以 Node.js + TypeScript 独立 Web 应用的形式运行。demo 阶段让用户可以在 `docs/img` 目录下的本地原始图片上添加锚点、配置点击行为，并在编辑器中以只读预览验证展示效果。MVP 阶段以显式 `project.json` 配置和原始图片文件作为数据源，不把图片转成 data URL，也不把 localStorage 作为项目数据闭环。

图片资源访问需要保留抽象层：`project.json` 保存稳定的相对资源路径和图片元信息，前端渲染时通过 `assetResolver` 或 Node 本地文件服务转换成浏览器可访问 URL。这样 demo 阶段可以继续使用 `docs/img`，后续切换到统一本地文件服务器时，不需要重写 Scene、Anchor、Action 或 Leaflet 渲染层。

Leaflet 官方本身支持“非地理地图”场景，例如大扫描图、游戏地图等，并推荐使用 `L.CRS.Simple` 建立简单平面坐标系，再用 `L.ImageOverlay` 把图片放入指定 bounds 中；这正好匹配我们要做的“静态图片地图化”需求。([Leaflet][1])

---

## 2. MVP 核心目标

### 必须实现

1. 支持创建一个项目。
2. 项目内使用 `docs/img` 目录下当前全部 **8 张图片**，每张图片作为一个独立 Scene。
3. 应用作为独立 Web 应用运行，基础技术栈为 Node.js + TypeScript + React + Vite。
4. 图片资源通过统一的资源解析层访问；demo 阶段来源为 `docs/img`，后续可替换为本地文件服务器。
5. 每张图片可以：

   * 缩放
   * 拖拽
   * 通过框选添加热点区域
   * 拖动锚点 / 热点中心点
   * 删除锚点
   * 编辑锚点标题、描述、区域、样式、可见 zoom 和图片跳转目标
6. 支持锚点点击后：

   * 跳转到另一张图片 Scene
   * 可选聚焦目标 Scene 内的某个锚点
7. 支持导出：

   * `project.json`
8. 支持导入已有 `project.json` 继续编辑。
9. 支持预览展示效果。
10. 支持保存当前项目为显式 `project.json` 配置。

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

原因是：当前最重要的是验证 **图片坐标系统、编辑器、锚点配置、多图切换、显式 JSON 保存、预览、导入导出** 这条主链路。

---

## 4. 用户角色

| 角色  | 说明                          |
| --- | --------------------------- |
| 编辑者 | 使用 `docs/img` 本地原始图片、添加锚点、配置跳转、保存和导出项目 |
| 观看者 | 在编辑器内置预览中浏览图片并点击锚点         |
| 开发者 | 接入项目数据、扩展 action 类型、维护 Node 本地文件服务、后续接 CMS |

---

## 5. 核心使用流程

### 编辑流程

1. 用户进入编辑器。
2. 创建新项目。
3. 使用 `docs/img` 目录下的全部本地原始图片。
4. 选择某张图片进入编辑。
5. 切换到“锚点/热点”工具，在图片上左键拖拽框选热点区域。
6. 拖动锚点调整位置。
7. 在右侧面板编辑锚点信息。
8. 配置锚点点击行为。
9. 点击预览。
10. 保存 `project.json` 配置或导出项目。

### 展示流程

1. 用户进入编辑器内置只读预览。
2. 默认进入第一张图片。
3. 用户拖拽 / 缩放图片。
4. 用户点击锚点。
5. 系统根据 `scene` action 切换到目标图片，或在配置了目标锚点时聚焦到该锚点。

### 流程验证 MVP 用户历程补充

这一版只验证“创建 - 编辑 - 预览 - 导出 - 导入恢复 - 只读展示”主链路，不解决正式 CMS、云端资产管理、权限、多人协作和生产级发布问题。因此所有补充都以**让流程可完成、可回退、可发现错误**为准。

```text
新建项目
  ↓
基于 docs/img 当前全部图片生成 Scene
  ↓
使用原始图片文件路径
  ↓
编辑锚点与 action
  ↓
保存 project.json 配置
  ↓
预览前校验
  ↓
只读预览
  ↓
导出 project.json
  ↓
导入 project.json
  ↓
恢复编辑状态并再次预览
```

#### 1. 新建项目与首次进入

流程验证 MVP 中，用户点击“创建新项目”后，系统应直接生成一个可操作的项目骨架：

* 默认项目名为“未命名交互地图”。
* 默认为 `docs/img` 目录下当前全部 8 张图片创建 Scene。
* Scene 图片以 `docs/img` 目录下的原始图片文件为准，不进入无图状态。
* 默认 `startSceneId` 指向 `docs/img` 排序后的第一张图片 Scene。
* 默认选中第一个 Scene，并自动 `fitBounds` 显示完整图片。

这样用户不需要先理解数据结构，就能直接开始验证锚点、跳转和预览链路。

#### 2. 本地图片与原始资产

流程验证 MVP 先跑通 `docs/img` 下的本地图片，不处理云端图片托管：

* 项目图片资产以 `docs/img` 目录下的原始图片文件为准。
* P0 使用当前 `docs/img` 目录下全部 8 张图片作为 Scene；如果目录内图片数量变化，以实际目录为准重新生成 Scene。
* 当前 `docs/img` 目录下的图片尺寸一致，为 `1672 x 941`，可以作为 P0 坐标和 bounds 验证基准。
* 不再要求每个 Scene 至少配置 5 个锚点；锚点和热点区域数量以流程验证需要为准。
* 图片加载后自动读取 `width / height`，写入 Scene 的 image 元信息。
* 图片替换后保留原锚点，但对越界锚点给出校验错误。
* 图片加载失败时，Scene 保留在列表中，并在画布区域显示错误状态。
* `SceneImage.url` 保存图片相对路径，例如 `docs/img/example.png`，不保存 data URL 或图片二进制。
* `project.json` 只保存配置数据；图片恢复依赖原始图片文件仍在对应路径下。

流程验证阶段不要求图片压缩、断点上传、云端托管、图片内嵌和独立静态资产目录。

#### 3. Scene 管理

为了让 `docs/img` 全量图片切换闭环可验证，Scene 管理至少需要：

* 支持在 Scene 列表中切换当前编辑 Scene。
* 支持收起和展开左侧 Scene 列表；收起后主画布需要自动扩展，避免列表占用主要图片查看空间。
* 当前 MVP 不提供 Scene 重命名、设置起始 Scene、删除 Scene 或拖拽排序；Scene 切换顺序按创建顺序展示。

如果后续必须支持删除，应先处理被 `scene action` 引用的目标 Scene，否则会产生断链。

#### 4. 锚点编辑交互

锚点编辑需要补齐选择、取消和误操作边界：

* 默认工具为 `select`，点击空白区域不新增锚点。
* `select` 模式下需要支持类似 Sketch 的图片平移：鼠标左键拖拽可平移图片，按住空格键进入抓手状态，Mac 触控板双指滚动可平移图片，按住 Option/Alt、Command/Meta 或 Ctrl 滚动时缩放图片。
* 用户切换到 `anchor` 工具后，单击图片空白区域也不能新增点锚点。
* 用户必须通过左键拖拽框选矩形热点区域来创建热点；热点区域保存 `region.x / region.y / region.width / region.height`，并以区域中心点作为 `x / y`。
* 点击锚点后选中该锚点，并在右侧面板显示属性。
* 点击画布空白区域取消选中。
* 拖动锚点结束后立即更新 `x / y`，并标记项目为 dirty。
* 删除锚点需要二次确认或提供明确的撤销入口；流程验证 MVP 可以先用确认弹窗。
* 新增热点区域默认 action 为 `scene`，用户可以在右侧面板通过现有图片选择目标 Scene。
* 预览模式中点击热点跳转前，需要记录当前 Scene、视图中心和缩放；点击回退按钮时恢复跳转前的位置。

锚点点击事件不应穿透触发地图点击新增锚点，否则会出现“点击已有锚点又新增一个锚点”的误操作。

#### 5. Action 配置

当前流程验证 MVP 只需要图片之间跳转，因此 UI 只暴露 `scene` action：

| action 类型 | 配置要求 | 预览行为 |
| --- | --- | --- |
| `scene` | 选择目标 Scene，可选目标锚点 | 切换 Scene，并在有目标锚点时聚焦 |

`panel` 和 `url` 可以作为历史数据结构兼容保留，但不作为当前产品路径。

当 action 配置不完整时，允许保存草稿，但不允许通过“预览前校验”和“导出前校验”。

#### 6. 保存与恢复

保存功能用于把当前编辑状态写成显式 JSON 配置，不依赖 localStorage 作为数据源：

* 用户可以点击“保存”生成或更新当前项目的 `project.json` 配置。
* 纯浏览器 MVP 中，保存可以先表现为下载固定文件名的 JSON；如果运行环境支持 File System Access API，可以保存回用户选择的文件。
* 保存成功后更新 `dirty` 状态，并显示最近保存时间。
* 保存允许保留未完成配置，不强制通过完整校验。
* 页面刷新后，用户通过重新导入显式 `project.json` 恢复项目。
* 导入 `project.json` 后，用户再次点击“保存”才会生成新的配置文件。
* 预览和导出必须通过完整校验；保存不强制通过完整校验。

#### 7. 预览与返回编辑

预览不是单独项目，而是当前编辑项目的一次只读运行：

* 点击“预览”前先执行校验。
* 校验失败时停留在编辑器，并在右侧校验结果中定位问题。
* 校验通过后进入只读预览。
* 预览中展示当前项目的 Scene 图片选择入口，用户可以直接选择任一图片开始查看，不必只能从第一张图的热点链路进入。
* 预览中不允许新增、拖动、删除和编辑锚点。
* 预览中点击锚点 / 热点必须真实执行 `scene` 图片跳转。
* 预览中通过图片列表手动切换 Scene 时，也需要记录切换前的 Scene、视图中心和缩放，回退按钮可返回切换前位置。
* 从预览返回编辑器时，恢复进入预览前的 Scene 和选中锚点。

这样可以验证观看者视角，同时不打断编辑者的工作上下文。

#### 8. 导出、导入与恢复

流程验证 MVP 的导出目标是验证数据结构稳定，而不是发布完整线上作品：

* 导出前必须执行同一套校验规则。
* 导出文件只要求包含 `project.json`。
* `project.json` 必须包含项目、Scene、图片路径和元信息、锚点、action 和 schemaVersion。
* 导入 `project.json` 后，默认进入编辑器并选中 `startSceneId`。
* 导入后应立即运行一次校验，并把错误展示在校验结果区域。
* 导入后再次点击预览，展示效果应与导出前一致。

图片不写入 `project.json`。导入恢复时，系统按 `SceneImage.url` 加载 `docs/img` 下的原始图片；如果图片文件缺失或路径不可访问，显示校验错误。

#### 9. 异常和空状态

为了让流程不会卡死，MVP 至少需要这些状态：

| 场景 | MVP 行为 |
| --- | --- |
| Scene 未覆盖 `docs/img` 当前全部图片 | 显示校验错误，不允许预览和导出 |
| 导入的 Scene 缺少 image | 显示校验错误，不允许预览和导出 |
| 图片加载失败 | 显示失败状态和图片路径，不移除已有锚点 |
| 图片路径不在 `docs/img` | 显示校验错误，不允许预览和导出 |
| action 目标 Scene 不存在 | 显示校验错误，不允许预览和导出 |
| `focusAnchorId` 不存在 | 显示校验错误或忽略聚焦；推荐校验报错 |
| 导入的历史 `url` action 为空 | 显示校验错误，不允许预览和导出 |
| JSON 解析失败 | 停留当前项目，提示文件格式错误 |
| 导入 schemaVersion 不支持 | 拒绝导入并提示版本不兼容 |

这些状态不追求复杂体验，但必须保证用户知道为什么不能继续下一步。

---

## 6. 页面结构

### 编辑器页面

建议布局：

```text
┌──────────────────────────────────────────────┐
│ 顶部工具栏：项目名 / 导入 / 导出 / 预览 / 模式切换 │
├──────────────┬───────────────────┬───────────┤
│ Scene 列表    │ Leaflet 图片画布     │ 属性面板   │
│ - docs/img 01 │                   │ 锚点配置   │
│ - docs/img 02 │                   │ 跳转配置   │
│ - ...        │                   │ 校验结果   │
│ - docs/img 08 │                   │           │
└──────────────┴───────────────────┴───────────┘
```

### 内置只读预览页面

建议布局：

```text
┌──────────────────────────────────────────────┐
│ 顶部：项目标题 / 返回编辑 / 回退                │
├──────────────┬───────────────────────────────┤
│ Scene 图片列表 │ Leaflet 只读预览画布             │
│ 可收起         │ 锚点 / 图片 / 缩放 / 拖拽          │
└──────────────────────────────┴───────────────┘
```

---

## 7. 功能需求

## FR-001 项目管理

编辑器需要支持：

* 创建项目
* 保存当前项目为 `project.json`
* 导入 `project.json`
* 导出 `project.json`
* 进入预览模式

推荐方案：**MVP 不接后端，全部在浏览器内完成。**

本地编辑数据存在前端状态中，用户点击“保存”时生成显式 `project.json` 配置；图片数据始终来自 `docs/img` 原始文件路径。

---

## FR-002 Scene 管理

每张图片是一个 Scene。

每个项目包含 `docs/img` 目录下全部图片对应的 Scene。当前目录下有 8 张图片，因此 P0 项目应创建 8 个 Scene。

Scene 字段包括：

* Scene ID
* Scene 标题
* 图片地址
* 图片原始宽度
* 图片原始高度
* 默认视角
* 锚点列表

推荐方案：**Scene 是一级数据结构，不要把多张图片做成多个完全独立项目。**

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

预览端和编辑端都需要支持：

* 鼠标拖拽
* 触控拖拽
* 滚轮缩放
* 双击缩放
* 适配容器大小

编辑器 `select` 模式下需要补充更接近 Sketch 的操作：

* 鼠标左键拖拽平移图片。
* 按住空格键进入抓手平移状态。
* Mac 触控板双指滚动平移图片。
* 按住 Option/Alt、Command/Meta 或 Ctrl 后滚动缩放图片。
* 上述平移不能创建热点，也不能误触发框选。

推荐方案：

* `minZoom` 根据图片尺寸自动计算
* 当前实现固定 `minZoom = -4`、`maxZoom = 4`
* 打开 Scene 时自动 `fitBounds`
* 编辑器中创建、选中或修改热点时不得改变当前缩放和平移状态。
* Leaflet 图片和交互 layer 必须被限制在中间画布区域，不能覆盖右侧属性面板。

Leaflet 的 `fitBounds` 可用于显示完整范围，`flyTo` 可用于平滑移动到指定中心和缩放等级。([Leaflet][1]) ([Leaflet][2])

---

## FR-005 锚点新增

编辑模式下，用户不能通过单击图片空白区域新增点锚点；必须通过左键拖拽框选矩形热点区域来创建热点。

新增热点默认字段：

```json
{
  "title": "新热点",
  "description": "",
  "x": 220,
  "y": 200,
  "region": {
    "x": 100,
    "y": 120,
    "width": 240,
    "height": 160
  },
  "action": {
    "type": "scene",
    "targetSceneId": "scene-02"
  }
}
```

推荐方案：**热点中心点和矩形区域都统一保存为图片像素坐标。**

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
| description    | 否     | 编辑说明，保存在 JSON 中          |
| x              | 是     | 图片像素坐标 x                |
| y              | 是     | 图片像素坐标 y                |
| zoom           | 否     | 点击后聚焦缩放等级；新热点有默认值       |
| visibleMinZoom | 否     | 低于该 zoom 不显示            |
| visibleMaxZoom | 否     | 高于该 zoom 不显示            |
| region         | 热点必填 | 热点矩形区域 x/y/width/height |
| style          | 是     | 颜色和大小                   |
| action.type    | 是     | 当前 UI 固定为 `scene`        |
| action payload | 是     | 目标 Scene ID，可选目标锚点 ID   |

---

## FR-008 锚点点击行为

当前流程验证 MVP 的产品路径只暴露 `scene` action，用于图片之间跳转。

点击后切换到另一张图片。

```json
{
  "type": "scene",
  "targetSceneId": "scene_detail_a",
  "focusAnchorId": "anchor_003"
}
```

`panel` 和 `url` 类型仍保留在 JSON 数据模型和校验层中，用于兼容历史数据或后续扩展；当前右侧属性面板不提供 `panel/url` 配置入口，预览点击也只执行 `scene` 跳转。

推荐方案：**MVP 不做 panel、url、videoTime、step、route、modal-image 等复杂点击行为。**

---

## FR-009 内置只读预览

编辑器中点击“预览”，进入只读模式。

只读模式下：

* 不允许新增锚点
* 不允许拖动锚点
* 不显示编辑面板
* 点击锚点 / 热点仅执行 `scene` 图片跳转
* 左侧 Scene 图片列表可直接选择任一图片进行只读预览
* 支持回退到上一次热点跳转或手动选择图片前的位置
* 支持返回编辑器

---

## FR-010 导出

MVP 阶段只要求导出 `project.json`，用于验证数据结构、导入恢复和内置只读预览。

### 当前阶段必须支持

```text
project.json
```

这个文件包含：

* 项目信息
* Scene 列表
* 图片元信息
* 锚点信息
* action 配置

### 后续阶段建议支持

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

## FR-011 保存

MVP 需要提供显式保存功能。

保存行为：

* 点击“保存”后，将当前完整项目配置保存为 `project.json`。
* 保存成功后将 `dirty` 置为 `false`。
* 保存成功后记录 `lastSavedAt`，用于在界面显示最近保存时间。
* 保存不强制通过完整校验，允许保存未完成草稿配置。
* 页面刷新后，用户通过重新导入保存过的 `project.json` 恢复项目。
* 如果用户导入新的 `project.json`，导入后的项目先进入未保存状态，只有点击“保存”才生成新的配置文件。

保存与导出的区别：

| 能力 | 用途 | 结果 |
| --- | --- | --- |
| 保存 | 持久化当前编辑配置，允许未完成草稿 | 生成 / 更新 `project.json` |
| 导出 | 生成通过校验、可转移、可再次导入的项目文件 | 下载通过校验的 `project.json` |

---

## 8. 验收标准

MVP 完成的最低验收标准：

1. 可以基于 `docs/img` 当前全部 8 张图片创建项目，并为每张图片生成一个 Scene。
2. 每张图片都能正常显示、拖拽、缩放。
3. 每张图片可以通过左键框选创建热点区域。
4. 热点区域保存矩形范围并可点击。
5. 热点可以配置 `scene` 行为，用于图片之间跳转。
6. 可以通过 `scene` action 从 Scene 01 串联跳转到 Scene 08。
7. 最后一张图片可以通过锚点返回第一张图片或总览 Scene。
8. 展示模式下不能编辑锚点。
9. 导出的 `project.json` 再次导入后，数据不丢失。
10. 内置只读预览可以根据导入的 JSON 正确渲染。
11. 保存后的 `project.json` 可以重新导入并恢复项目。

---

# 二、技术文档 TDD

## 1. 技术选型

推荐技术栈：

| 模块   | 推荐方案                      | 原因                            |
| ---- | ------------------------- | ----------------------------- |
| 前端框架 | React + TypeScript        | 方便做编辑器状态和属性面板                 |
| 构建工具 | Vite                      | 轻量，适合 MVP                     |
| 运行环境 | Node.js + TypeScript      | 输出独立 Web 应用，并为后续本地文件服务器预留空间 |
| 地图引擎 | Leaflet                   | 已支持图片、Marker、拖拽、缩放            |
| 动画   | 暂不引入 GSAP                 | MVP 阶段用 Leaflet 原生能力          |
| 数据格式 | 自定义 JSON Schema           | 比 GeoJSON 更适合存 action/content |
| 样式   | CSS Modules / Tailwind 均可 | 不影响核心                         |
| 图片资源 | demo 阶段使用 `docs/img`，后续通过 Node 本地文件服务器统一提供 | 保持资源来源可替换，避免 Leaflet 层绑定文件路径 |
| 存储   | 显式 `project.json` + 图片相对路径和元信息 | MVP 不接数据库，不把图片写入浏览器存储 |

建议在 React 项目里**直接封装原生 Leaflet 实例**，不强依赖 React-Leaflet。原因是编辑器里会频繁改变 map、marker、image overlay 等实例状态，而 React-Leaflet 的 `MapContainer` props 除了 children 之外在创建后是不可变的，后续变化不会自动影响已创建的 Leaflet Map 实例。([react-leaflet.js.org][3])

---

## 2. 总体架构

```text
src/
├── components/
│   ├── InspectorPanel.tsx
│   ├── LeafletCanvas.tsx
│   └── SceneRail.tsx
├── lib/
│   ├── actionRunner.ts
│   ├── assetResolver.ts
│   ├── assets.ts
│   ├── coordinates.ts
│   ├── imageManifest.ts
│   ├── project.ts
│   ├── types.ts
│   └── validation.ts
├── App.tsx
├── main.tsx
└── styles.css

server/
└── index.ts
```

`assets` 层负责把 `project.json` 中稳定保存的相对资源路径解析为浏览器可访问 URL。demo 阶段可以直接把 `docs/img` 暴露成静态资源；后续如果引入本地文件服务器，前端仍只依赖 `assetResolver`，不直接依赖具体文件系统路径。

Node TypeScript server 的 P0 职责应保持克制：

```text
Node TypeScript server
├── serve built web app
├── serve docs/img as static assets
├── list images with metadata
└── reserve extension point for configurable local image directories
```

推荐预留一个稳定接口：

```text
GET /api/images
```

返回 `docs/img` 当前可用图片的路径、浏览器访问 URL、宽高和基础元信息。P0 可以先用静态清单或简单文件扫描实现，后续再扩展成可配置本地目录服务。

---

## 3. 核心数据模型

### Project

```ts
export interface InteractiveMapProject {
  schemaVersion: "leaflet-image-canvas/v1";
  id: string;
  title: string;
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
  name: string;
  order: number;
  image: SceneImage;
  initialView?: ViewState;
  anchors: Anchor[];
}
```

### SceneImage

```ts
export interface SceneImage {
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
  title: string;
  description: string;

  x: number;
  y: number;
  zoom?: number;

  visibleMinZoom?: number;
  visibleMaxZoom?: number;

  region?: HotspotRegion;
  style: AnchorStyle;
  action: AnchorAction;
}
```

### AnchorStyle

```ts
export interface AnchorStyle {
  color: string;
  size: number;
}

export interface HotspotRegion {
  x: number;
  y: number;
  width: number;
  height: number;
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
  openInNewTab: boolean;
}
```

---

## 4. 示例项目 JSON

下面只展示核心结构和前 3 个 Scene 的节选。实际 demo 必须包含 `docs/img` 目录下当前全部 8 张图片对应的 8 个 Scene；锚点和热点区域数量不设置强制下限。

```json
{
  "schemaVersion": "leaflet-image-canvas/v1",
  "id": "project-leaflet-image-canvas",
  "title": "docs/img 全量交互地图 MVP",
  "createdAt": "2026-05-08T00:00:00.000Z",
  "updatedAt": "2026-05-08T00:00:00.000Z",
  "startSceneId": "scene-01",
  "scenes": [
    {
      "id": "scene-01",
      "name": "图片 01",
      "order": 1,
      "image": {
        "url": "docs/img/ChatGPT Image 2026年4月28日 14_04_18 (1).png",
        "width": 1672,
        "height": 941,
        "alt": "图片 01"
      },
      "initialView": {
        "x": 836,
        "y": 470,
        "zoom": -1
      },
      "anchors": [
        {
          "id": "scene-01-hotspot-01",
          "title": "进入图片 02",
          "description": "点击进入 docs/img 第 2 张图片",
          "x": 760,
          "y": 540,
          "zoom": 1,
          "visibleMinZoom": -4,
          "visibleMaxZoom": 4,
          "region": {
            "x": 640,
            "y": 460,
            "width": 240,
            "height": 160
          },
          "style": {
            "color": "#2d5f9a",
            "size": 16
          },
          "action": {
            "type": "scene",
            "targetSceneId": "scene-02"
          }
        }
      ]
    },
    {
      "id": "scene-02",
      "name": "图片 02",
      "order": 2,
      "image": {
        "url": "docs/img/ChatGPT Image 2026年4月28日 14_04_18 (2).png",
        "width": 1672,
        "height": 941
      },
      "anchors": [
        {
          "id": "scene-02-hotspot-01",
          "title": "返回图片 01",
          "description": "",
          "x": 920,
          "y": 430,
          "zoom": 1,
          "visibleMinZoom": -4,
          "visibleMaxZoom": 4,
          "region": {
            "x": 820,
            "y": 360,
            "width": 200,
            "height": 140
          },
          "style": {
            "color": "#2d5f9a",
            "size": 16
          },
          "action": {
            "type": "scene",
            "targetSceneId": "scene-01"
          }
        }
      ]
    },
    {
      "id": "scene-03",
      "name": "图片 03",
      "order": 3,
      "image": {
        "url": "docs/img/ChatGPT Image 2026年4月28日 14_04_19 (3).png",
        "width": 1672,
        "height": 941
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
5. 对当前中间画布执行 `invalidateSize`。
6. 默认执行 `fitBounds` 显示整张图片。
7. 仅在用户显式请求恢复视图或聚焦锚点时执行 `setView` / `flyTo`。

注意：MVP 编辑器不应在每次 Scene 数据更新后优先套用 `initialView.zoom`。新增或选中热点会更新 Scene 数据，如果此时用固定 `initialView.zoom = 0` 重设视图，会造成图片看起来在框选后自动放大。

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

## 9. 新增热点方案

```ts
map.on("mousedown", startEvent => {
  if (!editorState.isEditMode) return;
  if (editorState.selectedTool !== "anchor") return;

  const start = latLngToImagePoint(startEvent.latlng);

  map.once("mouseup", endEvent => {
    const end = latLngToImagePoint(endEvent.latlng);
    const region = normalizeRegion(start, end);

    if (region.width < 8 || region.height < 8) return;

    const anchor = createHotspotAnchor(
      currentScene,
      region,
      getNextSceneId(project, currentScene.id)
    );

    addAnchorToCurrentScene(anchor);
  });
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
export function resolveActionEffect(
  action: AnchorAction,
  anchor: Anchor,
  project: InteractiveMapProject
): ActionEffect | undefined {
  if (action.type === "scene") {
    return resolveSceneEffect(action, project);
  }

  // panel/url 保留为数据兼容能力；当前预览 UI 不执行这两类效果。
  return action.type === "panel"
    ? { type: "panel", anchor, content: action.content }
    : { type: "url", url: action.url, target: getUrlOpenTarget(action) };
}
```

推荐方案：**所有点击行为先解析成 ActionEffect；当前 App 只消费 `scene` effect。**

这样后续增加 `videoTime`、`step`、`modalImage`、`route` 时不会污染 Leaflet 层。

---

## 12. 编辑器状态设计

编辑器至少需要这些状态：

```ts
interface EditorState {
  mode: "edit" | "preview";
  selectedSceneId: string;
  selectedAnchorId?: string;
  selectedTool: "select" | "anchor";
  project: InteractiveMapProject;
  dirty: boolean;
  lastSavedAt?: string;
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

预览和导出前必须校验；保存 `project.json` 草稿不强制通过完整校验：

| 校验项                        | 规则                        |
| -------------------------- | ------------------------- |
| schemaVersion              | 必须存在                      |
| id                         | 必须存在                      |
| startSceneId               | 必须指向真实 Scene              |
| scenes                     | 必须覆盖 `docs/img` 当前全部图片；当前为 8 个 Scene |
| scene.id                   | 全项目唯一                     |
| image.width / image.height | 必须大于 0                    |
| initialView.x / y          | 如果存在，必须在图片范围内             |
| initialView.zoom           | 如果存在，必须在地图允许的 zoom 范围内   |
| anchor.id                  | 全项目唯一                     |
| anchor.x / y               | 必须在图片范围内                  |
| anchor.zoom                | 必须在地图允许的 zoom 范围内         |
| visibleMinZoom / MaxZoom   | 如果同时存在，Min 必须小于等于 Max    |
| action.type                | 必须是 `panel / scene / url` |
| panel action               | `content.title` 必须存在，`content.body` 可为空 |
| scene action               | `targetSceneId` 必须存在      |
| scene action focus         | `focusAnchorId` 如存在，必须属于目标 Scene |
| url action                 | URL 不能为空                  |
| image.url                  | 必须存在，必须指向 `docs/img` 下可加载的原始图片 |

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
  a.download = "project.json";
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

## 15. 预览端设计

MVP 阶段的预览端是编辑器内置只读预览，不单独发布静态页面。预览可以直接接收当前编辑项目；导入验证时，也可以根据 `project.json` 渲染同一套只读 Viewer。

预览端职责：

* 加载当前项目或导入后的 `project.json`
* 渲染起始 Scene
* 渲染锚点
* 响应 action
* 通过左侧 Scene 图片列表直接选择预览图片
* 点击 `scene` action 热点切换 Scene
* 支持预览回退
* 不提供任何编辑功能

后续独立展示页面可以使用类似 URL：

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

## 16. docs/img 全量图片的推荐组织方式

推荐以 `docs/img` 目录下的全部原始图片为 Scene 来源。当前目录下有 8 张图片，因此 P0 创建 8 个 Scene；锚点和热点区域数量按流程验证需要配置，不设置每个 Scene 的强制数量下限。若后续目录图片数量变化，以实际目录重新生成 Scene。

demo 阶段允许图片继续放在 `docs/img`。但实现时不应让 Leaflet 渲染层直接绑定文件系统路径，而应把图片资源抽象成稳定的 `SceneImage.url` 和运行时可访问 URL：

```text
project.json 中保存：docs/img/example.png
        ↓
assetResolver.resolve(...)
        ↓
浏览器访问 URL：/assets/docs-img/example.png
        ↓
后续可替换为：http://localhost:<port>/assets/example.png
```

这样后续实现本地文件服务器时，只需要替换资源解析和图片列表服务，不需要重写项目数据结构、Scene 切换、锚点编辑或 action runner。

```text
Scene 01：docs/img 第 1 张
  - 热点 01-A：跳转到 Scene 02
  - 热点 01-B：跳转到 Scene 03
  - 热点 01-C：跳转到 Scene 04

Scene 02 ~ Scene 07：docs/img 中间图片
  - 热点 N-A：跳转到下一张 Scene
  - 热点 N-B：返回上一张 Scene
  - 热点 N-C：可选聚焦目标 Scene 内某个锚点

Scene 08：docs/img 第 8 张
  - 热点 08-A：返回 Scene 01
  - 热点 08-B：返回 Scene 07
```

这样可以完整验证：

* 多图切换
* 8 张图片串联跳转
* 锚点编辑
* 回到第一张图片
* 内置预览
* 保存与导入导出恢复

---

# 三、之前未确定问题的建议方案

| 未确定问题             | 建议方案                     | 原因                               |
| ----------------- | ------------------------ | -------------------------------- |
| 是否使用 GSAP         | MVP 不使用                  | Leaflet 原生 `flyTo` 已够用           |
| 单图还是瓦片            | MVP 用 `ImageOverlay`     | 简单、开发快、适合 `docs/img` 全量图片验证      |
| 坐标存像素还是百分比        | 存图片像素 x/y                | 精准、易调试、符合编辑器需求                   |
| Leaflet 坐标混乱怎么办   | 统一封装转换函数                 | 避免 `[y,x]` 和 `[x,y]` 写反          |
| 多张图怎么组织           | 用 Scene 模型，覆盖 `docs/img` 全量图片 | 方便图间跳转与全量验证                    |
| 锚点 action 做多少种    | 当前 UI 只做 `scene`；数据层兼容 `panel / url` | 先验证图片间跳转闭环，减少交互分支 |
| 是否做 CMS           | 不做                       | 先验证本地编辑与导出                       |
| 是否做登录权限           | 不做                       | MVP 没必要                          |
| 是否做保存               | P0 做显式 `project.json` 保存 | 用明确配置文件作为数据源，不依赖浏览器存储       |
| 是否做自动保存             | P1 再做                     | P0 先用手动保存降低状态复杂度               |
| 是否导出完整网页            | 第二阶段做 zip                | 第一阶段先保证 JSON 稳定和内置预览           |
| 是否用 GeoJSON       | 不作为主格式                   | 我们需要 action/content，GeoJSON 不够贴合 |
| 是否支持锚点层级          | 数据预留字段，MVP 不做 UI         | 避免过早复杂化                          |
| 是否支持锚点聚合          | MVP 不做                   | 全量图片验证阶段锚点数量仍可控                 |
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
* `docs/img` 全量图片 Scene
* Scene 列表
* Scene 切换
* 每张图独立 bounds

验收：

* 可以在 `docs/img` 当前全部 8 张图片之间切换
* 每张图片保持自己的锚点数据

---

## Milestone 3：锚点编辑器

交付内容：

* 左键框选新增热点区域
* 拖动锚点
* 删除锚点
* 右侧属性面板
* 更新标题、描述、区域、样式和图片跳转目标

验收：

* 锚点位置和配置可以被修改
* 坐标保存正确
* 切换 Scene 后锚点不丢失

---

## Milestone 4：内置只读预览

交付内容：

* 只读 Viewer
* 左侧 Scene 图片选择
* 点击热点执行 Scene 跳转
* 回退到跳转或手动选图前的位置

验收：

* 预览端不允许编辑
* `scene` action 正常执行
* 预览可直接选择任一图片

---

## Milestone 5：保存与导入导出

交付内容：

* 保存为 `project.json`
* 重新导入保存后的配置
* 导出 `project.json`
* 导入 `project.json`
* 数据校验
* 错误提示

验收：

* 保存后的 `project.json` 可以重新导入，图片路径和锚点可以恢复
* 导出后重新导入，`docs/img` 全量图片路径和锚点完全恢复
* 无效 action 会提示错误

---

# 五、建议的第一版开发优先级

## P0 必做

1. Leaflet 静态图片加载
2. `docs/img` 全量 Scene 数据结构
3. 图片坐标转换
4. 框选新增热点区域
5. 拖动锚点
6. 属性编辑
7. `scene` action
8. 预览图片选择和回退
9. 保存为 `project.json`
10. JSON 导入导出
11. 只读预览

## P1 再做

1. `panel` action
2. `url` action
3. 自动保存 JSON 草稿
4. 静态 zip 导出

## P2 后续做

1. 图片瓦片化
2. 锚点聚合
3. 多步骤讲解
4. GSAP 动画增强
5. CMS 后台
6. AI 自动生成锚点

---

# 六、最终推荐结论

这个 MVP 的核心不是“做一个炫酷动画”，而是先把 **docs/img 原始图片、锚点编辑、动作配置、显式 JSON 保存、JSON 导入导出、内置只读预览** 这条链路跑通。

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
显式 project.json 保存
        ↓
project.json 导入导出
        ↓
内置只读预览
```

这版完成后，项目就从“效果讨论”进入“可配置交互地图引擎”的雏形阶段。后面无论加 GSAP、AI 锚点、CMS，还是教育知识图谱，都可以建立在这个 MVP 之上。

[1]: https://leafletjs.com/examples/crs-simple/crs-simple.html "Non-geographical maps - Leaflet - a JavaScript library for interactive maps"
[2]: https://leafletjs.com/reference.html "Documentation - Leaflet - a JavaScript library for interactive maps"
[3]: https://react-leaflet.js.org/docs/api-map/ "Map creation and interactions | React Leaflet"
[4]: https://leafletjs.com/examples/layers-control/ "Layer Groups and Layers Control - Leaflet - a JavaScript library for interactive maps"
