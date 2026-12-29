[![readme-replay — 用虚拟时钟确定性录制网页 README 动图、封面图与宣传视频](assets/banner.png)](https://demo.xunqiao.xyz/readme-replay/?lang=zh)

[在线配置器](https://demo.xunqiao.xyz/readme-replay/?lang=zh)（[GitHub Pages 海外备用](https://qiaoxun08.github.io/readme-replay/)） · [快速开始](#快速开始) · [在 CI 里防演示失效](#在-ci-里防演示失效) · [CI 示例](examples/ci-drift-check.yml) · [Agent Skill](SKILL.md) · [更多项目](https://xunqiao.xyz/projects) · [English](README.md)

用 Playwright 虚拟时钟确定性地录制网页 README 动图、封面图和可选宣传 MP4。按钮改名或 GIF 超出体积预算时，CI 直接退出码 `1` 并报出具体失效的步骤。

<!-- readme-replay:start -->
<p align="center">
  <img src="assets/demo.gif" width="760" alt="readme-replay 使用虚拟光标、点击波纹与字幕条录制 examples/demo-app.html">
</p>

<!-- Poster frame: assets/cover.png -->
<!-- readme-replay:end -->

*录制自 [examples/demo-app.html](examples/demo-app.html)：`40` 帧、`10 fps`、`155.5 KB` GIF（预算 `500 KB`），以及 `112.1 KB` H.264 MP4（片头卡由 Playwright 渲染 PNG）。*

| 录制案例 | 帧数 | GIF | 预算 | MP4 |
| --- | ---: | ---: | ---: | ---: |
| [examples/demo.replay.json](examples/demo.replay.json) | 40 | `155.5 KB` | `500 KB` | `112.1 KB` |
| `paperform-studio` v0.2.1 | 39 | `185.0 KB` | `400 KB` | — |

## 快速开始

需要 **Node.js 22+** 和 **FFmpeg**。

```bash
# 不先写配置文件，直接录任意本地开发服务或 HTML 文件
npx readme-replay http://localhost:3000 --out ./assets --click "#demo-btn"

# 或者试跑自带示例（产物写入 ./readme-replay-demo）
npx readme-replay demo --video
```

## 在 CI 里防演示失效

1. 克隆仓库并安装依赖：

```bash
git clone https://github.com/qiaoxun08/readme-replay.git
cd readme-replay
npm install
npx playwright install chromium
```

2. 生成清单、录制产物并更新 README 标记区块，然后做严格检查：

```bash
node bin/readme-replay.mjs init --out replay.json
node bin/readme-replay.mjs record replay.json --video --update-readme README.md
node bin/readme-replay.mjs check replay.json --strict
```

3. 把 [examples/demo.replay.json](examples/demo.replay.json) 副本里的 `#btn-cli` 改成 `#btn-filter-cli` 再跑 `check`：它会立刻退出码 `1`，输出 `Replay drift at step #5 (click "#btn-filter-cli"): locator.waitFor: Timeout 3000ms exceeded.`

将 [examples/ci-drift-check.yml](examples/ci-drift-check.yml) 放进 `.github/workflows/`，即可在每次 PR 自动拦下失效动图。

<details>
<summary>展开查看 CI 报错输出、封面帧和宣传视频</summary>

<p align="center">
  <img src="assets/drift-terminal.png" width="760" alt="按钮改名后触发 DRIFT_ERROR 与严格模式 PASS 对比输出">
</p>

<p align="center">
  <img src="assets/cover.png" width="680" alt="随 assets/demo.gif 一同导出的静态封面帧">
</p>

- 宣传视频（H.264 MP4，`112.1 KB`）：[assets/launch.mp4](assets/launch.mp4)。片头卡通过 Playwright 导航 `data:text/html` 渲染成 PNG，避开 Linux CI 上 FFmpeg `drawtext` 缺字体的问题。

</details>

<details>
<summary>命令、参数、支持动作与退出码</summary>

| 命令 | 用途 |
| --- | --- |
| `readme-replay <url-or-html>` | 零配置录制（`--out`、`--click`、`--caption`、`--width`、`--max-size`、`--fps`、`--video`、`--webp`、`--json`） |
| `readme-replay init --out replay.json` | 生成示例清单（拒绝覆盖已存在文件） |
| `readme-replay record <spec.json>` | 录制 GIF/封面，可选 `--video`、`--webp`、`--strict`、`--update-readme README.md`、`--json` |
| `readme-replay check <spec.json>` | 在临时目录验证所有步骤与体积预算，不修改仓库素材 |
| `readme-replay demo` | 运行自带示例到 `./readme-replay-demo`（`--out`、`--video`） |

[src/spec.mjs](src/spec.mjs) 支持的 `steps[].action`：`goto`、`waitFor`、`assertText`、`assertVisible`、`click`、`fill`、`select`、`press`、`scroll`、`setRange`、`caption`、`capture`。

`--update-readme` 仅替换 `<!-- readme-replay:start -->` 与 `<!-- readme-replay:end -->` 之间的内容。

| 退出码 | 含义 |
| ---: | --- |
| `0` | 录制或检查通过，且未超过体积预算 |
| `1` | `DRIFT_ERROR`（选择器失效或断言失败）或 `BUDGET_EXCEEDED` |
| `2` | 参数错误、文件缺失或运行异常 |

</details>

## 代码导览

| 能力 | 实现 | 测试与示例 |
| --- | --- | --- |
| 虚拟时钟录制与片头卡 | [src/recorder.mjs](src/recorder.mjs) | [tests/replay.test.mjs](tests/replay.test.mjs) |
| 光标、波纹与字幕层 | [src/cursor-overlay.mjs](src/cursor-overlay.mjs) | [examples/demo-app.html](examples/demo-app.html) |
| 体积预算 GIF/WebP/MP4 编码 | [src/encoder.mjs](src/encoder.mjs) | [examples/demo.replay.json](examples/demo.replay.json) |
| 清单校验与漂移错误 | [src/spec.mjs](src/spec.mjs) | [examples/ci-drift-check.yml](examples/ci-drift-check.yml) |
| README 标记区块更新 | [src/markdown.mjs](src/markdown.mjs) | [tests/replay.test.mjs](tests/replay.test.mjs) |

中间 PNG 帧写入系统临时目录并在退出时删除；本地静态服务 `serveDir` 仅监听 `127.0.0.1` 并拒绝根目录外路径。

运行 `npm test` 执行清单校验、漂移报错、README 区块更新和编码测试。

[架构](ARCHITECTURE.md) · [贡献指南](CONTRIBUTING.md) · [安全反馈](SECURITY.md) · [更新记录](CHANGELOG.md) · [MIT](LICENSE)

[![CI](https://github.com/qiaoxun08/readme-replay/actions/workflows/ci.yml/badge.svg)](https://github.com/qiaoxun08/readme-replay/actions/workflows/ci.yml) [![npm](https://img.shields.io/npm/v/readme-replay.svg)](https://www.npmjs.com/package/readme-replay) [![MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
