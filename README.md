# readme-replay

Record a web app's README GIF, poster PNG, and optional launch MP4 from a deterministic Playwright virtual clock. When a button gets renamed or the GIF grows past your byte limit, CI exits `1` and points to the exact step.

[简体中文](README_CN.md) · [CI workflow example](examples/ci-drift-check.yml) · [![CI](https://github.com/qiaoxun08/readme-replay/actions/workflows/ci.yml/badge.svg)](https://github.com/qiaoxun08/readme-replay/actions/workflows/ci.yml) [![MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

<!-- readme-replay:start -->
![readme-replay](assets/demo.gif)

<!-- Poster frame: assets/cover.png -->
<!-- readme-replay:end -->

The GIF above (`155.5 KB`, budget `500 KB`) was recorded on `examples/demo-app.html` with a virtual clock, virtual cursor, click ripple, and caption bar. Passing `--video` also builds `assets/launch.mp4` (`112.1 KB`) with a Playwright-rendered title card, avoiding missing-font errors from FFmpeg `drawtext`.

## Zero-config start

Requires **Node.js 22+** and **FFmpeg**.

```bash
# Record any local dev server or HTML file without writing a config first
npx github:qiaoxun08/readme-replay http://localhost:3000 --out ./assets --click "#demo-btn"

# Or try the bundled demo (writes to ./readme-replay-demo)
npx github:qiaoxun08/readme-replay demo --video
```

## Keep demos honest in CI

```bash
git clone https://github.com/qiaoxun08/readme-replay.git
cd readme-replay
npm install
npx playwright install chromium

node bin/readme-replay.mjs init --out replay.json
node bin/readme-replay.mjs record replay.json --video --update-readme README.md
node bin/readme-replay.mjs check replay.json --strict
```

Try breaking a selector in `examples/demo.replay.json`: `check` stops immediately with `DRIFT_ERROR`, naming the step index and missing selector. Drop [examples/ci-drift-check.yml](examples/ci-drift-check.yml) into `.github/workflows/` to run it on every pull request.

## Measured outputs

| Recording | Frames | GIF | Budget | MP4 |
| --- | :---: | :---: | :---: | :---: |
| `examples/demo.replay.json` | 40 | `155.5 KB` | `500 KB` | `112.1 KB` |
| `paperform-studio` v0.2.1 | 39 | `185.0 KB` | `400 KB` | — |

[Recorder](src/recorder.mjs) · [Budget encoder](src/encoder.mjs) · [Spec validator](src/spec.mjs) · [Cursor overlay](src/cursor-overlay.mjs) · [Tests](tests/replay.test.mjs) · [Agent Skill](SKILL.md)

[Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [MIT](LICENSE)
