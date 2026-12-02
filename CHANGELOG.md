# Changelog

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
