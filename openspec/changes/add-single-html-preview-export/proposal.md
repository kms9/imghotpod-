## Why

当前 MVP 已经具备内置只读预览，但预览效果仍依赖编辑器应用、`docs/img` 原始图片目录和本地服务。用户需要一个更容易分享和演示的交付物：在预览页一键导出单个 HTML 文件，让接收方无需运行项目即可查看当前图片跳转效果。

## What Changes

- 在预览页面新增“导出 HTML”入口，导出期间显示“生成 HTML...”并禁止重复点击。
- 导出前复用完整业务校验；校验失败不下载文件。
- 生成 `interactive-map.html`，内嵌当前项目配置和所有 Scene 图片的 base64 data URL。
- 为 HTML 导出生成独立 `exportedProject`，将 `scenes[*].image.url` 替换为 data URL，但不回写编辑器当前项目。
- 导出的 HTML 使用轻量只读 Viewer，支持项目标题、Scene 数量、当前 Scene、Scene 列表、Leaflet 画布、热点跳转和回退。
- 导出的 HTML 允许通过 CDN 加载 Leaflet JS/CSS，不要求完全离线。
- 导出失败时不改变 `dirty`、不修改当前项目、不退出预览模式、不清空预览历史。
- 保持当前 `project.json` 保存/导出逻辑不变，仍不写入图片二进制或 data URL。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `leaflet-image-canvas`: 增加从内置只读预览导出单页 HTML 预览交付物的需求。

## Impact

- 影响 `src/App.tsx` 顶部工具栏和预览模式状态，新增导出 HTML 入口和生成中状态。
- 新增 HTML 导出模块，负责完整校验、图片 fetch、Blob 转 data URL、`exportedProject` 生成、HTML 字符串生成和下载。
- 新增轻量 Viewer template/runtime，用于导出的 HTML 文件中复现当前只读预览核心交互。
- 可能新增针对 HTML 生成、data URL 替换和导出失败路径的单元测试。
- 不引入新的本地后端接口；导出读取现有 `assetResolver` 解析后的图片 URL。
- 导出 HTML 依赖 Leaflet CDN 可用，完全离线版本作为后续扩展。
