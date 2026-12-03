# dsh-h3-video

DeepSeek Harness 的原生 MiniMax-H3 视频工具，直连内网 SGLang（无 sidecar 进程）。

- 版本 0.3.3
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

> 如果 profile 已链接同名插件的另一份副本，请先移除那个链接，再添加本目录。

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
    progressMode: auto
    estimateSecondsPerOutputSecond: 137
    estimateStartupMs: 20000
    estimateAfterMs: 15000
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

## 生成进度

Web 会话中的生成、续查和取消工具都有任务卡片。展开工具记录可看到卡片：

- MiniMax-H3 标识、状态胶囊（排队中 / 生成中 / 已完成 / 失败 / 已取消 / 已失效）
- 大号百分比、渐变进度条，实时值标 **实时**，估算值标 **est.**
- 任务类型（文生视频 / 首帧动画）、时长、比例、文件大小
- 已用时间与预计剩余；排队时显示已等待和等待 GPU 提示
- 完成的任务在卡片内嵌 MP4 播放器，可拖动进度；**打开 MP4** 保留

只有 `h3_generate_video` 显示完整卡片。`h3_check_video` / `h3_cancel_video` 使用单行精简卡片；同一 job 已经有一张完整卡片时，后续检查/取消卡片不再渲染，避免轮询刷屏。没有完整卡片时只保留最新一条检查行。

外层执行（例如 `run_code` 的 120 秒超时）中止工具调用时，卡片显示「已中断」而不是「失败」，并且不画满红条；这通常不代表 H3 任务失败，任务可能仍在服务端运行，可用 `h3_check_video` 带 job id 续查。失败但没有进度时也不会再显示 100% 红条。

不带 `job_id` 的 `h3_check_video` 是「最近任务」列表查询：卡片显示「最近任务」和本地任务列表，不会轮询 callId，也不会进入「已失效」。

卡片每两秒查询 Host。工具的文本结果也包含进度和时间。

生成执行期间，Host 会用本次工具调用的 `callId` 关联到刚提交的任务，卡片从 `POST /v1/videos` 返回后几秒开始轮询；默认 `wait="grace"` 不需要等到工具返回才看到百分比。`h3_check_video` 从一开始就能用 `job_id` 轮询。

如果卡片完全不出现，先重启 DSH 并刷新 Web 页面：0.2.1 之前的输出会带 `undefined` 字段，被 DSH 判为 invalid output，卡片不会渲染。

- `progressMode: auto` 优先采用服务端进度。服务端已返回 `in_progress` 且进度持续为 0 超过 15 秒时，使用标着 `est.` 的估算。
- `progressMode: server` 使用服务端进度。`progressMode: estimate` 对生成中的任务使用估算。
- 估算按最近五次有推理耗时的任务校准，取每秒成片实际耗时的中位数。若首个实时值低于已显示的估算，冻结估算条并同时显示实际值，等实时值追上后切换。
- `queued` 始终显示等待时间。旧版服务只有在任务完成时更新状态的情况下，卡片会继续显示排队，直到服务端报告新状态。
- Host 通过 DSH 已认证的 `GET /api/h3-video/jobs?id=<jobId>` 返回已记录任务的状态。浏览器使用 Host 的会话认证。
- 播放器通过 owner-only `GET /api/h3-video/file?id=<jobId>` 流式读取已下载的 MP4，支持 `Range`；该路由只接受任务记录里的文件路径，并限制在插件输出目录内。

### 部署 SGLang 真实进度

[服务端补丁](server-patch/sglang-0.5.18-video-progress.patch)针对海光 DTK 的 SGLang 0.5.18 MiniMax-H3 fork。它按当前请求 ID 发布实际完成的去噪步数，解码和写视频期间保留 99%，完成时返回 100%。

在源码仓库根目录用 `git apply --check` 验证补丁，再用 `git apply` 应用。在容器内从 Python 的 `dist-packages` 目录执行时使用 `git apply -p2`。升级和回滚后都要重启对应 SGLang 服务，回滚使用相同参数加 `-R`。

HTTP 进程和采样 worker 共用私有的 `/tmp/sglang-video-progress`。可以为两者配置同一个 `SGLANG_VIDEO_PROGRESS_DIR`。目录应由进程 UID 持有，权限为 0700。终态记录清理进度文件，异常退出留下的目录超过 24 小时后，会在后续任务提交时清理。

进度在每步计算完成后更新，API 和卡片轮询间隔为两秒。设备单步耗时会影响两次百分比变化的间隔。

## 运行时行为

- 任务记录存在 `~/.dsh/h3-video/jobs.json`（最近 50 条），跨会话可查。
- 成片先写 `~/.dsh/h3-video/videos/h3-<时间戳>-<id>.mp4`，再 best-effort 复制到 `<会话工作区>/videos/`。
- 提交前读一次 `/v1/models` 取 served model id 与 `supported_task_types`，缓存 60 秒；服务端未列 task 时不预判，交给服务端校验。
- SGLang 重启后旧 job id 失效；`h3_check_video` 对已下载完成的记录仍返回本地路径。

## 目录结构

```text
dsh-h3-video/
├── package.json          # bundle 清单与 Web client 声明
├── client.js             # 会话工具卡片
├── server-patch/         # 适用于现场 SGLang fork 的真实进度补丁
├── cordis.patch.yml      # 插件行与默认配置
├── lib/
│   ├── index.js          # 工具注册、job 账本、下载与工作区投递
│   ├── h3.js             # H3 协议客户端：发现、校验、提交、轮询、下载
│   └── progress.js       # 进度优先级、估算与耗时
├── locale/               # 插件管理器展示元数据
│   ├── en.json
│   └── zh.json
├── docs/                 # 详情页：一张功能图 + 双语说明
│   ├── DETAIL.md         # 英文（仅一行图片）
│   ├── DETAIL.zh.md      # 中文（仅一行图片）
│   └── preview.svg
├── icon.png              # 512x512 透明图标（MiniMax-H3-Image 生成）
├── test/
│   ├── plugin.test.mjs   # 工具端到端用例（mock H3）
│   ├── progress.test.mjs # 进度状态、估算、Host 路由与下载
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
# 等价于 node --test test/plugin.test.mjs test/progress.test.mjs
```

`test/mock_h3.py` 校验 H3 请求格式，工具用例覆盖 t2va、fl2va 和取消/续查。进度用例覆盖排队、实时值、估算、完成及 Host 路由。设置 `H3_MOCK_PROGRESS=0` 可以模拟只报 `in_progress/0` 的服务。

## 兼容性

- 已在 SGLang 0.5.18（4 卡 int8，1344x768）上验证：`POST /v1/videos` 接受 canonical body，5 秒任务实测 711 秒，输出 H.264 + AAC
- 0.5.x 的 `/v1/models` 常常不带 `supported_task_types`：插件不预判，直接把 `task` 发给服务端，由服务端校验；只有服务端明确列出了 task 集且不含目标 task 时才提前报错
- 若网关（如 12010）与模型进程（如 12011）分离，`baseURL` 填网关地址即可

## 限制

- 只支持 t2va 和 fl2va；Ref2VA（参考图/参考视频）未暴露。server 的 `--model-variant` 必须 advertise 对应 task，否则工具会直接报 supported 列表
- 首帧 20 MB 上限，转 data URI 发给 SGLang
- 任务记录存在 `~/.dsh/h3-video/jobs.json`（最近 50 条）；SGLang 重启后旧 job id 失效

## 归档

各版本的源码快照、逐文件哈希、部署验收与回滚记录见 [ARCHIVE.md](ARCHIVE.md)；`archive/` 里的快照与 git 标签一一对应。

## 版本与发布

版本号唯一来源是 `package.json` 的 `version`。每个版本对应一个 git 标签（`vX.Y.Z`）、一份 `archive/` 源码快照和一条 GitHub Release：

| 版本 | 主题 |
|---|---|
| 0.3.3 | 精简卡片、中断态、最近任务列表 |
| 0.3.0 | 工具卡片重做、内嵌播放器、owner-only 文件路由 |
| 0.2.1 | 修复工具输出非法、生成期轮询、已用时间 |
| 0.2.0 | 服务端进度补丁、估算回退、Web 进度卡片 |
| 0.1.1 | 原生 H3 工具与 bundle 元数据 |

发布流程、回滚方式和四条一致性校验见 [docs/RELEASING.md](docs/RELEASING.md)；随时可以跑 `node scripts/release.mjs check` 核对版本号、CHANGELOG 小节、标签与快照是否互相对得上。

## 许可

MIT，见 [LICENSE](LICENSE)。
