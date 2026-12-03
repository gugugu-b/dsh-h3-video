# 归档记录：dsh-h3-video

本文件是 dsh-h3-video 的本地归档台账。第 1–8 节记录按 DSH 插件开发要求整理后的 0.1.1 bundle；第 9 节记录 0.2.0 的进度条实现与验收；第 10 节记录 0.2.1 的卡片修复。0.1.0、0.2.0、0.2.1 的源码快照分别保存在 `archive/dsh-h3-video-0.1.0-source.tar.gz`、`archive/dsh-h3-video-0.2.0-source.tar.gz`、`archive/dsh-h3-video-0.2.1-source.tar.gz`。

## 1. 概要

| 项 | 值 |
|---|---|
| 插件名 | `dsh-h3-video` |
| 归档版本 | 0.1.1（仅打包与展示元数据；运行时代码与 0.1.0 一致） |
| 代码基线 | 0.1.0 |
| 归档日期 | 2026-12-02（Asia/Shanghai） |
| 源目录 | `/Users/ziyue/Documents/workspace/deepseek/dsh-h3-video` |
| 归档目录 | `/Users/ziyue/Documents/workspace/dsh-h3-video` |
| 源目录版本控制 | 无 `.git`，无提交历史 |
| 归档范围 | 插件源码、测试、展示资源、原始快照、校验和 |
| 不在范围 | profile 配置、模型权重、历史生成的 MP4、H3 服务端 |

## 2. 本次做了什么

1. 把原来只有 `lib/` + `test/` + 一个 patch 的项目，补齐成 DSH 能直接识别和展示的 bundle：`locale/`（中英文标题与描述）、`icon.png`、`docs/` 详情页（一张功能图 + 双语说明）。
2. `package.json` 增加 `./locale/*.json`、`./icon` 导出，并把 `files` 补全到可发布状态。
3. 重排 `README.md`，补目录结构、运行时行为、测试与归档说明；新增 `CHANGELOG.md`、`LICENSE`、`.gitignore`。
4. 对原始目录做只读复制与快照，源目录**未做任何修改**；profile **未安装、未切换**。

## 3. 变更清单

| 文件 | 变更 | 依据 |
|---|---|---|
| `package.json` | 版本 0.1.1；补 `exports` / `files` / `keywords`；保留 `dsh.bundle.patch` | bundle 需声明 patch；展示资源需可解析 |
| `locale/en.json` | 新增：英文 title / description / detail | 插件管理器读取 `meta.title`、`meta.description`、`meta.detail` |
| `locale/zh.json` | 新增：中文 title / description / detail | 用户语言为中文，需本地化回退之外的中文元数据 |
| `icon.png` | 改为：512×512 透明 PNG；MiniMax-H3-Image 生成，去白底后使用（播放三角 + 三道声波槽） | 图标需原创或可再分发，≤ 256 KiB |
| `docs/DETAIL.md` | 新增：一行英文图片引用 | 详情文档必须恰好一张图片 |
| `docs/DETAIL.zh.md` | 新增：一行中文图片引用 | 中文 locale 指向中文文档 |
| `docs/preview.svg` | 新增：640x300，无文字、无脚本、无外链 | 功能图需自包含、明暗主题可读 |
| `README.md` | 重排 | 便于安装、使用与后续维护 |
| `CHANGELOG.md` | 新增 | 记录 0.1.0 → 0.1.1 的差异 |
| `LICENSE` | 新增 MIT 文本 | `package.json` 已声明 MIT，补实体文件 |
| `.gitignore` | 新增 | 排除 `node_modules`、`.DS_Store`、日志、临时文件 |

运行时文件 `lib/index.js`、`lib/h3.js`、`cordis.patch.yml` 与测试文件均与 0.1.0 **字节级一致**，下表可核对。

## 4. 文件清单与 SHA-256

### 4.1 运行时与测试（未改）

| 文件 | SHA-256 |
|---|---|
| `cordis.patch.yml` | `fc627897d79d876f21a928470767bef2e6a533a20748298ae299ae5eed3aa3da` |
| `lib/index.js` | `08a60970f1635630b8777944a5ad4c7ad25bafaa64ad4655d5244b693ecc954a` |
| `lib/h3.js` | `9eba9e1580f1bb589d16776d5c25951608709a0e1558e9eb2ebf633b476dbceb` |
| `test/plugin.test.mjs` | `399326560a176d8e3370461a8c7d1148c82e2d5135f760c7364b12d3493d8313` |
| `test/live-run.mjs` | `669fe6b1f4a9a87125591e06ecf593fa6dba954e1aad6819614ff02286455e4d` |
| `test/mock_h3.py` | `d589df8d8d5f06e3a94f099bea684f417614b56458fc68c845b0aa51e02abd68` |

### 4.2 归档新增或改写

| 文件 | SHA-256 |
|---|---|
| `package.json` | `0c98f983186fb0ab004bbd7e0197eacfb299dc55eed949fadb04d6e53b9f3a71` |
| `README.md` | `e1f7128c6bef128c1b9d883db69192ee88542a7bbf55de7370530f5f3410bb57` |
| `CHANGELOG.md` | `649de2be192cc35a88110158c5a08c118be18afc04753e693fcbb908b126446b` |
| `LICENSE` | `8058ee5a135b576c9f2fed68d015d533001a2f1f713af1e8e8174a62ba4c6343` |
| `.gitignore` | `4ea169b02dd9ac508ae5b8650185640c4f85f897e5a1ccd232ebc0d1db817ccb` |
| `icon.png` | `99bce6d543af8fdcdcb01d15d223ca64342c34a659a016b09efcdbde5fedd783` |
| `docs/DETAIL.md` | `fcf2ad5ebdff86bf5c7dae7a8feddac5fb8c7183170147e861ae5b7010db9a0e` |
| `docs/DETAIL.zh.md` | `cc652db9afafb3019cebc5a15d3aba48705fcadeccc89393e45cdde108c5bf2b` |
| `docs/preview.svg` | `f6360c9b1198b92932aedd1e670dede4eeb21ba6afde6908400c94e51c76bd46` |
| `locale/en.json` | `1789a847a15cb53779c15bf832b19c17ebb190574a97bfd4b5490376ac7bd7e2` |
| `locale/zh.json` | `2ed20d27d4957e0c4de848ff099681fd82784c8776c633343b27b190456837e4` |

> SHA-256 会随文件内容变化；本表记录的是 0.1.1 归档完成时的值。0.2.0 的当前哈希见第 9.1 节。`ARCHIVE.md` 自身不在表中。
>
> 图标在 0.1.1 内迭代过两次：边框版和手绘 SVG 版分别保存在 `archive/icon-0.1.1-frame.svg`、`archive/icon-0.1.1-svg.svg`；当前 `icon.png` 由 MiniMax-H3-Image 生成，去白底后按原构图缩放到 512×512。
>
> 生成源图：`dsh-image-gen/image-ebb5eecd.png`（1024×1024，3,147,060 B，SHA-256 `ebb5eecd6fe19bcda9e143a23c67e33b2c11d16bc6882668ede2589dd75c72f7`），只在本地保留，不随包发布。

## 5. 原始快照

| 项 | 值 |
|---|---|
| 快照文件 | `archive/dsh-h3-video-0.1.0-source.tar.gz` |
| 大小 | 14,704 B |
| SHA-256 | `cf7120907ecc0ea85e7ac5a4f4f03b4c5b0ba3bca36f7c63d540abc344d8a04b` |
| 内容 | 0.1.0 的 8 个源文件（已排除 `.DS_Store`） |
| 清单 | `archive/manifest.json`（逐文件大小与 SHA-256） |
| 校验文件 | `archive/SHA256SUMS` |

验证方式：

```bash
cd archive && shasum -a 256 -c SHA256SUMS
tar -xzf dsh-h3-video-0.1.0-source.tar.gz -C /tmp/h3-check
```

本次已实际解包并逐文件比对，8/8 与清单一致。

另存两版图标：`archive/icon-0.1.1-frame.svg`（506 B）与 `archive/icon-0.1.1-svg.svg`（1,064 B），均纳入 `SHA256SUMS`。

## 6. 验证记录

| 检查 | 结果 |
|---|---|
| `node --check lib/index.js lib/h3.js test/plugin.test.mjs` | 通过 |
| JSON 解析（package.json、两个 locale、manifest） | 通过 |
| PNG 解析 | `icon.png` 512x512 / 37,579 B；RGBA，四角 alpha=0，半透明边白像素占比 0.2% |
| 详情图 SVG | `docs/preview.svg` 640x300 / 3,461 B |
| 详情图 SVG 禁用元素 | 无 `script`、`style`、`image`、`text`、`foreignObject`、动画、事件属性 |
| 详情文档 | 中英文各 1 行、各 1 张图，引用的 `preview.svg` 存在 |
| 图标大小限制 | 37,579 B < 256 KiB |
| npm 打包清单 | `npm pack --dry-run`：13 个文件；`archive/`、`test/`、`ARCHIVE.md` 未被打包 |
| 功能测试 | `node --test test/`：3 通过 / 0 失败（t2va、fl2va、取消与续查），约 5.7 s |
| 运行时代码一致性 | 6/6 与 0.1.0 的 SHA-256 相同 |
| 快照完整性 | 解包后 8/8 与 `manifest.json` 相同 |

**未验证（0.1.1 当时）**：

- 插件管理器里的标题、描述、图标与详情页实际渲染（本次没有浏览器控制，且未安装到 profile）。
- 明暗主题下的图标行与 390 px 宽度下的详情页排版。
- 真实 H3 服务的端到端重跑（需要内网与 API key；0.1.0 已有一次 711 秒的实测记录）。

## 7. 安装、切换与回滚

0.1.1 时 profile（`~/.dsh/profiles/desktop`）链接的仍是旧目录。切换到本归档目录的做法是：先移除同名的旧 `dsh-h3-video`，再添加：

```bash
dsh plugin --profile desktop add link:/Users/ziyue/Documents/workspace/dsh-h3-video
```

或在桌面版 **插件** > **添加插件** 里选择本目录。装完重启并**新建会话**。

回滚：

```bash
dsh plugin --profile desktop add link:/Users/ziyue/Documents/workspace/deepseek/dsh-h3-video
```

旧目录仍在原位、未被修改，可直接切回；配置行 `h3-video` 与包名不变，profile YAML 不需要改。

0.2.0 已按此切换，当前 profile 的 `node_modules/dsh-h3-video` 指向本目录。

## 8. 后续建议

1. 安装本目录并新建会话，确认插件行显示中文标题、描述、图标与详情图；这是本次唯一没做的验收项。
2. 需要版本历史时在归档目录 `git init`，把 `archive/` 与源码一起纳入首个提交。
3. 如果之后要发布到 npm，`files` 已排除 `archive/`、`test/` 与 `ARCHIVE.md`；发布前用 `npm pack --dry-run` 复核实际打包清单。
4. 若要做会话内播放器，需要新增 client bundle；这不属于本次归档范围。

> 0.2.0 已补做第 1 项，并新增了用于进度卡片的 client bundle；见第 9 节。


## 9. 0.2.0 进度条实现与验收

| 项 | 值 |
|---|---|
| 版本 | 0.2.0 |
| 状态 | 已实现并验收（2026-12-02） |
| 变更 | B 服务端真进度补丁；A 估算回退；C Web 进度卡片 |
| 测试 | `node --test test/`：7/7 通过 |
| 服务端验收 | 不同百分比 2 → 49；推理耗时 564.99s → 563.56s（+0.25%）；终态 100 |
| 偏差 | 计划中的“相邻进度变化 ≤ 5 秒”未达到；实测中位 10.05s、最大 16.07s，见 9.3 |
| 打包 | `npm pack --dry-run`：16 个文件（新增 `client.js`、`lib/progress.js`、`server-patch/`） |
| 源码快照 | `archive/dsh-h3-video-0.2.0-source.tar.gz`，78,943 B |
| 逐文件清单 | `archive/manifest-0.2.0.json`（22 个文件） |
| Git | 提交 `f809e1e`，标签 `v0.2.0` |

### 9.1 0.2.0 文件哈希

| 文件 | 字节 | SHA-256 |
|---|---:|---|
| `package.json` | 1,055 | `04019c6f5fcee4f4216a8c12ca48571b53c47343865f24c2e5e1fe9b1d4c0338` |
| `README.md` | 9,241 | `06e244791455750866e038e0d9d28d87dd3871ab2370b26a3db39aba69a280b4` |
| `CHANGELOG.md` | 1,447 | `8262837fd86ac1f8dc2924c6c764d37b21854c9ed5262f96f4cce0f0321b7608` |
| `cordis.patch.yml` | 523 | `8cdf9c319055d3ad4bd6d3dc5e168d3aa5ceedfc7ed6295ac81f89d17dd43564` |
| `lib/index.js` | 20,724 | `84929a0c76e705262c7b80519150debb954618f2053fecda8477168c1bcccaf3` |
| `lib/h3.js` | 8,676 | `8271d614a7365b1867475a6bc88822842d52f21cc47b033f3b903b1b4d379fe1` |
| `lib/progress.js` | 4,062 | `aa4fa5bb214855a337201399c2427c5023e16dee457619a8c21b837128f78814` |
| `client.js` | 8,007 | `781812fa77769007341fa021ed59674dcd9934a3ed37be415d317c355b567c75` |
| `locale/en.json` | 555 | `51e1adfff32f30e4501a99298231ab86743d8b953631b69678de7428e7df3f6f` |
| `locale/zh.json` | 551 | `17e7d77b2bfd6fda1b50fbfa74e6009eb34da5d85b9ee9d4b8091ee383b169aa` |
| `test/progress.test.mjs` | 7,008 | `befe22bbbfee13fac2f4a0462f28b0b7d7275f458a32234ab991c308945c8cda` |
| `test/mock_h3.py` | 6,983 | `dbc82214d496b689cb5fcca88cfc58c2a44e043b84e8e40203a2d3ddcef79217` |
| `server-patch/sglang-0.5.18-video-progress.patch` | 9,857 | `4549723f23c4cd6739cdafbd9407f077347ed342234af1a1b5660e8eee553d09` |
| `icon.png` | 37,579 | `99bce6d543af8fdcdcb01d15d223ca64342c34a659a016b09efcdbde5fedd783` |
| `test/plugin.test.mjs` | 4,495 | `399326560a176d8e3370461a8c7d1148c82e2d5135f760c7364b12d3493d8313` |

> 第 4 节的哈希对应 0.1.1 当时的内容；本节是 0.2.0 当前内容。快照排除了 `archive/`、`dsh-image-gen/`、`ARCHIVE.md`、`.git/` 和临时文件。

### 9.2 快照与校验

| 项 | 值 |
|---|---|
| 快照 | `archive/dsh-h3-video-0.2.0-source.tar.gz` |
| 大小 | 78,943 B |
| SHA-256 | `5099dd66354f348a2a184a575d20a1ae8c4465a0b60bab4add17eeba2342525a` |
| 内容 | 22 个文件：源码、`client.js`、测试、`server-patch/`、docs、locale、图标、README / CHANGELOG / LICENSE、`PROGRESS_PLAN.md` |
| 清单 | `archive/manifest-0.2.0.json`（SHA-256 `33f3fb9f67718ca082fad5e672aae9160765d28ac8618b721e04489b6f32ba45`） |
| 校验 | `cd archive && shasum -a 256 -c SHA256SUMS` |

### 9.3 验收记录

2026-12-02 在后四卡 MiniMax-H3 INT8 服务上应用了 [SGLang 进度补丁](server-patch/sglang-0.5.18-video-progress.patch)。网关为 12010，容器内引擎为 12011。两次验收请求均为 t2va、4 秒目标时长、768 短边、16:9、50 步和相同种子。

| 项目 | 基线 | 补丁后 |
| --- | ---: | ---: |
| 服务端推理时间 | 564.99 秒 | 563.56 秒 |
| 接口观察到的不同百分比 | 2 | 49 |
| 终态 | completed / 100% | completed / 100% |

补丁后的数值单调不降。相邻真实进度变化的间隔中位数为 10.05 秒，最大为 16.07 秒。计划中的 5 秒间隔未达到。推理耗时相差 0.25%，在 2% 验收范围内。

测试中将单个任务的进度 JSON 写坏，接口和 `h3_check_video` 保留了已确认的 29%，随后继续更新至 100%。完成时进度目录已清理。输出经 ffprobe 核对为 1344×768、H.264 视频和 AAC 双声道音频。

容器上的原始文件保存在 `/data/wangzy/10m_task/Minimax-H3/server-patch/original-20261202-145312`。回滚命令见 [README.md](README.md#部署-sglang-真实进度)。

插件通过 7 项 Node 测试。用本机 DSH Web 和 mock H3 复验了实时和估算卡片、390 px 下的明暗主题、完成态与 MP4 文件路径。切换会话及到达终态后均停止轮询。匿名请求返回 401，已认证浏览器能读取任务状态。

## 10. 0.2.1 卡片修复

| 项 | 值 |
|---|---|
| 版本 | 0.2.1 |
| 日期 | 2026-12-02 |
| 问题 | `h3_generate_video` 返回含 `undefined` 字段，DSH lossless JSON 校验报 `invalid output`，工具卡片不渲染 |
| 修复 | `valueOf` 过滤 undefined/非有限数；`progressSnapshot` 归一化 NaN/Infinity；生成执行期用 `exec.callId` + `?callId=` 轮询；已用时间从 `createdAt` 起算；逐工具注册 slot |
| 测试 | `node --test test/`：8/8 |
| 真实任务 | 大阪 4 秒 t2va：69% 时输出 lossless，文本 `(69%) [██████░░░░] 7m46s · ~3m45s left` |
| 打包 | `npm pack --dry-run`：16 个文件 |
| 快照 | `archive/dsh-h3-video-0.2.1-source.tar.gz`，80,541 B，SHA-256 `d8c1b827c0e3c09fe08117e62dfa3bc63574181212a8bc4ff0f7c3d5f520a527` |
| 清单 | `archive/manifest-0.2.1.json`（22 个文件，SHA-256 `b69acbcfa7360df64ee0fb22973dd5cab45c15a0bedd54b7f87f2ae212b27447`） |
| Git | 提交 `f2bcee7`，标签 `v0.2.1` |

### 10.1 0.2.1 文件哈希

| 文件 | 字节 | SHA-256 |
|---|---:|---|
| `package.json` | 1,055 | `ec41f3b63a37b6feb8dcb09503eab30ac5a629139921d245ff4808c8b257617b` |
| `README.md` | 9,692 | `b24193c2c00e52b822e11ce5db91a0c714ccfb7da0567d3224dcb0b527030e61` |
| `CHANGELOG.md` | 2,427 | `fa4fca718ce8a6711abbb3c1206d1a177e00d23702528159a1b036388ebd30bd` |
| `PROGRESS_PLAN.md` | 23,576 | `f0bce440390017237ab6f6264cc97a9e5cf41b5bba17d07a38b9c9c059485629` |
| `lib/index.js` | 21,345 | `ee398c42d5ab9ac8a2be6def2ad58fb4670ada62632d56cd1e0ea1446ce2a2dc` |
| `lib/progress.js` | 5,274 | `129412cf331b46273ccfd1c0ebd21aabb9a91717dffb8b7698d6f6480627c412` |
| `client.js` | 8,217 | `9b986ad2fd539c2757634ad3239e396820b7d0f14c0e0a20503855862e44c716` |
| `test/plugin.test.mjs` | 4,849 | `bd732e2722179cc9f2671a918b0abf89898f2a2584fb44ac05e2248bff52ec06` |
| `test/progress.test.mjs` | 8,092 | `668543c16944ba2776f6885dc825a8d6b90f87259e6609d8acead390a899aff0` |
| `lib/h3.js` | 8,676 | `8271d614a7365b1867475a6bc88822842d52f21cc47b033f3b903b1b4d379fe1` |
| `server-patch/sglang-0.5.18-video-progress.patch` | 9,857 | `4549723f23c4cd6739cdafbd9407f077347ed342234af1a1b5660e8eee553d09` |
| `icon.png` | 37,579 | `99bce6d543af8fdcdcb01d15d223ca64342c34a659a016b09efcdbde5fedd783` |

> 第 9.1 节是 0.2.0 的哈希；本节只列 0.2.1 变更/关键文件。快照排除了 `archive/`、`dsh-image-gen/`、`videos/`、`ARCHIVE.md`、`.git/` 和临时文件。

### 10.2 让卡片显示

1. Host 代码更新后重启 DSH（或重新加载 profile）。
2. 刷新 Web 页面并新建会话；client bundle 是 Web-only。
3. 已经失败的旧调用不会补卡片：用 `h3_check_video` 重查同一 job id，或重新发起生成。
4. 新生成在 `POST /v1/videos` 返回后几秒开始显示；默认 `wait="grace"` 不再等 90–120 秒。

## 11. 0.3.0 卡片重做与版本管理

| 项 | 值 |
|---|---|
| 版本 | 0.3.0 |
| 日期 | 2026-12-02 |
| 状态 | 已实现、已测试、已归档 |
| 变更 | 工具卡片重做（六态、渐变百分比、chips）；内嵌 MP4 播放器；owner-only `GET /api/h3-video/file`（Range / HEAD / 416）；输出增加 `task` / `aspect_ratio` / `size_bytes` |
| 测试 | `node --test test/`：8/8 |
| 打包 | `npm pack --dry-run`：16 个文件（`client.js` 体积增长，文件数不变） |
| 真实任务 | 大阪 4 秒 t2va（0.2.1 记录）；0.3.0 以 mock H3 与本机 DSH Web 复验卡片与播放器 |
| 快照 | `archive/dsh-h3-video-0.3.0-source.tar.gz`，84,361 B，SHA-256 `f33b7acc61990c57d45b1634ceea4cf8563c437e34e6d7f4b74bfcd39c4a53f9` |
| 清单 | `archive/manifest-0.3.0.json`（22 个文件） |
| Git | 提交 `65a55d7`，标签 `v0.3.0` |

### 11.1 0.3.0 关键文件哈希

| 文件 | 字节 | SHA-256 |
|---|---:|---|
| `.gitignore` | 153 | `6281d26c1b9eeb00c8100d37525b13a25008bb71123ab69f36892e89bb9c09d4` |
| `CHANGELOG.md` | 3,239 | `7192696a2ddff1308ea06fc0d58ed45ef0e23b9751bbdcebf31d241b5dd93657` |
| `client.js` | 24,751 | `823e707a5a1200188fab5e2b31ca5bd531ba836821b3cb10512f69b7dd463009` |
| `lib/index.js` | 24,480 | `b8de0b342fcd3000287f4ea51a8fc67b40153b2173f6750f8151d76ce1b3b509` |
| `lib/progress.js` | 5,274 | `129412cf331b46273ccfd1c0ebd21aabb9a91717dffb8b7698d6f6480627c412` |
| `locale/en.json` | 580 | `a2e92cee0fd11c3815605c51ad3dfb441ab1f00cf8d37335e49955ace249d452` |
| `locale/zh.json` | 584 | `0d9f56a5bff368603a6857fd93c27f95598bdf0e00dbee7be75a0acb93790186` |
| `package.json` | 1,055 | `04d699d2e462fcb4c61b44f23f39275e9dba84cd6cca5559378d17609c732829` |
| `README.md` | 10,210 | `52d61f954442530772166fffdcc0131beb89c9177c50471a7a24a3450f460921` |
| `test/progress.test.mjs` | 9,361 | `b2c13b9bfb481407843422e4f73151ec69ab49f982a30a9571c1f8485d3741ff` |

> 完整 22 条见 `archive/manifest-0.3.0.json`。快照由 `node scripts/release.mjs archive` 从标签生成，排除了 `archive/` 与 `ARCHIVE.md`。

### 11.2 版本管理落地

- 0.1.1 → 0.3.0 的历史按版本重建为四个提交，每个版本一个 annotated tag：`v0.1.1` `v0.2.0` `v0.2.1` `v0.3.0`。0.2.0 / 0.2.1 提交的内容取自当时归档的快照，逐文件哈希与 `manifest-0.2.0.json` / `manifest-0.2.1.json` 完全一致。
- 新增 `scripts/release.mjs`：`check`（版本/日志/标签/快照一致性）、`archive`（生成快照与清单）、`tag`、`notes`（导出发布说明）。
- 新增 `docs/RELEASING.md`：版本号规则、八步发布流程、回滚方式。
- 新增 `.github/workflows/test.yml`：main 分支与标签推送时在 Node 22 上跑 `npm test`。
- GitHub 上每个版本一个 Release，正文取自 CHANGELOG 对应小节，并附该版本的源码快照。
- 0.1.1 原先只有 0.1.0 基线快照，本次用 `node scripts/release.mjs archive 0.1.1` 从标签补齐：`archive/dsh-h3-video-0.1.1-source.tar.gz`，56,908 B，17 个文件，清单 `archive/manifest-0.1.1.json`。至此 0.1.1 → 0.3.0 四个版本各有一份与标签逐字节对应的快照。


## 12. 0.3.1 – 0.3.3 卡片交互修复

| 项 | 值 |
|---|---|
| 版本 | 0.3.3（0.3.1 / 0.3.2 是同日迭代，未单独发版） |
| 日期 | 2026-12-03 |
| 状态 | 已实现、已测试、已归档 |
| 变更 | 精简卡片与去重；`aborted` 中断态；无 `job_id` 的「最近任务」列表卡片 |
| 测试 | `node --test test/plugin.test.mjs test/progress.test.mjs`：8/8 |
| 打包 | `npm pack --dry-run`：17 个文件（比 0.3.0 多 `docs/RELEASING.md`） |
| 快照 | `archive/dsh-h3-video-0.3.3-source.tar.gz`，94,292 B，25 个文件，SHA-256 `ab791fc8c0992bc7cf7d8f55d9d96bbcc4d672aea317c926a2f1f70143b7aa8d` |
| 清单 | `archive/manifest-0.3.3.json` |
| Git | 提交 `cb093da`，标签 `v0.3.3` |

### 12.1 0.3.3 关键文件哈希

| 文件 | 字节 | SHA-256 |
|---|---:|---|
| `.github/workflows/test.yml` | 314 | `0dbd642d37f2fa10f516356713b73ab25b8bb5b6b1d57ec0c8806de92024ba32` |
| `CHANGELOG.md` | 4,433 | `59de978cff953118ac97248a0906487f4156d88e9e0cb2880f27879e19a96596` |
| `client.js` | 34,324 | `2433ebce1931e47c259f0b82debefe3874a82f2e9ef03013f4536f6d66decd55` |
| `lib/index.js` | 24,827 | `494795e2412527f7bc851f62c69ccbdb85b82a5edeecbadc48d34974057825e5` |
| `package.json` | 1,093 | `814a0c6f9e18be6c785ac78f7b71f10c1e885b4d7d10f146359be70a5a90b6a3` |
| `README.md` | 11,857 | `64662eaa18cf44be4b380b2d5223b4f6b2f326efda6c1224b1c1b4e3c1cf5791` |
| `scripts/release.mjs` | 9,459 | `dedb72004ce5f01e53f90be94a0c6f6f078a4af2782e6403d67cb123715cdbc2` |
| `test/progress.test.mjs` | 9,715 | `b9650417218d7b85e202d453e654915827561bd0cabd5b6d34de318ddb50e79f` |

> 完整 25 条见 `archive/manifest-0.3.3.json`。比 0.3.0 多出三份工程文件：`.github/workflows/test.yml`、`docs/RELEASING.md`、`scripts/release.mjs`。

### 12.2 为什么 0.3.1 / 0.3.2 没有标签

两个版本是 12 月 3 日的连续迭代，只存在于工作区，没有各自的归档快照。按本项目的约定（历史版本一律取自标签，标签内容必须与归档快照逐字节一致），不给无法复原的中间态打标签。两者的改动全部包含在 `v0.3.3` 里，逐条记在 CHANGELOG 的 0.3.1 与 0.3.2 小节。
