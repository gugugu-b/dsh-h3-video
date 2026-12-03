# 版本与发布

本文件定义 dsh-h3-video 的版本管理规则。目标：任意一个历史版本，都能从仓库里找回它的代码、说明和源码快照。

## 1. 三条记录，一个版本

每个版本发布时必须同时存在三样东西，缺一不可：

| 记录 | 位置 | 内容 |
|---|---|---|
| 提交 + 标签 | Git | 一个提交，加一个 annotated tag vX.Y.Z |
| 源码快照 | archive/dsh-h3-video-X.Y.Z-source.tar.gz | 该版本的完整源码，配套 archive/manifest-X.Y.Z.json 与 SHA256SUMS |
| 发布说明 | GitHub Releases / CHANGELOG.md | 该版本改了什么、怎么升级、有没有破坏性变更 |

版本号的唯一来源是 package.json 的 version。CHANGELOG.md 最上面的小节标题必须与它一致，否则 scripts/release.mjs check 会失败。

## 2. 版本号规则

采用语义化版本 X.Y.Z。0.x 阶段按下面的口径执行：

- 补丁号 Z：修 bug、补文档、改样式，不改变工具名与输出字段。
- 次版本 Y：加功能、加字段、改卡片结构。0.x 期间允许包含破坏性变更，但必须在 CHANGELOG 首行写明。
- 主版本 X：等到工具契约稳定（工具名、配置项、输出字段）再进入 1.0.0。

一个版本的判定标准：用户升级后能感知到的行为变化，就升 Y；只修错就升 Z。

## 3. 发布流程

按顺序执行，每步都可回退。

1. 改代码，在 CHANGELOG.md 顶部新增小节：

       ## 0.3.1

       - 一句话说清改了什么，以及用户要做什么。

2. 把 package.json 的 version 改成同一个号。

3. 跑测试，必须全绿：

       npm test

4. 校验一致性：

       node scripts/release.mjs check

5. 提交，然后打标签（check 通过才会打）：

       git add -A && git commit -m "fix(0.3.1): ..."
       node scripts/release.mjs tag

6. 从标签生成源码快照，并把快照一并提交：

       node scripts/release.mjs archive
       git add archive && git commit -m "chore(release): 归档 0.3.1"

7. 推送分支与标签：

       git push origin main && git push origin v0.3.1

8. 建 GitHub Release，正文直接用 CHANGELOG 段落：

       node scripts/release.mjs notes > /tmp/notes.md
       gh release create v0.3.1 --title "dsh-h3-video 0.3.1" --notes-file /tmp/notes.md

> tag 必须在 archive 之前打：archive 优先按 tag 取快照，保证快照与该版本的提交完全一致，不受工作区未提交改动影响。

## 4. 脚本说明

scripts/release.mjs 有四个子命令：

| 命令 | 作用 | 失败行为 |
|---|---|---|
| check | 校验 version / CHANGELOG / tag / 快照四者一致 | 有问题以退出码 1 结束，打印每条检查结果 |
| archive | 用 git archive 生成快照、manifest 与 SHA256SUMS；带版本号可补历史快照，例如 archive 0.1.1 | 无提交、无对应标签或快照校验不符时退出码 1 |
| tag | 先跑 check，再打 annotated tag，正文取 CHANGELOG 段落 | 标签已存在或 check 不通过则不打 |
| notes | 打印当前版本 CHANGELOG 段落，供 GitHub Release 使用 | 找不到小节返回 1 |

快照只收录发布内容：排除 archive/（归档自身）与 ARCHIVE.md（随版本更新的台账）。清单里逐文件记录字节数与 SHA-256，可用下面的命令核对：

    cd archive && shasum -a 256 -c SHA256SUMS

## 5. 版本对照

| 版本 | 主题 | 标签 |
|---|---|---|
| 0.1.1 | 原生 H3 工具，补齐 bundle 元数据 | v0.1.1 |
| 0.2.0 | 服务端进度补丁、估算回退、Web 卡片 | v0.2.0 |
| 0.2.1 | 修复工具输出非法、生成期轮询、已用时间 | v0.2.1 |
| 0.3.0 | 卡片重做、内嵌播放器、owner-only 文件路由 | v0.3.0 |
| 0.3.3 | 精简卡片、中断态、最近任务列表 | v0.3.3 |

历史版本的源码一律取自对应标签，不用工作区文件。

## 6. 回滚

回到某个版本的运行态：

    git checkout v0.2.1
    dsh plugin --profile desktop add link:$PWD

只想看某个版本的原始文件而不切换工作区：

    tar -xzf archive/dsh-h3-video-0.2.1-source.tar.gz -C /tmp

服务端补丁回滚见 README 的部署小节；插件回滚不需要动服务端。

## 7. 不要做的事

- 不要在已发布的 tag 上移动或重打标签；要修就发新补丁版本。
- 不要把未归档的版本直接发布到 GitHub Release。
- 不要手改 archive/SHA256SUMS 里的哈希；用 archive 子命令生成。
- 不要跳过 CHANGELOG：Release 正文与历史查询都依赖它。
