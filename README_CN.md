# readme-replay

[English](README.md)

<!-- readme-replay:start -->
![readme-replay](assets/demo.gif)

<!-- Poster frame: assets/cover.png -->
<!-- readme-replay:end -->

**别再手动录屏压 GIF 了，也别再忍受 CI 机器掉帧。**

`readme-replay` 是一个 **Playwright 虚拟时钟确定性录屏 + FFmpeg 自动体积预算 + 可选发布短视频 MP4 生成器**。只需一份 `replay.json` 清单，一条命令就能自动操作网页、画出流畅光标与点击波纹、生成不超体积的 README GIF 与封面图，还能顺手产出一份带片头卡的宣传 MP4（使用 Playwright 渲染片头 PNG，彻底避开不同系统 FFmpeg `drawtext` 缺字体坑）。

## 核心差异化

- **虚拟时钟零掉帧（`page.clock.install`）** — 无论在你本机还是 2 核 GitHub Actions 上，每帧时间戳完全一致。
- **硬体积预算 + 自动压缩阶梯** — 设定 `"maxBytes": "500KB"`，自动在 Lanczos 缩放 + Bayer 调色板阶梯内压到预算以内；加 `--strict` 超限直接报错。
- **CI 流程漂移门禁** — 按钮改名、文案变化导致 `assertVisible` / `assertText` 失败时，精确报出步骤编号与选择器并返回退出码 `1`。
- **一键附带宣传 MP4（`--video`）** — 输出 H.264 `yuv420p` (`+faststart`)，直接拿去发 V2EX / X / 小红书 / B站。
- **内置虚拟光标、点击波纹与字幕条** — 小尺寸 GIF 里也能一眼看懂交互。
- **自带 Agent Skill** — 见 [SKILL.md](SKILL.md)。

## 快速上手

```bash
npm install
# 需要本机安装 FFmpeg

# 录制内置示例（GIF + 封面 PNG + 宣传 MP4）
node bin/readme-replay.mjs demo --video

# 为自己的项目生成清单
node bin/readme-replay.mjs init --out replay.json

# 录制并自动更新 README 占位块
node bin/readme-replay.mjs record replay.json --video --update-readme README.md

# 在 CI 中运行漂移与体积检查（不污染仓库文件）
node bin/readme-replay.mjs check replay.json --strict
```

## 测试

```bash
npm test
```

## 许可

MIT © 2026 qiaoxun08
