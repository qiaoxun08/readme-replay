# Architecture

```mermaid
flowchart LR
  Spec["replay.json / CLI flags"] --> Validator["src/spec.mjs"]
  Validator --> Recorder["src/recorder.mjs (virtual clock)"]
  Overlay["src/cursor-overlay.mjs"] --> Recorder
  Recorder --> Frames["Temporary PNG frames"]
  Frames --> Encoder["src/encoder.mjs (FFmpeg)"]
  Encoder --> Outputs["demo.gif · cover.png · launch.mp4"]
  Outputs --> Markdown["src/markdown.mjs"]
```

## Spec validator

`src/spec.mjs` validates viewport bounds, FPS limits, byte budgets, and every step action (`goto`, `waitFor`, `assertText`, `assertVisible`, `click`, `fill`, `select`, `press`, `scroll`, `setRange`, `caption`, `capture`). It also defines `ReplayDriftError` (`DRIFT_ERROR`) and `BudgetExceededError` (`BUDGET_EXCEEDED`), both of which map to exit code `1` in `bin/readme-replay.mjs`.

## Virtual-clock recorder

`src/recorder.mjs` drives Playwright with `page.clock.install()` and `page.clock.pauseAt()` so each captured frame advances deterministically instead of racing wall-clock time on slow CI runners. `src/cursor-overlay.mjs` injects the virtual cursor, click ripple, and caption bar without touching application source code. `src/playwright-loader.mjs` prefers bundled Chromium and falls back to the Chrome channel when available.

## Budget encoder and README updater

`src/encoder.mjs` converts PNG frames into a palette-tuned GIF using FFmpeg, stepping width/palette/FPS down when `autoFit` is enabled until the output fits `maxBytes` (or throwing `BUDGET_EXCEEDED` under `--strict`). When `--video` is passed, `renderTitleCard()` renders a PNG title card via Playwright `data:text/html` navigation so Linux CI never depends on FFmpeg `drawtext` fonts. `src/markdown.mjs` replaces only the region between `<!-- readme-replay:start -->` and `<!-- readme-replay:end -->`.

## Quality boundary

Recording writes intermediate frames to an OS temp directory and deletes them on exit. Zero-config runs and `demo` never overwrite files outside the requested `--out` directory. Static serving via `serveDir` binds to `127.0.0.1` on an ephemeral port and rejects paths outside the configured root.
