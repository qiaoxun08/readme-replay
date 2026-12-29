# readme-replay

[中文说明](README_CN.md) · [Quick Start](#quick-start) · [Agent Skill](SKILL.md) · [![CI](https://github.com/qiaoxun08/readme-replay/actions/workflows/ci.yml/badge.svg)](https://github.com/qiaoxun08/readme-replay/actions/workflows/ci.yml) [![MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE) ![Node 22+](https://img.shields.io/badge/Node-%3E%3D22-339933.svg)

<!-- readme-replay:start -->
![readme-replay](assets/demo.gif)

<!-- Poster frame: assets/cover.png -->
<!-- readme-replay:end -->

**Stop screen-recording your README GIFs by hand — and stop letting slow CI runners drop frames.**

`readme-replay` is a deterministic **Playwright virtual-clock demo recorder + FFmpeg byte-budget optimizer + optional launch MP4 generator**. Think of it as **Charm VHS for web apps**: drive your UI from a `replay.json` manifest, add a smooth virtual cursor & click ripple, fail CI if a button gets renamed or the GIF blows past your byte budget, and update `README.md` markers automatically.

The GIF above was recorded by `readme-replay` on its own demo app (`examples/demo.replay.json`), alongside a ready-to-share `assets/launch.mp4` with a Playwright-rendered title card (zero FFmpeg `drawtext` font failures on Linux/macOS CI).

## Why not OBS, Playwright `recordVideo`, or Charm VHS?

| Feature | OBS / QuickTime | Playwright `recordVideo` | Charm VHS | **readme-replay** |
| --- | :---: | :---: | :---: | :---: |
| Web app UI recording | Manual | Real-time (drops frames on CI) | Terminal only | **Virtual clock (0 dropped frames)** |
| Hard GIF byte budget + auto-fit | Manual | No | No | **Built-in palette ladder + `--strict`** |
| CI drift gate (`assertText` / selector) | No | Separate test | No | **Built-in (`DRIFT_ERROR`, exit 1)** |
| Launch MP4 with portable title card | Manual edit | No | No | **`--video` (Playwright PNG → H.264)** |
| Virtual cursor, click ripple & caption | Manual | No | N/A | **Built-in** |

## Real measured output sizes

| Recording | Frames | GIF | Budget | Launch MP4 |
| --- | :---: | :---: | :---: | :---: |
| `readme-replay` own demo (`examples/demo.replay.json`) | 40 | **155.5 KB** | 500 KB | **112.1 KB** |
| `paperform-studio` v0.2.0 interactive review | 39 | **123.3 KB** | 400 KB | — |

## Quick Start

Requires **Node.js 22+** and **FFmpeg** on `PATH`.

```bash
# Run directly from GitHub (no npm publish needed)
npx github:qiaoxun08/readme-replay demo --video

# Or clone locally
git clone https://github.com/qiaoxun08/readme-replay.git
cd readme-replay
npm install
npx playwright install chromium

# Record the bundled demo (GIF + poster PNG + launch MP4)
node bin/readme-replay.mjs demo --video

# Create a replay manifest for your own project
node bin/readme-replay.mjs init --out replay.json

# Record and update README markers
node bin/readme-replay.mjs record replay.json --video --update-readme README.md

# Non-mutating CI drift & budget gate
node bin/readme-replay.mjs check replay.json --strict
```

See [examples/ci-drift-check.yml](examples/ci-drift-check.yml) for a copy-paste GitHub Actions workflow.

## Example manifest (`examples/demo.replay.json`)

```json
{
  "name": "readme-replay",
  "url": "./demo-app.html",
  "viewport": { "width": 980, "height": 580 },
  "fps": 10,
  "cursor": true,
  "output": {
    "gif": "../assets/demo.gif",
    "poster": "../assets/cover.png",
    "video": "../assets/launch.mp4",
    "width": 780,
    "maxBytes": "500KB",
    "autoFit": true
  },
  "steps": [
    { "action": "assertVisible", "selector": ".shell" },
    { "action": "caption", "text": "Filter to CLI tools with virtual cursor & ripple" },
    { "action": "click", "selector": "#btn-cli" },
    { "action": "assertText", "selector": "#status", "includes": "Showing 3 tools" },
    { "action": "capture", "frames": 8 }
  ]
}
```

## Agent Skill

Includes [SKILL.md](SKILL.md) so Claude Code, Codex, Cursor, and OpenCode can keep your README demos fresh automatically.

## Tests

```bash
npm test
```

## License

MIT © 2026 qiaoxun08
