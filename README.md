[![readme-replay — Virtual-clock Playwright demos, byte budgets and CI drift gates](assets/banner.png)](https://demo.xunqiao.xyz/readme-replay/?lang=en)

[Interactive studio](https://demo.xunqiao.xyz/readme-replay/?lang=en) ([GitHub Pages overseas backup](https://qiaoxun08.github.io/readme-replay/)) · [Quick start](#quick-start) · [CI drift gate](#keep-demos-honest-in-ci) · [CI workflow](examples/ci-drift-check.yml) · [Agent Skill](SKILL.md) · [All projects](https://xunqiao.xyz/projects) · [简体中文](README_CN.md)

Record a web app's README GIF, poster PNG, and optional launch MP4 from a deterministic Playwright virtual clock. When a button gets renamed or the GIF exceeds your byte budget, CI exits `1` and names the exact step that drifted.

<!-- readme-replay:start -->
<p align="center">
  <img src="assets/demo.gif" width="760" alt="readme-replay recording examples/demo-app.html with virtual cursor, click ripple, and caption bar">
</p>

<!-- Poster frame: assets/cover.png -->
<!-- readme-replay:end -->

*Recorded on [examples/demo-app.html](examples/demo-app.html): `40` frames at `10 fps`, `155.5 KB` GIF (`500 KB` budget), `112.1 KB` H.264 MP4 with a Playwright-rendered title card.*

| Recording | Frames | GIF | Budget | MP4 |
| --- | ---: | ---: | ---: | ---: |
| [examples/demo.replay.json](examples/demo.replay.json) | 40 | `155.5 KB` | `500 KB` | `112.1 KB` |
| `paperform-studio` v0.2.1 | 39 | `185.0 KB` | `400 KB` | — |

## Quick start

Requires **Node.js 22+** and **FFmpeg**.

```bash
# Record any local dev server or HTML file without writing a config first
npx readme-replay http://localhost:3000 --out ./assets --click "#demo-btn"

# Or run the bundled demo (writes demo.gif, cover.png, and launch.mp4 to ./readme-replay-demo)
npx readme-replay demo --video
```

## Keep demos honest in CI

1. Clone and install dependencies once:

```bash
git clone https://github.com/qiaoxun08/readme-replay.git
cd readme-replay
npm install
npx playwright install chromium
```

2. Scaffold a replay spec, record assets into your README block, and run strict verification:

```bash
node bin/readme-replay.mjs init --out replay.json
node bin/readme-replay.mjs record replay.json --video --update-readme README.md
node bin/readme-replay.mjs check replay.json --strict
```

3. Rename a selector in a copy of [examples/demo.replay.json](examples/demo.replay.json) (for example `#btn-cli` to `#btn-filter-cli`) and run `check`: it exits `1` with `Replay drift at step #5 (click "#btn-filter-cli"): locator.waitFor: Timeout 3000ms exceeded.`

Drop [examples/ci-drift-check.yml](examples/ci-drift-check.yml) into `.github/workflows/` to enforce this on every pull request.

<details>
<summary>See the CI drift output, poster frame, and launch video</summary>

<p align="center">
  <img src="assets/drift-terminal.png" width="760" alt="CI drift failure on renamed selector compared against strict pass output">
</p>

<p align="center">
  <img src="assets/cover.png" width="680" alt="Poster frame exported alongside assets/demo.gif">
</p>

- Launch video (H.264 MP4, `112.1 KB`): [assets/launch.mp4](assets/launch.mp4). Title cards are rendered as PNGs in Playwright via `data:text/html` navigation, avoiding missing-font errors from FFmpeg `drawtext` on Linux CI.

</details>

<details>
<summary>Commands, flags, step actions, and exit codes</summary>

| Command | Purpose |
| --- | --- |
| `readme-replay <url-or-html>` | Zero-config capture (`--out`, `--click`, `--caption`, `--width`, `--max-size`, `--fps`, `--video`, `--webp`, `--json`) |
| `readme-replay init --out replay.json` | Create a starter replay spec (refuses to overwrite existing files) |
| `readme-replay record <spec.json>` | Record GIF/poster plus optional `--video`, `--webp`, `--strict`, `--update-readme README.md`, `--json` |
| `readme-replay check <spec.json>` | Verify every step and budget in a temp directory without modifying repo assets |
| `readme-replay demo` | Run the bundled example into `./readme-replay-demo` (`--out`, `--video`) |

Supported `steps[].action` values in [src/spec.mjs](src/spec.mjs): `goto`, `waitFor`, `assertText`, `assertVisible`, `click`, `fill`, `select`, `press`, `scroll`, `setRange`, `caption`, `capture`.

`--update-readme` replaces only the region between `<!-- readme-replay:start -->` and `<!-- readme-replay:end -->`.

| Exit code | Meaning |
| ---: | --- |
| `0` | Recording or check passed within byte budget |
| `1` | `DRIFT_ERROR` (missing selector / failed assertion) or `BUDGET_EXCEEDED` |
| `2` | Invalid arguments, missing file, or runtime error |

</details>

## Code map

| Capability | Implementation | Tests / Examples |
| --- | --- | --- |
| Virtual-clock recorder & title card | [src/recorder.mjs](src/recorder.mjs) | [tests/replay.test.mjs](tests/replay.test.mjs) |
| Cursor, ripple & caption overlay | [src/cursor-overlay.mjs](src/cursor-overlay.mjs) | [examples/demo-app.html](examples/demo-app.html) |
| Budget-aware GIF/WebP/MP4 encoder | [src/encoder.mjs](src/encoder.mjs) | [examples/demo.replay.json](examples/demo.replay.json) |
| Spec validation & drift errors | [src/spec.mjs](src/spec.mjs) | [examples/ci-drift-check.yml](examples/ci-drift-check.yml) |
| Scoped README block updater | [src/markdown.mjs](src/markdown.mjs) | [tests/replay.test.mjs](tests/replay.test.mjs) |

Intermediate PNG frames live in an OS temp directory and are removed on exit. Local `serveDir` binds only to `127.0.0.1` and rejects path traversal outside the configured root.

Run `npm test` to verify spec validation, drift errors, README block updates, and encoding checks.

[Architecture](ARCHITECTURE.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md) · [MIT](LICENSE)

[![CI](https://github.com/qiaoxun08/readme-replay/actions/workflows/ci.yml/badge.svg)](https://github.com/qiaoxun08/readme-replay/actions/workflows/ci.yml) [![npm](https://img.shields.io/npm/v/readme-replay.svg)](https://www.npmjs.com/package/readme-replay) [![MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
