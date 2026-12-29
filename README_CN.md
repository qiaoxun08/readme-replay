# readme-replay

用 Playwright 虚拟时钟确定性地录制网页 README 动图、封面图和可选宣传 MP4。按钮改名或 GIF 超出体积预算时，CI 直接退出码 `1` 并报出具体步骤。

[English](README.md) · [CI 示例](examples/ci-drift-check.yml) · [![CI](https://github.com/qiaoxun08/readme-replay/actions/workflows/ci.yml/badge.svg)](https://github.com/qiaoxun08/readme-replay/actions/workflows/ci.yml) [![MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

<!-- readme-replay:start -->
![readme-replay](assets/demo.gif)

<!-- Poster frame: assets/cover.png -->
<!-- readme-replay:end -->

上面这张 `155.5 KB` 的动图（预算 `500 KB`）就是它自己录 [examples/demo-app.html](examples/demo-app.html) 生成的；加上 `--video` 还会生成 `112.1 KB` 的 H.264 `assets/launch.mp4`，片头卡用 Playwright 渲染 PNG，避开跨平台 `drawtext` 缺字体问题。

## 零配置直接跑

需要 **Node.js 22+** 和 **FFmpeg**。

```bash
# 不用先写配置文件，直接录任意本地页面
npx github:qiaoxun08/readme-replay http://localhost:3000 --out ./assets --click "#demo-btn"

# 或者试跑自带示例（产物写入 ./readme-replay-demo）
npx github:qiaoxun08/readme-replay demo --video
```

## 在 CI 里防演示失效

```bash
git clone https://github.com/qiaoxun08/readme-replay.git
cd readme-replay
npm install
npx playwright install chromium

node bin/readme-replay.mjs init --out replay.json
node bin/readme-replay.mjs record replay.json --video --update-readme README.md
node bin/readme-replay.mjs check replay.json --strict
```

把 `examples/demo.replay.json` 里的任意选择器改错，再跑一次 `check`：它会立刻报 `DRIFT_ERROR` 并指出是第几步失效。可直接复制 [examples/ci-drift-check.yml](examples/ci-drift-check.yml) 到你的仓库。

[录制核心](src/recorder.mjs) · [体积预算编码](src/encoder.mjs) · [清单校验](src/spec.mjs) · [光标与波纹](src/cursor-overlay.mjs) · [测试](tests/replay.test.mjs) · [Agent Skill](SKILL.md)

[更新记录](CHANGELOG.md) · [贡献指南](CONTRIBUTING.md) · [安全反馈](SECURITY.md) · [MIT](LICENSE)
