# 归档记录：dsh-h3-video

本文件是本次本地归档的台账。归档对象是按 DSH 插件开发要求整理后的 bundle（0.1.1）；原始 0.1.0 的字节级快照保存在 `archive/`。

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

> SHA-256 会随文件内容变化；本表记录的是归档完成时的值。`ARCHIVE.md` 自身不在表中。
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

**未验证**：

- 插件管理器里的标题、描述、图标与详情页实际渲染（本次没有浏览器控制，且未安装到 profile）。
- 明暗主题下的图标行与 390 px 宽度下的详情页排版。
- 真实 H3 服务的端到端重跑（需要内网与 API key；0.1.0 已有一次 711 秒的实测记录）。

## 7. 安装、切换与回滚

当前 profile（`~/.dsh/profiles/desktop`）链接的仍是旧目录。切换到本归档目录时，先移除同名的旧 `dsh-h3-video`，再添加：

```bash
dsh plugin --profile desktop add link:/Users/ziyue/Documents/workspace/dsh-h3-video
```

或在桌面版 **插件** > **添加插件** 里选择本目录。装完重启并**新建会话**。

回滚：

```bash
dsh plugin --profile desktop add link:/Users/ziyue/Documents/workspace/deepseek/dsh-h3-video
```

旧目录仍在原位、未被修改，可直接切回；配置行 `h3-video` 与包名不变，profile YAML 不需要改。

## 8. 后续建议

1. 安装本目录并新建会话，确认插件行显示中文标题、描述、图标与详情图；这是本次唯一没做的验收项。
2. 需要版本历史时在归档目录 `git init`，把 `archive/` 与源码一起纳入首个提交。
3. 如果之后要发布到 npm，`files` 已排除 `archive/`、`test/` 与 `ARCHIVE.md`；发布前用 `npm pack --dry-run` 复核实际打包清单。
4. 若要做会话内播放器，需要新增 client bundle；这不属于本次归档范围。
