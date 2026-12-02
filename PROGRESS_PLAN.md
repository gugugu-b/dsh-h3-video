# dsh-h3-video 进度条实现计划

> 状态：已实现并验收（0.2.0，2026-12-02）  
> 日期：2026-12-02  
> 目标版本：0.2.0  
> 相关文件：README.md、ARCHIVE.md、package.json、lib/index.js、lib/h3.js
> 0.2.1 修复：工具输出过滤 undefined/非有限数；生成执行期通过 callId 轮询卡片；已用时间从 createdAt 起算。

## 0.2.0 实施结果

- **B**：服务端补丁已应用到海光 DTK SGLang 0.5.18 MiniMax-H3 fork。两次 4 秒 t2va 验收，不同百分比 2 → 49，推理耗时 564.99s → 563.56s（+0.25%），终态 100。
- **A**：progressMode auto、估算与校准、文本条均已落地；queue / in_progress / estimate / server / completed 状态有测试覆盖。
- **C**：client bundle + tool.call.toolview + Host 路由；本机 DSH Web + mock H3 验证了实时/估算卡片、390px 明暗、完成态与轮询停止；匿名请求 401。
- **测试**：7/7 通过（3 条工具用例 + 4 条进度/路由用例）。
- **归档**：0.2.0 快照见 archive/dsh-h3-video-0.2.0-source.tar.gz；逐文件哈希见 archive/manifest-0.2.0.json 与 ARCHIVE.md 第 9 节。
- **偏差**：计划中的“相邻进度变化 ≤ 5 秒”未达到；实测中位 10.05 秒、最大 16.07 秒。4 秒任务约 50 步，单步 10-16 秒，5 秒目标在当前采样粒度下不可达。49 个不同值、单调、终态 100 已满足可用性；如需更细，只能在服务端按子步或 VAE 阶段上报。

## 1. 目标

### 1.1 用户可见结果

1. 视频生成过程中能看到**单调递增的百分比**，而不是一直 0%、完成时直接跳 100%。
2. 聊天里的工具卡片有**图形进度条**，显示状态、已用时间、预计剩余时间。
3. 服务端能给出真进度时标“实时”；服务端给不出时自动切估算并标 **est.**，不伪装成真进度。
4. 排队阶段显示“排队中 + 已等待”，不把 0% 当成正在渲染。

### 1.2 非目标

- 不改视频生成算法、不改变分辨率/步数/输出格式。
- 不把进度写进会话日志（DSH 不允许插件随意追加新事件类型）。
- 不承诺估算百分比精确；估算只用于长任务反馈。
- 不做多用户/多租户的进度分享。

### 1.3 验收定义

- **B 成功**：一个 4 秒任务在轮询中至少出现 3 个不同的 progress 值，单调不降，相邻变化不超过 5 秒，最终 100。
- **B 失败**：无法改服务端、patch 冲突、重启被拒，或实测 progress 仍只有 0/100。
- **A 生效**：B 不可用时，in_progress 超过阈值后出现估算条，标 est.，服务端一旦给真值立即切回。
- **C 生效**：Web 会话里工具卡片显示进度条并自动更新；完成时能打开 MP4；卸载/终态停止轮询。

## 2. 现状与根因

### 2.1 插件已经有的能力

- **lib/h3.js:201** 的 normalizeJob 读取并夹取 job.progress，completed 时置 100。
- **lib/index.js:173** 的 renderResult 把百分比显示成文本，例如 in_progress (40%)。
- 输出 schema 含 progress；h3_check_video 每次轮询都会更新 record.progress。
- h3_generate_video 默认 wait=grace：等 waitGraceMs 后返回 job_id，之后靠 h3_check_video 续查。

**结论：插件的数据链路已经支持中间进度，只差服务端给值。**

### 2.2 服务端真实行为

SGLang v0.5.18 的 video_api.py：

- 创建任务时写 progress: 0（[video_api.py L440](https://github.com/sgl-project/sglang/blob/v0.5.18/python/sglang/multimodal_gen/runtime/entrypoints/openai/video_api.py#L440)）。
- 完成时写 progress: 100（[video_api.py L515](https://github.com/sgl-project/sglang/blob/v0.5.18/python/sglang/multimodal_gen/runtime/entrypoints/openai/video_api.py#L515)）。
- retrieve_video 只是 VIDEO_STORE.get 后原样返回（[video_api.py L905](https://github.com/sgl-project/sglang/blob/v0.5.18/python/sglang/multimodal_gen/runtime/entrypoints/openai/video_api.py#L905-L910)）。
- 中间没有 update_fields，也没有 per-step 回调。

实测：

- 已完成任务：progress = 100。
- 服务器上排队中的 15 秒任务：观察约 80 秒，progress 一直 0。
- 插件测试里的 40% 来自 **test/mock_h3.py**，假服务行为，不代表真服务。

### 2.3 根因

- HTTP 进程和 scheduler 进程分离，VIDEO_STORE 只在 HTTP 进程内存。
- async_scheduler_client.forward() 是 ZMQ REQ/REP 的一次往返，scheduler 只在结束时回一条 OutputBatch。
- process_generation_batch() 是一次 await，没有进度回调。
- denoising.py 的 progress_bar 只服务终端 tqdm，不向外发布。

## 3. 方案总览

| 方案 | 作用 | 依赖 | 改动面 | 备注 |
|---|---|---|---|---|
| B | 服务端真进度 | 服务器代码 + 重启 + 一次实测 | SGLang 4 个文件 | 首选 B1 文件方案 |
| A | 插件侧估算回退 | 无 | 插件 lib/index.js、lib/h3.js | 与 B 并行实现 |
| C | 图形进度条 | Web client bundle + Host 路由 | 插件 package.json、client.js、lib/index.js | 只负责展示 |

数据优先级：**B 的真实 progress > A 的估算**。C 显示时带来源标记。

## 4. B：服务端真进度

### 4.1 调用链

~~~text
POST /v1/videos
  create_video()                       video_api.py:561
    request_id = generate_request_id()
    job = _video_job_from_sampling()   progress: 0
    VIDEO_STORE.upsert(request_id, job)
    _dispatch_job_async(...)           后台任务

  _dispatch_job_async()                video_api.py:471
    await process_generation_batch()
      await async_scheduler_client.forward([batch])
        ── ZMQ REQ ──▶ scheduler 进程
                       pipeline → denoising loop
                       progress_bar.update()
        ◀── ZMQ REP ── 一次性最终结果
    update_fields { status: completed, progress: 100 }

GET /v1/videos/{id}
  retrieve_video()                     video_api.py:905
    job = VIDEO_STORE.get(id)
    return VideoResponse(**job)
~~~

### 4.2 方案选择

| 方案 | 适用 | 改动量 | 评价 |
|---|---|---|---|
| B1 共享进度文件 | API 与 scheduler 同容器/同机，共享 /tmp | 小 | 推荐；不碰 ZMQ 协议 |
| B2 ZMQ PUB/SUB | 跨容器/跨机，或不共享文件系统 | 中 | 更生产级，但改动大 |

当前部署是单机 4 卡，HTTP 与 scheduler 大概率同容器，B1 足够。

### 4.3 B1 详细设计

#### 4.3.1 新增 video_progress.py

建议路径：python/sglang/multimodal_gen/runtime/utils/video_progress.py

职责：

- configure(dir)：确定目录，0700，启动时调用。
- publish(request_id, pct)：原子写、限流、单调递增、夹在 1-99。
- read(request_id)：读不到返回 None，不抛异常。
- clear(request_id)：完成/失败/删除时清理。

~~~python
import json
import os
import tempfile
import time
from pathlib import Path

_dir = Path(tempfile.gettempdir()) / "sglang-video-progress"
_last_at = {}
_last_pct = {}

def configure(path: str | None = None) -> None:
    global _dir
    if path:
        _dir = Path(path)
    _dir.mkdir(parents=True, exist_ok=True)
    os.chmod(_dir, 0o700)

def _file(request_id: str) -> Path:
    safe = "".join(c for c in request_id if c.isalnum() or c in "-_")
    return _dir / (safe + ".json")

def publish(request_id: str, pct: int) -> None:
    if not request_id:
        return
    now = time.monotonic()
    if now - _last_at.get(request_id, 0.0) < 1.0:
        return
    pct = max(1, min(99, int(pct)))
    pct = max(pct, _last_pct.get(request_id, 0))
    _last_at[request_id] = now
    _last_pct[request_id] = pct
    tmp = _file(request_id).with_suffix(".tmp")
    tmp.write_text(json.dumps({"progress": pct, "updated_at": time.time()}))
    os.replace(tmp, _file(request_id))

def read(request_id: str) -> int | None:
    try:
        return int(json.loads(_file(request_id).read_text())["progress"])
    except (OSError, ValueError, KeyError, TypeError):
        return None

def clear(request_id: str) -> None:
    _last_at.pop(request_id, None)
    _last_pct.pop(request_id, None)
    try:
        _file(request_id).unlink()
    except OSError:
        pass
~~~

要点：

- 原子写：tmp + os.replace，读端不会读到半个 JSON。
- 限流：最多 1 秒一次；50 步 / 700 秒的 H3 任务每步约 14 秒，开销可忽略。
- 单调：多阶段 pipeline 重复进入 denoise 时进度不会回退。
- 失败隔离：publish 内部 try/except，写盘失败只打 warning，绝不能让生成失败。
- 进度文件只含 id、progress、时间，不含 prompt 或 API key。

#### 4.3.2 denoising 循环挂钩

位置：[denoising.py L1698-L1744](https://github.com/sgl-project/sglang/blob/v0.5.18/python/sglang/multimodal_gen/runtime/pipelines_core/stages/denoising.py#L1698-L1744)

现有结构：

~~~python
with self.progress_bar(total=ctx.num_inference_steps, batch=batch) as progress_bar:
    for step_index, t_host in enumerate(timesteps_cpu):
        ...
        self._run_denoising_step(ctx, step, batch, server_args)
        ...
        if ...:
            progress_bar.update()
~~~

在 progress_bar.update() 之后加：

~~~python
if not ctx.is_warmup:
    done = max(0, step_index + 1 - ctx.num_warmup_steps)
    total = max(1, num_timesteps - ctx.num_warmup_steps)
    video_progress.publish(
        batch.request_id,
        round(100 * done / total),
    )
~~~

说明：

- batch 是 Req；request_id 来自 prepare_request() 用带 request_id 的 sampling_params 构造。若 fork 字段不同，取 batch.sampling_params.request_id。
- 用 num_timesteps 而不是 ctx.num_inference_steps，避免 scheduler order / warmup 导致比例不准。
- 不引入 GPU sync；step_index 是纯 CPU 变量。
- 最后一个 denoise 步最多写到 99；100 留给完成阶段。

#### 4.3.3 retrieve_video 合并

位置：video_api.py retrieve_video（L905-L910）

~~~python
job = await VIDEO_STORE.get(video_id)
if not job:
    raise HTTPException(status_code=404, detail="Video not found")

if job.get("status") not in {"completed", "failed", "deleted"}:
    pct = video_progress.read(video_id)
    if pct is not None and pct > int(job.get("progress") or 0):
        job["progress"] = pct
        if pct > 0:
            job["status"] = "in_progress"

return VideoResponse(**job)
~~~

行为：

- 还没开始：文件不存在，返回 queued / 0。
- 已开始：返回 in_progress / 1-99。
- 已完成：_dispatch_job_async 已写 completed / 100，上面的 if 直接跳过，不会被旧 99 覆盖。
- 失败：status=failed，跳过。
- 多个客户端同时查：只读文件，不写 store，天然并发安全。

#### 4.3.4 完成/失败清理

在 _dispatch_job_async 的完成和异常路径里加：

~~~python
finally:
    video_progress.clear(job_id)
~~~

顺序：先 update_fields(completed/100) 或 failed，再 clear。这样即使读到完成后的 job，也不会把 99 合并回去。

delete_video 也调一次 clear。

#### 4.3.5 配置、部署与回滚

建议加参数（最小改动也可用环境变量）：

~~~text
--video-progress-dir /tmp/sglang-video-progress
~~~

默认：tempfile.gettempdir() / sglang-video-progress。

部署前提：

- HTTP 与 scheduler 共享同一个文件系统；同容器 /tmp 默认共享。
- 如果分属两个容器：挂同一个 volume，或改用 B2。
- 如果容器是只读镜像：需重建镜像，或在启动时挂载 patch / 用 sitecustomize 注入；这一步先确认。

回滚：

~~~bash
git apply -R server-patch/sglang-0.5.18-video-progress.patch
# 重启服务
~~~

/tmp/sglang-video-progress 是临时目录，回滚后无需清理。

#### 4.3.6 语义与边界

| 情况 | 处理 |
|---|---|
| 多阶段 pipeline（视频 + 音频） | publish 取 max，不回退；必要时第一阶段映射 0-95，第二阶段 95-99 |
| VAE decode / 保存耗时 | 进度停在 99，直到 API 写 100；这是真实语义 |
| scheduler 崩溃 | 文件变旧；read 可加 updated_at 超过 5 分钟就忽略 |
| 多 scheduler replica | 每个 job 只在一个 replica 上跑，写自己的文件；API 按 request_id 读 |
| 文件权限 | 同 UID 用 0700；不同 UID 用共享目录 + 组权限 |
| 写盘异常 | publish 吞异常，只 warning，生成不受影响 |

### 4.4 B2：ZMQ PUB/SUB（备选）

如果 /tmp 不共享，或想做更服务化：

- scheduler 加 PUB socket，tcp://127.0.0.1:<port>，每步发 {request_id, pct}。
- FastAPI 启动 asyncio 订阅任务，收到后 VIDEO_STORE.update_fields(request_id, {status: in_progress, progress: pct})。
- 完成时 API 写 100，订阅端看到 terminal 忽略。
- 需要处理：PUB 启动顺序（SUB 连接前丢消息）、多 replica 多 endpoint、断线重连、shutdown 清理。

改动比 B1 大，但无文件系统依赖。先 B1，B1 被环境卡住再上 B2。

### 4.5 B 的成功/失败判定

成功标准（必须实测）：

- 一个 4 秒任务，轮询 /v1/videos/{id}：
  - 至少 3 个不同的 progress 值；
  - 单调不降；
  - 相邻变化间隔 ≤ 5 秒；
  - 最终 100 / completed；
  - inference_time_s 与基线相比波动 < 2%。
- 插件侧 h3_check_video 能读到中间值。
- 清空/破坏进度文件不影响生成完成。

失败判定（任一即回退 A）：

- 拿不到服务器代码/重启权限；
- patch 无法应用（fork 与 0.5.18 差异大）；
- 部署后 progress 仍只有 0/100；
- 加进度后生成时间明显变差（>2%）；
- 无法在可接受窗口内做一次 4 秒实测。

### 4.6 B 的测试计划

1. 基线：4 秒任务，每 2 秒轮询 2 分钟，确认 progress 全 0；完整跑完约 9-10 分钟。
2. 加 patch：同样轮询，记录 progress 序列。
3. 断言：单调、≥3 个不同值、最终 100、inference_time_s 波动 < 2%。
4. 失败注入：生成中删掉进度文件 / 改坏 JSON，确认生成仍完成。
5. 重启：重启服务，新任务正常；旧文件 TTL 清理。
6. 插件联调：h3_check_video 返回中间值，renderResult 显示 (NN%)。

### 4.7 B 的风险

| 风险 | 影响 | 缓解 |
|---|---|---|
| 没有服务器访问/重启权限 | B 无法落地 | 先上 A+C，B 作为可选 patch |
| fork 与 0.5.18 差异 | patch 冲突 | 以服务器实际文件为准，先 --dry-run |
| /tmp 不共享 | B1 读不到 | 挂 volume，或改 B2 |
| 写盘开销/GPU sync | 生成变慢 | 限流 1 秒；只用 CPU 的 step index |
| 完成与 99 竞争 | 卡片显示回退 | terminal 状态跳过合并；完成后再 clear |
| 多阶段进度重置 | 百分比回退 | publish 取 max；必要时加权 |

## 5. A：插件侧估算回退

### 5.1 数据模型

在 job record 里增加：

~~~js
{
  startedAt: 0,          // 第一次看到 in_progress 的时间
  expectedMs: 0,         // 预计总时长
  lastServerProgress: 0, // 服务端最后一次 1-99 的值
  progressSource: "queued" | "server" | "estimate" | "completed",
  inferenceTimeS: 0      // 完成时服务端返回的推理耗时
}
~~~

### 5.2 估算算法

- 速率默认 137 秒 / 输出秒（实测 709s ÷ 5.17s）。
- 每次完成用 inference_time_s / seconds 校准，取最近几次的中位数；夹在 60-300 秒/输出秒。
- expectedMs = seconds × rate × 1000 + startupMs（默认 20 秒）。
- queued：不显示百分比，只显示“排队中 + 已等待”。
- in_progress：第一次看到时记 startedAt；如果服务端 progress 在 0 且持续超过 estimateAfterMs（默认 15 秒），切估算。
- 估算值 = clamp((now - startedAt) / expectedMs × 100, 1, 99)。
- 服务端一旦给 1-99 的真值，立即切回 server，估算失效。

### 5.3 显示

文本结果：

~~~text
H3 t2va job b67ae709 - in_progress (est. 60%) [██████░░░░] 6m12s / ~16m
~~~

服务端真值：

~~~text
H3 t2va job b67ae709 - in_progress (58%) [██████░░░░] 6m12s / ~16m
~~~

完成：

~~~text
H3 t2va job b67ae709 - completed (100%) [██████████] 11m51s
file: ...
~~~

排队：

~~~text
H3 t2va job b67ae709 - queued, waiting 1m20s
~~~

### 5.4 配置

~~~yaml
progressMode: auto          # auto | server | estimate
estimateSecondsPerOutputSecond: 137
estimateStartupMs: 20000
estimateAfterMs: 15000
~~~

### 5.5 测试

- mock 只返回 status=in_progress、progress=0：断言超过阈值后出现 est. 条。
- mock 返回 40：断言不显示 est.，以服务端为准。
- 完成后：100%，source=completed。
- queued：不显示百分比。
- 估算速率校准：用记录里的 inference_time_s / seconds 验证。

## 6. C：图形进度条

### 6.1 架构

~~~text
工具调用
  Host：h3_generate_video / h3_check_video
    output.presentationMeta -> block.meta.h3Video
    ctx.webServer 注册 /api/h3-video/...
  Client：tool.call.toolview
    读 block.meta.h3Video -> jobId
    每 2 秒 fetch Host 路由
    渲染进度条 / 状态 / ETA / 打开文件
~~~

### 6.2 Host 侧

1. output.presentationMeta 返回：

~~~js
{
  h3Video: {
    jobId: value.job_id,
    status: value.status,
    progress: value.progress,
    source: value.progress_source,
    seconds: value.seconds,
    path: value.path,
    workspacePath: value.workspace_path
  }
}
~~~

2. 注册只读路由（需按安装版 dsh-host-webserver 的 route 类型确认字段名）：

~~~text
GET /api/h3-video/jobs/<jobId>
→ { status, progress, source, elapsedMs, etaMs, path, workspacePath, error }
~~~

- 只返回状态，不返回 prompt / API key。
- 缓存 + 2 秒限流；必要时由 Host 代查 H3 服务。
- webServer 不存在时跳过（Electron / CLI）。

### 6.3 Client 侧

- client.js 用 window.__ModuleLoader__.load 注册 tool.call.toolview，key 为三个工具名。
- 卡片从 block.meta.h3Video 拿 jobId；h3_check_video 也可从 args.job_id 拿。
- 每 2 秒 fetch Host 路由；终态/卸载时 AbortController 停止。
- 显示：状态、进度条、elapsed/ETA、实时或 est. 徽标；完成时用 openFile 打开 MP4。
- 样式只用 --dsw-alias-* token；role=progressbar + aria-valuenow。
- 路由不可用时回退为结果里的静态百分比/文本条。

### 6.4 包变更

~~~json
{
  "exports": {
    ".": "./lib/index.js",
    "./client": "./client.js",
    "./locale/*.json": "./locale/*.json",
    "./icon": "./icon.png",
    "./package.json": "./package.json"
  },
  "files": [
    "lib",
    "client.js",
    "cordis.patch.yml",
    "locale/*.json",
    "docs",
    "icon.png",
    "README.md",
    "CHANGELOG.md",
    "LICENSE"
  ],
  "dsh": {
    "bundle": { "patch": "./cordis.patch.yml" },
    "client": {
      "platform": "web",
      "immediately": true,
      "inject": ["@deepseek-ai/dsh-client-ui-tool"]
    }
  }
}
~~~

版本升到 0.2.0。

### 6.5 交互与降级

- preparing/start 阶段没有 jobId：显示不定态条 + 已用时间。
- wait=none：结果立即返回，卡片马上按 jobId 轮询。
- wait=grace：前 90-120 秒显示不定态/估算，结果返回后切实时。
- h3_check_video：args 里就有 job_id，可立即轮询。
- 完成：100%、显示时长、打开文件。
- 失败/取消：显示错误，停止轮询。
- Host 路由不可用：退回结果里的百分比；不阻塞工具。
- Electron：client bundle 不加载，仍用文本结果。

### 6.6 测试与验收

- 用 test/mock_h3.py 的 40% 假进度先验证卡片、轮询、完成态。
- 切 B 后验证实时值；切 A 后验证 est. 徽标。
- 明暗主题、390px、无横向溢出。
- 卸载/切会话后轮询停止；终态后不再请求。
- 控制台无 slot entry crashed。

## 7. 实施阶段

| 阶段 | 目标 | 产出 | 门槛 |
|---|---|---|---|
| P0 | 服务端基线 | 实际 fork 文件、启动/重启方式、/tmp 是否共享 | 服务器访问 |
| P1 | B 代码 | video_progress.py + 三处 patch | 能在服务器 apply |
| P2 | B 验证 | 4 秒任务 progress 序列 | 一次 9-10 分钟 GPU 窗口 |
| P3 | A 回退 | progressMode、估算、文本条、测试 | 无服务端依赖 |
| P4 | C 卡片 | Host 路由 + client.js + 轮询 | Web 刷新/重装 |
| P5 | 加固与归档 | 失败注入、主题、README/CHANGELOG/ARCHIVE、0.2.0 | 验收矩阵 |

P3 可以和 P1 并行；P4 可以先用 mock 验证。

## 8. 验证矩阵

| 场景 | B | A | C |
|---|---|---|---|
| 真服务、B 已部署 | progress 1-99 | 不启用 | 卡片实时条 + 实时徽标 |
| 真服务、B 未部署 | 0/100 | 15 秒后 est. | 卡片 est. 条 |
| 排队中 | queued/0 | 不显示百分比 | 显示排队 + 等待时长 |
| 完成 | 100 | 100 | 100 + 打开文件 |
| 失败/取消 | failed | failed | 错误 + 停止轮询 |
| 服务重启 | 旧 id 404 | 提示失效 | 停止轮询 + 提示 |
| 多任务 | 各自独立 | 各自独立 | 各自卡片、独立轮询 |
| 卸载卡片 | - | - | 停止轮询 |

## 9. 风险与缓解

| 风险 | 影响 | 缓解 |
|---|---|---|
| 没有服务器访问/重启权限 | B 无法落地 | 先上 A+C，B 作为可选 patch |
| fork 与 0.5.18 差异 | patch 冲突 | 以服务器实际文件为准，先 --dry-run |
| /tmp 不共享 | B1 读不到 | 挂 volume，或改 B2 |
| 写盘开销/GPU sync | 生成变慢 | 限流 1 秒；只用 CPU 的 step index |
| 完成与 99 竞争 | 卡片显示回退 | terminal 状态跳过合并；完成后再 clear |
| 估算不准 | 用户误解 | 永远标 est.；显示 elapsed/ETA；服务端有真值就切换 |
| 客户端 slot API 变动 | 卡片崩溃 | 按安装版 dsh-client-ui-tool 文档；mock 先验证 |
| 路由暴露 | 信息泄露 | 只读、只返回 id/status/progress，不返回 prompt/key |

## 10. 前置条件与待确认

- [ ] 服务器访问：SSH，或 video_api.py、denoising.py、schedule_batch.py、server_args.py 四个文件。
- [ ] 启动/重启方式：docker、systemd、启动脚本；镜像是否只读、能否重建。
- [ ] 进程布局：HTTP 与 scheduler 是否同容器、是否共享 /tmp。
- [ ] 一个 4 秒测试窗口：允许提交一次约 9-10 分钟的 GPU 任务。
- [ ] 确认 C 可以加 Web client bundle（只影响 Web，Electron 仍用文本结果）。
- [ ] 确认目标版本 0.2.0。

## 11. 决策记录

- **B1 优先于 B2**：单机同容器，文件方案改动最小；ZMQ 留作跨容器备选。
- **A 始终实现**：B 可能因权限/镜像/重启失败；A 是发布底线，也是 C 的降级数据源。
- **C 走 Host 路由**：浏览器不能直连内网 H3，也不应拿到 API key；Host 代理只读状态。
- **不把进度写进会话日志**：DSH 不允许插件随意追加新事件类型；用工具结果 meta + 客户端轮询。
- **不伪造实时进度**：服务端没有真值时明确标 est.，避免 0% 假死或虚假精确。

## 12. 预估变更文件

服务端：

- 新增 python/sglang/multimodal_gen/runtime/utils/video_progress.py
- 修改 python/sglang/multimodal_gen/runtime/pipelines_core/stages/denoising.py
- 修改 python/sglang/multimodal_gen/runtime/entrypoints/openai/video_api.py
- 可选修改 python/sglang/multimodal_gen/runtime/server_args.py

插件：

- 修改 lib/h3.js（透传 inference_time_s、completed 时间）
- 修改 lib/index.js（估算、文本条、presentationMeta、Host 路由）
- 新增 client.js（tool.call.toolview 卡片）
- 修改 package.json（dsh.client、exports、files、0.2.0）
- 修改 locale/en.json、locale/zh.json（可选 UI 文案）
- 修改 test/mock_h3.py（可切“无中间 progress”模式）
- 新增 test/progress.test.mjs
- 修改 README.md、CHANGELOG.md、ARCHIVE.md
