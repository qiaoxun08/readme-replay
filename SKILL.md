---
name: readme-replay
description: >-
  Record deterministic README demo GIFs, poster PNGs, and optional 720p
  launch MP4 videos using Playwright virtual clocks and FFmpeg byte-size budgets.
  Use when creating or updating repository visual demos or adding CI drift checks.
---

# readme-replay

Use a `replay.json` manifest instead of manual screen recording so your README
stays fresh and CI catches broken UI flows.

## Workflow

1. Initialize a manifest: `npx github:qiaoxun08/readme-replay init --out replay.json`.
2. Add `assertVisible` / `assertText` steps so renamed buttons fail CI loudly.
3. Record assets: `npx github:qiaoxun08/readme-replay record replay.json --video --update-readme README.md`.
4. Verify in CI without committing generated artifacts: `npx github:qiaoxun08/readme-replay check replay.json --strict`.
5. Keep GIF budgets tight (e.g. `maxBytes: "500KB"`). Use `autoFit: true` locally and `--strict` in CI.
