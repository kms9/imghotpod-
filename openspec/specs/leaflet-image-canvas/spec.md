## Purpose

定义 Leaflet 图片画布 MVP 的正式能力边界：基于 `docs/img` 原始图片生成 Scene，支持框选热点、图片间跳转、内置只读预览、显式 `project.json` 保存/导入/导出，以及对应的数据校验和资源解析规则。

## Requirements

### Requirement: 基于 docs/img 全量生成 Scene

系统 SHALL 使用 `docs/img` 目录下当前全部原始图片生成项目 Scene，每张图片对应一个独立 Scene。

#### Scenario: 创建项目生成全部 Scene
- **WHEN** 用户创建新项目
- **THEN** 系统 SHALL 按 `docs/img` 目录排序读取当前全部图片并创建对应数量的 Scene
- **AND** 当前目录包含 8 张图片时系统 SHALL 创建 8 个 Scene

#### Scenario: 默认起始 Scene
- **WHEN** 系统完成新项目初始化
- **THEN** `startSceneId` SHALL 指向排序后的第一张图片对应的 Scene
- **AND** 编辑器 SHALL 默认选中该 Scene

#### Scenario: 图片路径来源
- **WHEN** 系统生成 SceneImage
- **THEN** `SceneImage.url` SHALL 保存指向 `docs/img` 原始图片的相对路径
- **AND** 系统 MUST NOT 将图片二进制或 data URL 写入 `project.json`

### Requirement: 通过资源解析层访问图片

系统 SHALL 将项目数据中的图片相对路径解析为浏览器可访问 URL，并为后续 Node 本地文件服务器保留扩展点。

#### Scenario: 解析 demo 图片路径
- **WHEN** Scene 使用 `docs/img/example.png` 作为 `SceneImage.url`
- **THEN** 系统 SHALL 通过 `assetResolver` 将其解析为运行时可访问 URL
- **AND** Leaflet 渲染层 SHALL 使用解析后的 URL 加载图片

#### Scenario: 项目数据不保存运行时 URL
- **WHEN** 系统保存或导出 `project.json`
- **THEN** `SceneImage.url` SHALL 保留稳定相对路径
- **AND** 文件 MUST NOT 保存带端口、host 或临时 object URL 的运行时地址

#### Scenario: 图片列表服务
- **WHEN** Node TypeScript 本地服务可用
- **THEN** 系统 SHOULD 提供图片列表接口或等价服务边界
- **AND** 图片列表 SHALL 包含相对路径、运行时 URL、宽度、高度和可选 alt 信息

### Requirement: 使用 Leaflet 渲染图片画布

系统 SHALL 使用 Leaflet 的 `L.CRS.Simple` 和 `L.ImageOverlay` 将每个 Scene 图片渲染为可拖拽、可缩放的图片画布。

#### Scenario: 渲染 Scene 图片
- **WHEN** 用户打开或切换到任一 Scene
- **THEN** 系统 SHALL 使用该 Scene 的图片路径和 bounds 渲染图片 overlay
- **AND** bounds SHALL 使用 `[[0, 0], [image.height, image.width]]`

#### Scenario: 拖拽和缩放图片
- **WHEN** 用户在编辑模式或预览模式拖拽、滚轮缩放、双击缩放图片
- **THEN** 系统 SHALL 更新 Leaflet 视图
- **AND** 图片 SHALL 保持在配置的 bounds 约束内

#### Scenario: select 模式下以 Sketch 风格平移图片
- **WHEN** 编辑器处于编辑模式且 `selectedTool` 为 `select`
- **THEN** 用户 SHALL 能通过鼠标左键拖拽平移图片
- **AND** 用户 SHALL 能按住空格键进入抓手平移状态
- **AND** 用户 SHALL 能使用 Mac 触控板双指滚动平移图片
- **AND** 用户 SHALL 能按住 Option/Alt、Command/Meta 或 Ctrl 后滚动进行缩放

#### Scenario: 适配容器
- **WHEN** 用户打开或切换 Scene
- **THEN** 系统 SHALL 对图片 bounds 执行 `fitBounds`
- **AND** 系统 MUST NOT 使用固定 `initialView.zoom` 导致图片默认放大超出中间画布

#### Scenario: Scene 列表收起和展开
- **WHEN** 用户点击 Scene 列表收起按钮
- **THEN** 左侧 Scene 面板 SHALL 收起为窄栏
- **AND** Leaflet 图片画布 SHALL 自动扩展占用释放出的宽度
- **WHEN** 用户点击展开按钮
- **THEN** 系统 SHALL 恢复 Scene 列表

#### Scenario: 编辑热点不改变当前缩放
- **WHEN** 用户框选创建热点、选中热点或修改热点配置
- **THEN** 系统 SHALL 保持当前 Leaflet 缩放和平移状态
- **AND** 系统 MUST NOT 因为 Scene 数据更新而自动放大图片

#### Scenario: 图片画布不遮挡属性面板
- **WHEN** 编辑器显示右侧属性面板
- **THEN** Leaflet 图片和交互 layer SHALL 被限制在中间画布区域内
- **AND** 图片 layer MUST NOT 覆盖或遮挡右侧属性面板

### Requirement: 使用图片像素坐标存储位置

系统 SHALL 使用图片像素坐标 `x/y` 作为锚点和视角位置的项目存储格式。

#### Scenario: 从 Leaflet 坐标保存锚点
- **WHEN** 用户在地图上新增或拖动锚点
- **THEN** 系统 SHALL 将 Leaflet 坐标转换为图片像素坐标
- **AND** `anchor.x` SHALL 等于 Leaflet `lng` 的四舍五入值
- **AND** `anchor.y` SHALL 等于 Leaflet `lat` 的四舍五入值

#### Scenario: 从项目数据渲染锚点
- **WHEN** 系统渲染已有锚点
- **THEN** 系统 SHALL 将 `anchor.x/y` 转换为 Leaflet `latLng(y, x)`

#### Scenario: 禁止存储 Leaflet 原始坐标
- **WHEN** 系统保存 `project.json`
- **THEN** 锚点位置 MUST NOT 以 Leaflet `[lat, lng]` 或百分比坐标作为主存储格式

### Requirement: 编辑锚点

系统 SHALL 支持在编辑模式下新增、选择、拖动、删除和编辑锚点。

#### Scenario: anchor 工具单击不新增锚点
- **WHEN** 编辑器处于编辑模式且 `selectedTool` 为 `anchor`
- **AND** 用户点击图片空白区域
- **THEN** 系统 MUST NOT 新增点锚点

#### Scenario: 使用 anchor 工具左键框选热点区域
- **WHEN** 编辑器处于编辑模式且 `selectedTool` 为 `anchor`
- **AND** 用户在图片空白区域按住左键拖拽形成矩形区域
- **THEN** 系统 SHALL 创建带 `region.x/y/width/height` 的热点锚点
- **AND** `anchor.x/y` SHALL 保存为该矩形区域中心点的图片像素坐标
- **AND** 新热点锚点默认 action SHALL 为 `scene`

#### Scenario: select 工具不新增锚点
- **WHEN** 编辑器处于编辑模式且 `selectedTool` 为 `select`
- **AND** 用户点击图片空白区域
- **THEN** 系统 MUST NOT 新增锚点

#### Scenario: 选择和取消选择锚点
- **WHEN** 用户点击已有锚点
- **THEN** 系统 SHALL 选中该锚点并在属性面板显示锚点属性
- **WHEN** 用户点击画布空白区域
- **THEN** 系统 SHALL 取消当前锚点选择

#### Scenario: 拖动锚点更新坐标
- **WHEN** 用户拖动锚点并结束拖动
- **THEN** 系统 SHALL 更新该锚点的 `x/y` 坐标
- **AND** 系统 SHALL 将项目标记为 dirty

#### Scenario: 删除锚点
- **WHEN** 用户删除锚点并确认删除
- **THEN** 系统 SHALL 从当前 Scene 的 anchors 中移除该锚点

#### Scenario: 锚点点击不穿透新增
- **WHEN** 用户点击已有锚点
- **THEN** 系统 SHALL 处理锚点选择或 action
- **AND** 该点击 MUST NOT 触发画布空白点击新增锚点

### Requirement: 配置锚点属性

系统 SHALL 允许用户编辑锚点标题、描述、坐标、热点区域、聚焦 zoom、可见 zoom 范围、样式和 `scene` action 跳转目标。

#### Scenario: 编辑基础属性
- **WHEN** 用户在属性面板修改锚点 title、description、x、y 或 zoom
- **THEN** 系统 SHALL 更新项目数据中的对应锚点字段
- **AND** 系统 SHALL 将项目标记为 dirty

#### Scenario: 编辑 scene action
- **WHEN** 用户编辑热点跳转目标
- **THEN** 系统 SHALL 显示 `scene` action 的目标图片选择表单
- **AND** 系统 SHALL 保存 `targetSceneId` 和可选 `focusAnchorId`

#### Scenario: 编辑热点区域
- **WHEN** 用户选中带 `region` 的热点锚点
- **THEN** 系统 SHALL 允许编辑 `region.x/y/width/height`
- **AND** 系统 SHALL 同步更新 `anchor.x/y` 为热点区域中心点

#### Scenario: 选择跳转图片
- **WHEN** 用户编辑 `scene` action 的 `targetSceneId`
- **THEN** 系统 SHALL 展示当前项目内已有图片作为可选目标
- **AND** 用户选择图片后系统 SHALL 将对应 Scene 保存为 `targetSceneId`

### Requirement: 执行 scene action

系统 SHALL 支持热点 `scene` action，在预览中切换到目标 Scene，并可选聚焦目标锚点。

#### Scenario: 跳转到目标 Scene
- **WHEN** 预览模式用户点击 `scene` action 锚点或热点区域
- **THEN** 系统 SHALL 切换到 `targetSceneId` 指向的 Scene
- **AND** 系统 SHALL 默认对目标 Scene 图片执行 `fitBounds` 显示整图

#### Scenario: 聚焦目标锚点
- **WHEN** `scene` action 包含有效 `focusAnchorId`
- **THEN** 系统 SHALL 切换到目标 Scene 后聚焦该锚点

#### Scenario: 全量 Scene 串联跳转
- **WHEN** 项目处于有效状态
- **THEN** 系统 SHALL 支持通过 `scene` action 从 Scene 01 串联跳转到 Scene 08
- **AND** Scene 08 SHALL 能通过锚点返回 Scene 01 或起始 Scene

### Requirement: 内置只读预览

系统 SHALL 提供编辑器内置只读预览，用于验证观看者交互效果。

#### Scenario: 进入预览前校验
- **WHEN** 用户点击预览
- **THEN** 系统 SHALL 执行完整业务校验
- **AND** 校验失败时系统 SHALL 留在编辑器并显示 validationErrors

#### Scenario: 预览中禁止编辑
- **WHEN** 系统处于预览模式
- **THEN** 用户 MUST NOT 新增、拖动、删除或编辑锚点
- **AND** 用户点击 `scene` action 锚点或热点区域 SHALL 执行图片跳转
- **AND** 导入的历史 `panel` 或 `url` action SHALL NOT 作为当前预览产品路径执行

#### Scenario: 预览中选择 Scene 图片
- **WHEN** 系统处于预览模式
- **THEN** 系统 SHALL 展示当前项目的 Scene 图片选择入口
- **AND** 用户 SHALL 能直接选择任一 Scene 图片进行只读预览
- **AND** 系统 SHALL 记录选择前的 Scene、视图中心和缩放到预览历史

#### Scenario: 预览热点默认透明
- **WHEN** 系统处于预览模式
- **THEN** 图片上的热点区域 SHALL 默认全透明
- **AND** 用户鼠标悬停热点区域时 SHALL 显示可点击状态和手型光标

#### Scenario: 预览跳转回退
- **WHEN** 用户在预览模式点击热点跳转到目标 Scene
- **THEN** 系统 SHALL 记录跳转前的 Scene、视图中心和缩放到预览历史
- **AND** 用户点击回退按钮时系统 SHALL 返回上一个 Scene 并恢复跳转前视图

#### Scenario: 返回编辑器
- **WHEN** 用户从预览返回编辑器
- **THEN** 系统 SHALL 恢复进入预览前的 Scene
- **AND** 系统 SHOULD 恢复进入预览前选中的锚点

### Requirement: 保存 project.json 草稿

系统 SHALL 支持将当前项目配置保存为显式 `project.json` 草稿。

#### Scenario: 保存未完成草稿
- **WHEN** 用户点击保存
- **THEN** 系统 SHALL 生成或更新 `project.json`
- **AND** 保存 MUST NOT 强制要求完整业务校验通过

#### Scenario: 保存后更新 dirty 状态
- **WHEN** 保存成功
- **THEN** 系统 SHALL 将 dirty 设置为 false
- **AND** 系统 SHALL 记录 lastSavedAt

#### Scenario: 重新导入保存草稿
- **WHEN** 用户导入保存过的 `project.json`
- **THEN** 系统 SHALL 尝试加载项目配置
- **AND** 系统 SHALL 显示基础解析或业务校验产生的 validationErrors

### Requirement: 导出和导入 project.json

系统 SHALL 支持导出通过校验的 `project.json`，并支持再次导入恢复项目配置。

#### Scenario: 导出前完整校验
- **WHEN** 用户点击导出
- **THEN** 系统 SHALL 执行完整业务校验
- **AND** 校验失败时系统 MUST NOT 下载导出文件

#### Scenario: 导出配置数据
- **WHEN** 完整业务校验通过
- **THEN** 系统 SHALL 下载 `project.json`
- **AND** 文件 SHALL 包含项目、Scene、图片相对路径、图片元信息、锚点、action 和 schemaVersion
- **AND** 文件 MUST NOT 包含图片二进制或 data URL

#### Scenario: 导入恢复项目
- **WHEN** 用户导入有效 `project.json`
- **THEN** 系统 SHALL 恢复项目、Scene、锚点和 action 配置
- **AND** 系统 SHALL 按 `SceneImage.url` 通过资源解析层加载 `docs/img` 原始图片

### Requirement: 校验项目配置

系统 SHALL 在预览和导出前执行完整业务校验，并在导入后展示校验结果。

#### Scenario: 校验 docs/img 覆盖
- **WHEN** 系统执行完整业务校验
- **THEN** 系统 SHALL 校验 scenes 覆盖 `docs/img` 当前全部图片
- **AND** 当前目录为 8 张图片时系统 SHALL 校验项目包含 8 个对应 Scene

#### Scenario: 校验图片路径
- **WHEN** 系统执行完整业务校验
- **THEN** 每个 `image.url` SHALL 指向 `docs/img` 下可通过资源解析层加载的原始图片

#### Scenario: 校验坐标和 zoom
- **WHEN** 系统执行完整业务校验
- **THEN** 每个 anchor 和 initialView 的 `x/y` SHALL 位于对应图片范围内
- **AND** 每个 anchor 和 initialView 的 zoom SHALL 位于地图允许范围内

#### Scenario: 校验热点区域
- **WHEN** 系统执行完整业务校验
- **THEN** 每个热点 `region.x/y/width/height` SHALL 位于对应图片范围内
- **AND** `region.width` 和 `region.height` SHALL 大于 0

#### Scenario: 校验引用完整性
- **WHEN** 系统执行完整业务校验
- **THEN** `startSceneId` SHALL 指向真实 Scene
- **AND** `scene` action 的 `targetSceneId` SHALL 指向真实 Scene
- **AND** `focusAnchorId` 如存在 SHALL 属于目标 Scene

#### Scenario: 校验唯一性
- **WHEN** 系统执行完整业务校验
- **THEN** Scene ID SHALL 在项目内唯一
- **AND** Anchor ID SHALL 在项目内唯一
