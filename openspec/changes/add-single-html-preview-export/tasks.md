## 1. 导出数据与 HTML 生成

- [x] 1.1 新增 HTML 导出模块，定义从当前项目生成单页 HTML 的入口。
- [x] 1.2 实现图片资源读取流程：通过现有图片路径解析逻辑获取 Blob，并将 Blob 转成 `data:image/png;base64,...`。
- [x] 1.3 实现 `exportedProject` 深拷贝生成逻辑，将 `scenes[*].image.url` 替换为 data URL，且不修改当前 `project`。
- [x] 1.4 实现安全 JSON 序列化，避免 `</script>` 或特殊字符破坏导出 HTML。
- [x] 1.5 实现 `interactive-map.html` 下载逻辑，文件名固定为 `interactive-map.html`。

## 2. 只读 Viewer Template

- [x] 2.1 新增单页 HTML Viewer template，包含 Viewer CSS、Leaflet CDN 链接和 Viewer runtime。
- [x] 2.2 实现 Viewer 顶部信息栏：项目标题、Scene 总数、当前 Scene 名称和回退按钮。
- [x] 2.3 实现 Viewer 左侧 Scene 列表，支持点击切换 Scene 并记录回退历史。
- [x] 2.4 实现 Leaflet 初始化、`L.CRS.Simple`、`ImageOverlay`、bounds、fitBounds、拖拽、滚轮缩放和双击缩放。
- [x] 2.5 实现热点矩形渲染：默认透明、悬停显示可点击状态、点击执行 `scene` action。
- [x] 2.6 实现 `focusAnchorId` 聚焦和回退视图恢复。
- [x] 2.7 实现 CDN Leaflet 加载失败提示。
- [x] 2.8 确保 Viewer 不提供新增、拖动、删除、保存、导入或导出能力，并忽略 `panel/url` action。

## 3. 编辑器接入与状态处理

- [x] 3.1 在预览模式顶部工具栏新增“导出 HTML”按钮，编辑模式不显示该入口。
- [x] 3.2 新增 `htmlExporting` 或等价状态，生成期间显示“生成 HTML...”并禁用重复点击。
- [x] 3.3 点击导出 HTML 时复用完整业务校验，失败时不下载文件并展示校验错误。
- [x] 3.4 导出失败时展示错误原因，且不改变 `dirty`、`project`、`mode` 或 `previewHistory`。
- [x] 3.5 导出成功时下载 HTML，且不改变 `dirty` 和当前预览状态。

## 4. 测试与验收

- [x] 4.1 为 `exportedProject` 生成添加单元测试：图片 URL 替换为 data URL，原项目不被修改。
- [x] 4.2 为安全 JSON 序列化添加测试，覆盖 `</script>` 和特殊字符。
- [x] 4.3 为图片读取或 data URL 转换失败添加测试，验证不会下载且状态不被污染。
- [x] 4.4 为 HTML 字符串添加测试，验证包含 Leaflet CDN、顶部栏容器、Viewer runtime 和 data URL 图片。
- [x] 4.5 手动或自动验证导出的 HTML 在停止本地开发服务器后可打开、显示图片、切换 Scene、点击热点跳转并回退。
- [x] 4.6 运行 `npm run typecheck`、`npm test`、`npm run build`。
