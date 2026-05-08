## ADDED Requirements

### Requirement: 导出单页 HTML 预览

系统 SHALL 支持用户从预览页面导出一个单独的 `interactive-map.html` 文件，该文件内嵌当前项目配置和所有 Scene 图片的 data URL，并通过 CDN 加载 Leaflet 以呈现只读预览交互。

#### Scenario: 预览页面显示 HTML 导出入口
- **WHEN** 系统处于预览模式
- **THEN** 顶部工具栏 SHALL 显示“导出 HTML”入口
- **AND** 编辑模式下该入口 SHALL NOT 显示

#### Scenario: 导出前执行完整校验
- **WHEN** 用户点击“导出 HTML”
- **THEN** 系统 SHALL 执行完整业务校验
- **AND** 校验失败时系统 MUST NOT 下载 HTML 文件
- **AND** 系统 SHALL 在当前校验或状态区域展示错误

#### Scenario: 生成期间禁用重复点击
- **WHEN** 系统正在生成 HTML
- **THEN** “导出 HTML”按钮 SHALL 显示“生成 HTML...”
- **AND** 用户 MUST NOT 能重复触发新的 HTML 导出

#### Scenario: 生成 exportedProject
- **WHEN** 完整校验通过并开始生成 HTML
- **THEN** 系统 SHALL 基于当前项目深拷贝生成 `exportedProject`
- **AND** 系统 SHALL 将 `exportedProject.scenes[*].image.url` 替换为对应图片的 `data:image/png;base64,...` URL
- **AND** 系统 MUST NOT 将 data URL 回写到编辑器当前项目

#### Scenario: 保持 project.json 数据契约
- **WHEN** 用户保存或导出 `project.json`
- **THEN** `project.json` SHALL 继续保存 `docs/img/...` 相对图片路径
- **AND** `project.json` MUST NOT 因 HTML 导出能力而包含图片二进制或 data URL

#### Scenario: 导出成功下载 HTML
- **WHEN** HTML 生成成功
- **THEN** 系统 SHALL 下载文件名为 `interactive-map.html` 的单页 HTML
- **AND** 导出成功 MUST NOT 改变当前项目的 `dirty` 状态
- **AND** 导出成功 MUST NOT 退出预览模式

#### Scenario: 导出失败保持当前状态
- **WHEN** 图片 fetch、Blob 转 data URL 或 HTML 生成失败
- **THEN** 系统 MUST NOT 下载 HTML 文件
- **AND** 系统 MUST NOT 修改当前项目数据
- **AND** 系统 MUST NOT 改变 `dirty`
- **AND** 系统 MUST NOT 退出预览模式
- **AND** 系统 MUST NOT 清空预览历史
- **AND** 系统 SHALL 展示失败原因

### Requirement: 单页 HTML 只读 Viewer

导出的 `interactive-map.html` SHALL 提供只读 Viewer，用于复现当前内置预览的核心交互，并且不得暴露编辑器能力。

#### Scenario: HTML 打开后渲染预览框架
- **WHEN** 用户在浏览器中打开 `interactive-map.html`
- **THEN** HTML SHALL 显示顶部信息栏
- **AND** 顶部信息栏 SHALL 展示项目标题、Scene 总数、当前 Scene 名称和回退按钮
- **AND** HTML SHALL 显示左侧 Scene 图片列表
- **AND** HTML SHALL 显示 Leaflet 图片画布

#### Scenario: HTML 默认进入起始 Scene
- **WHEN** HTML Viewer 初始化完成
- **THEN** 系统 SHALL 默认显示 `startSceneId` 指向的 Scene
- **AND** 系统 SHALL 对该 Scene 图片执行整图显示

#### Scenario: HTML 使用 CDN 加载 Leaflet
- **WHEN** HTML Viewer 初始化
- **THEN** HTML SHALL 通过 CDN 加载 Leaflet JS/CSS
- **AND** HTML SHALL 允许依赖网络访问 CDN
- **AND** CDN 加载失败时 HTML SHALL 显示可理解的加载失败状态

#### Scenario: HTML 不依赖本地图片资源
- **WHEN** HTML Viewer 渲染 Scene 图片
- **THEN** Leaflet `ImageOverlay` SHALL 使用 `SceneImage.url` 中的 data URL
- **AND** HTML 运行时 MUST NOT 通过 `/assets/docs-img/...` 加载图片
- **AND** HTML 运行时 MUST NOT 通过 `docs/img/...` 加载图片

#### Scenario: HTML 支持 Scene 列表选择
- **WHEN** 用户点击左侧 Scene 图片列表中的任一 Scene
- **THEN** Viewer SHALL 切换到该 Scene
- **AND** Viewer SHALL 记录切换前的 Scene、视图中心和缩放到回退历史

#### Scenario: HTML 支持热点跳转
- **WHEN** 用户点击带 `scene` action 的热点区域
- **THEN** Viewer SHALL 切换到 `targetSceneId` 指向的 Scene
- **AND** 如果 action 没有有效 `focusAnchorId`，Viewer SHALL 对目标 Scene 执行整图显示
- **AND** Viewer SHALL 记录跳转前的 Scene、视图中心和缩放到回退历史

#### Scenario: HTML 支持聚焦目标锚点
- **WHEN** 用户点击的 `scene` action 包含有效 `focusAnchorId`
- **THEN** Viewer SHALL 切换到目标 Scene
- **AND** Viewer SHALL 聚焦到目标锚点的 `x/y` 和 `zoom`

#### Scenario: HTML 支持回退
- **WHEN** 回退历史非空且用户点击回退按钮
- **THEN** Viewer SHALL 返回上一条历史中的 Scene
- **AND** Viewer SHALL 恢复该历史记录中的视图中心和缩放

#### Scenario: HTML 热点默认透明
- **WHEN** Viewer 处于只读预览状态
- **THEN** 热点区域 SHALL 默认全透明
- **AND** 用户鼠标悬停热点区域时 SHALL 显示可点击状态和手型光标

#### Scenario: HTML 不提供编辑能力
- **WHEN** 用户打开导出的 HTML
- **THEN** HTML MUST NOT 显示属性面板
- **AND** 用户 MUST NOT 能新增热点
- **AND** 用户 MUST NOT 能拖动锚点
- **AND** 用户 MUST NOT 能删除锚点
- **AND** 用户 MUST NOT 能保存、导入或再次导出项目

#### Scenario: HTML 忽略非 scene action
- **WHEN** 导出项目中存在历史 `panel` 或 `url` action
- **THEN** Viewer MUST NOT 执行该 action
- **AND** Viewer MUST NOT 因不支持的 action 崩溃

#### Scenario: HTML 安全文本渲染
- **WHEN** Viewer 渲染项目标题、Scene 名称或锚点标题
- **THEN** Viewer SHALL 使用转义后的文本渲染方式
- **AND** 项目文本 MUST NOT 被作为 HTML 执行
