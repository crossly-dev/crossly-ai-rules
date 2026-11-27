# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [0.1.0] - 2026-11-27

### Added

- `src/rules.md`: Crossly API rules for AI coding agents (credentials per surface, money units, raw-body webhook verification, pagination, error envelope and `correlationId`, rate limits and `Retry-After`, asynchronous crossposting).
- Generated rule files for AGENTS.md agents (Codex, OpenCode, Jules, Amp), Cursor, GitHub Copilot, Windsurf, Cline, Roo Code, Gemini CLI, Zed, Aider and JetBrains Junie.
- `scripts/build.mjs` (with `--check` for CI) and `scripts/check-endpoints.mjs`, which checks every endpoint in the rules against the live OpenAPI specs.
- `install.sh`, a dependency-free installer that never overwrites existing files without `--force`.
