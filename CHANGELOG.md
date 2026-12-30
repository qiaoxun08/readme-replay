# Changelog

## 0.1.1 - 2026-12-30

- Confined the static server, `serveDir` (including `.`), local targets, and all output/README paths against traversal, symlink escapes, and dangling symlinks via `resolveConfinedPath`.
- Handled malformed percent-encoded request URLs with HTTP 400 and restricted remote URLs to localhost unless explicitly allowed via `--allow-host`.
- Refused stale non-empty frame directories and validated contiguous `frame-%04d.png` sequences before encoding.
- Enforced strict positive finite validation for `maxBytes`, `width` (320–7680), and integer `posterFrame`.
- Escaped hostile alt text and HTML comment markers in generated Markdown snippets.

## 0.1.0 - 2026-12-29

- Initial release with Playwright virtual-clock frame capture, virtual cursor/ripple/caption overlay, and portable Playwright PNG title cards.
- Added FFmpeg auto-byte-budget GIF encoder, optional WebP and H.264 MP4 launch video exporters, CI drift assertions, README marker updater, and `SKILL.md`.
