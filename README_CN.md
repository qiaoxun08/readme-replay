# readme-replay

[English](README.md) · [快速上手](#快速上手) · [Agent Skill](SKILL.md) · [![CI](https://github.com/qiaoxun08/readme-replay/actions/workflows/ci.yml/badge.svg)](https://github.com/qiaoxun08/readme-replay/actions/workflows/ci.yml) [![MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE) ![Node 22+](https://img.shields.io/badge/Node-%3E%3D22-339933.svg)

<!-- readme-replay:start -->
![readme-replay](assets/demo.gif)

<!-- Poster frame: assets/cover.png -->
<!-- readme-replay:end -->

**别再手动录屏压 GIF 了，也别再忍受 CI 机器掉帧。**

`readme-replay` 可以理解为 **「网页版 Charm VHS」**：用一份 `replay.json` 清单驱动 Playwright 虚拟时钟（`page.clock.install`）逐帧录屏，自动叠加流畅光标、点击波纹和底部字幕，用 FFmpeg 调色板阶梯强制压在体积预算内，还能顺手产出一份带片头卡的 H.264 宣传 MP4（Playwright 渲染 PNG 片头，彻底避开不同系统 `drawtext` 缺字体坑）。

## 为什么不直接用 OBS / `recordVideo` / Charm VHS？

| 能力 | OBS / QuickTime | Playwright `recordVideo` | Charm VHS | **readme-replay** |
| --- | :---: | :---: | :---: | :---: |
| 网页应用录制 | 手动 | 真实时间（CI 易掉帧） | 仅限终端 | **虚拟时钟（零掉帧）** |
| 硬体积预算 + 自动压缩 | 手动 | 无 | 无 | **内置调色板阶梯 + `--strict`** |
| CI 流程漂移门禁 | 无 | 需另写测试 | 无 | **内置（`DRIFT_ERROR`，退出码 1）** |
| 带片头卡宣传 MP4 | 手动剪辑 | 无 | 无 | **`--video`（H.264 `+faststart`）** |
| 虚拟光标 / 点击波纹 / 字幕 | 手动 | 无 | 不适用 | **内置** |

## 实测产物体积

| 录制对象 | 帧数 | GIF | 预算 | 宣传 MP4 |
| --- | :---: | :---: | :---: | :---: |
| `readme-replay` 自录示例 | 40 | **155.5 KB** | 500 KB | **112.1 KB** |
| `paperform-studio` v0.2.0 交互校对 | 39 | **123.3 KB** | 400 KB | — |

## 快速上手

需要 **Node.js 22+** 和 **FFmpeg**。

```bash
# 直接从 GitHub 运行
npx github:qiaoxun08/readme-replay demo --video

# 或克隆到本地使用
git clone https://github.com/qiaoxun08/readme-replay.git
cd readme-replay
npm install
npx playwright install chromium

# 录制内置示例（GIF + 封面 PNG + 宣传 MP4）
node bin/readme-replay.mjs demo --video

# 为自己的项目生成清单
node bin/readme-replay.mjs init --out replay.json

# 录制并自动更新 README 占位块
node bin/readme-replay.mjs record replay.json --video --update-readme README.md

# 在 CI 中运行漂移与体积检查（不污染仓库文件）
node bin/readme-replay.mjs check replay.json --strict
```

CI 工作流示例见 [examples/ci-drift-check.yml](examples/ci-drift-check.yml)，Agent 调用指引见 [SKILL.md](SKILL.md)。

## 测试

```bash
npm test
```

## 许可

MIT © 2026 qiaoxun08
