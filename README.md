# dsh-h3-video

DeepSeek Harness 的原生 MiniMax-H3 视频工具，直连内网 SGLang（无 sidecar 进程）。

- 版本：0.1.1（运行时代码与 0.1.0 一致，仅补齐 DSH 打包与展示元数据）
- 三个工具：`h3_generate_video`、`h3_check_video`、`h3_cancel_video`
- 产物：MP4 落到 `~/.dsh/h3-video/videos/`，并复制到会话工作区 `videos/`

## 工具

| 工具 | 作用 |
|---|---|
| `h3_generate_video` | 提交 t2va / fl2va 任务；`first_frame` 触发 fl2va；默认等 `waitGraceMs` 后返回 job_id |
| `h3_check_video` | 查单个 job（或列最近 10 条本地记录）；完成时下载 MP4 并复制进会话工作区 |
| `h3_cancel_video` | 取消排队/运行中的 job，释放 GPU |

## 为什么需要它

SGLang 的 `/v1/videos` 路径和 OpenAI 一样，但 MiniMax-H3 的请求体是模型私有的（源码 `minimax_h3/video_adapter.py`、`request_validation.py`）：

- `task` 必填：`t2va` / `fl2va` / `ref2va`
- `target` 必填：`{short_edge, aspect_ratio, duration_seconds}`
- 首帧走 `conditions[{type:"image", uri, role:"keyframe", frame_index:0}]`
- 拒绝 `fps` / `num_frames` / `negative_prompt`
- fl2va 的 `aspect_ratio` 必须是 `"auto"`；t2va 只收 21:9 / 16:9 / 4:3 / 1:1 / 3:4 / 9:16

通用视频插件发的是 `prompt/seconds/size/fps`，直连必然 400。本插件按 H3 契约直发，不经过任何转接进程。

## 安装

前置条件：

- Node.js >= 22
- 可访问的 SGLang MiniMax-H3 服务（`--model-variant` 需 advertise 对应 task）
- DSH 桌面版或 CLI

本目录就是一个完整的本地 bundle（`package.json` 的 `dsh.bundle.patch` 指向 `cordis.patch.yml`），可以：

1. 在 **插件** > **添加插件** 里选择本目录；或
2. 用 CLI 链接：

```bash
dsh plugin --profile desktop add link:/Users/ziyue/Documents/workspace/dsh-h3-video
```

> profile 里当前链接的是旧目录 `.../workspace/deepseek/dsh-h3-video`。两者包名相同，切换前先移除旧的 `dsh-h3-video`，再添加本目录；不要同时保留两个同名 link。

装完确认 `~/.dsh/profiles/desktop/package.json` 的 `dependencies` 与 `dsh.profile.bundles` 都有 `dsh-h3-video`，重启桌面版，**新建会话**（预设懒挂载）。

## 配置

编辑 `~/.dsh/profiles/desktop/cordis.patch.yml`，在数组里加一行（或改插件自带的 `cordis.patch.yml` 后重装）：

```yaml
- id: h3-video
  name: dsh-h3-video
  config:
    baseURL: http://192.2.111.66:12010   # 带不带 /v1 都行
    apiKey: sk-...
    model: ""            # 留空用 /v1/models 的第一个 id
    shortEdge: 768
    numInferenceSteps: 50
    pollIntervalMs: 5000
    waitGraceMs: 120000
    jobTimeoutMs: 1800000
    workspaceFolder: videos
```

- 不想把 key 写进 YAML：删掉 `apiKey`，改用环境变量 `H3_API_KEY`（或 `apiKeyEnv` 指定的名字）。
- `waitGraceMs` 默认 90 秒；实测一个 5 秒任务约 711 秒，建议设成 120000（两分钟）后由 `h3_check_video` 续查，避免占满单次工具调用预算。
- `baseURL` 填网关地址。若网关（如 12010）与模型进程（如 12011）分离，直连 12011 通常不通。

## 使用

> 用 H3 生成 5 秒：雨夜霓虹街头，一只赛博朋克猫奔跑，镜头低角度跟随，环境有雨声和远处车流。

> 这张图 @first.png 做首帧，让它缓缓转头看向镜头，6 秒。

模型会调 `h3_generate_video`。默认 `wait=grace`，超过等待窗口返回 job_id，之后用 `h3_check_video` 续查；成片下载到 `~/.dsh/h3-video/videos/`，并复制到会话工作区 `videos/`。

参数速查：

- `task`：省略即自动（有首帧 → fl2va，否则 t2va）
- `seconds`：夹到 4–15，默认 5
- `aspect_ratio`：t2va 有效，fl2va 强制 auto
- `seed`：可选整数
- `wait`：`grace` / `until_done` / `none`

## 运行时行为

- 任务记录存在 `~/.dsh/h3-video/jobs.json`（最近 50 条），跨会话可查。
- 成片先写 `~/.dsh/h3-video/videos/h3-<时间戳>-<id>.mp4`，再 best-effort 复制到 `<会话工作区>/videos/`。
- 提交前读一次 `/v1/models` 取 served model id 与 `supported_task_types`，缓存 60 秒；服务端未列 task 时不预判，交给服务端校验。
- SGLang 重启后旧 job id 失效；`h3_check_video` 对已下载完成的记录仍返回本地路径。

## 目录结构

```text
dsh-h3-video/
├── package.json          # bundle 清单：exports / files / dsh.bundle.patch
├── cordis.patch.yml      # 插件行与默认配置
├── lib/
│   ├── index.js          # 工具注册、job 账本、下载与工作区投递
│   └── h3.js             # H3 协议客户端：发现、校验、提交、轮询、下载
├── locale/               # 插件管理器展示元数据
│   ├── en.json
│   └── zh.json
├── docs/                 # 详情页：一张功能图 + 双语说明
│   ├── DETAIL.md         # 英文（仅一行图片）
│   ├── DETAIL.zh.md      # 中文（仅一行图片）
│   └── preview.svg
├── icon.png              # 512x512 透明图标（MiniMax-H3-Image 生成）
├── test/
│   ├── plugin.test.mjs   # 3 条端到端用例（mock H3）
│   ├── mock_h3.py        # 严格实现 H3 校验规则的假服务
│   └── live-run.mjs      # 对真实服务跑一次的手工脚本
├── README.md
├── CHANGELOG.md
├── LICENSE
├── ARCHIVE.md            # 本次归档记录、校验和、安装/回滚
└── archive/              # 0.1.0 原始快照与清单（不随包发布）
```

## 测试

```bash
cd dsh-h3-video && npm test
# 等价于 node --test test/
```

`test/mock_h3.py` 按 H3 的校验规则严格实现（拒 fps/negative_prompt、强制 task/target、fl2va 必须有 keyframe），3 条用例覆盖：t2va 全链路、fl2va 首帧、取消/续查。

## 兼容性

- 已在 SGLang 0.5.18（4 卡 int8，1344x768）上验证：`POST /v1/videos` 接受 canonical body，5 秒任务实测 711 秒，输出 H.264 + AAC
- 0.5.x 的 `/v1/models` 常常不带 `supported_task_types`：插件不预判，直接把 `task` 发给服务端，由服务端校验；只有服务端明确列出了 task 集且不含目标 task 时才提前报错
- 若网关（如 12010）与模型进程（如 12011）分离，`baseURL` 填网关地址即可

## 限制

- 只支持 t2va 和 fl2va；Ref2VA（参考图/参考视频）未暴露。server 的 `--model-variant` 必须 advertise 对应 task，否则工具会直接报 supported 列表
- 没有客户端卡片：结果是文本 + MP4 路径（可让 agent 用 `present` 展示）。要内嵌播放器得再加一个 client bundle
- 首帧 20 MB 上限，转 data URI 发给 SGLang
- 任务记录存在 `~/.dsh/h3-video/jobs.json`（最近 50 条）；SGLang 重启后旧 job id 失效

## 归档

本次整理把项目补齐为符合 DSH 插件开发要求的 bundle：`locale/`、`icon.png`、`docs/` 详情页与 `package.json` 的 `exports`/`files` 均已就位，运行时代码未改。原始 0.1.0 快照、逐文件 SHA-256、安装与回滚步骤见 [ARCHIVE.md](ARCHIVE.md)（本地归档记录，不随包发布）。

## 许可

MIT，见 [LICENSE](LICENSE)。
