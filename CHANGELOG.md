# Changelog

## 0.3.0

- 重做工具卡片：MiniMax-H3 标识、状态胶囊、渐变大号百分比、进度条，以及任务/时长/比例/文件大小的 chips。
- 卡片区分排队、生成、完成、失败、取消、失效六种状态；运行中带渐变高光，排队为琥珀色 indeterminate，完成变绿。
- 完成的任务在卡片内嵌 MP4 播放器；Host 新增 owner-only `GET /api/h3-video/file?id=` 路由，支持 `Range` 拖动，只读取插件输出目录。
- 工具输出与卡片状态新增 `task`、`aspect_ratio`、`size_bytes`，卡片可显示任务类型、时长、比例和文件大小。
- 卡片样式使用 DSH 设计变量，适配明暗主题与窄屏；支持 `prefers-reduced-motion`。
- 测试 8/8：新增文件路由的完整响应、`Range`、`HEAD` 与 404 用例。

## 0.2.1

- **修复 `h3_generate_video` / `h3_check_video` 返回非法输出的问题。** `valueOf` 不再把 `undefined` 字段或非有限数字交给 DSH 的 lossless JSON 校验，`progressSnapshot` 对 `NaN` / `Infinity` 做归一化；此前会报 `ToolCallError: ... returned invalid output`，卡片因此不渲染。
- **生成执行期间卡片就能轮询。** Host 把 `exec.callId` 写入 job 记录，`/api/h3-video/jobs` 支持 `?callId=`；Client 在 `start` 阶段没有 job id 时用 callId 轮询，拿到后切到 `?id=`。默认 `wait="grace"` 不再要等 90–120 秒才看到进度。
- **修正已用时间。** 进行中的任务从 `createdAt` 起算，不再因为首次看到 `in_progress` 而归零。
- 工具卡片改为逐工具 `ctx.slots.inject` 注册（与 dsh-image-gen 一致），避免生成器注册的不确定性。
- 测试增至 **8/8**：新增 queued 输出的 lossless 断言、callId 路由和 NaN/Infinity 归一化用例。

## 0.2.0

- 新增 SGLang MiniMax-H3 去噪进度补丁。视频 API 按任务 ID 返回中间百分比。
- 工具增加排队等待时间、实时进度和带 `est.` 标记的估算回退。
- Web 会话工具卡片自动更新进度，显示已用和预计剩余时间，完成后可打开 MP4。
- 新增进度状态、Host 轮询和单次下载的回归测试。

## 0.1.1

- **按 DSH 插件开发要求补齐 bundle 元数据，运行时代码不变。**
- 新增 `locale/en.json`、`locale/zh.json`：插件管理器里的标题、描述与详情页指向。
- 新增 `icon.png`（512x512，透明底；由 MiniMax-H3-Image 生成，去白底后使用）与 `docs/` 详情页（`DETAIL.md`、`DETAIL.zh.md`、`preview.svg`）。
- `package.json` 增加 `./locale/*.json` 与 `./icon` 导出，`files` 补齐 `locale`、`docs`、`icon.png`、`CHANGELOG.md`、`LICENSE`。
- 重排 README，补目录结构、运行时行为、归档与测试说明；新增 `ARCHIVE.md`、`LICENSE`、`.gitignore` 与 `archive/` 原始快照。
- `lib/index.js`、`lib/h3.js`、`cordis.patch.yml`、`test/` 与 0.1.0 字节级一致。

## 0.1.0

- 首个可用版本：直连 SGLang MiniMax-H3，注册 `h3_generate_video`、`h3_check_video`、`h3_cancel_video`。
- 按 H3 私有契约发送 `task` / `target` / `conditions`，不经过转接进程。
- 任务账本、MP4 下载与会话工作区复制；mock H3 的 3 条端到端用例。
