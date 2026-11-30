# Crossly AI rules

[![ci](https://github.com/crossly-dev/crossly-ai-rules/actions/workflows/ci.yml/badge.svg)](https://github.com/crossly-dev/crossly-ai-rules/actions/workflows/ci.yml) [![release](https://github.com/crossly-dev/crossly-ai-rules/actions/workflows/release.yml/badge.svg)](https://github.com/crossly-dev/crossly-ai-rules/actions/workflows/release.yml) [![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

Rules that keep AI coding agents from making the classic mistakes when they write code against the **[Crossly](https://crossly.net) API**: a personal access token shipped in a React bundle, a webhook verified against `JSON.stringify(req.body)`, dollars added up as floats, a list that stops after page one, a 429 retried in a tight loop.

One source, [`src/rules.md`](src/rules.md), generated into every agent's native format. CI fails if a generated file drifts from the source, and checks every endpoint the rules mention against the live OpenAPI specs.

## What the rules cover

- **Credentials per surface**: seller vs buyer API; `crossly_pat_…` and OAuth tokens server-side only; `crossly_pk_…` publishable keys are the only Crossly credential allowed in frontend code; least-privilege scopes; OAuth with PKCE.
- **Money**: `…Cents` fields are integer cents, listing and order amounts are dollars, never float arithmetic.
- **Webhooks**: verify `Crossly-Signature` against the raw body, constant-time, 300 s tolerance, dedupe on the event id.
- **Pagination**: `page` / `limit` (max 100), `{ data, pagination }`, stop when `data.length < limit`.
- **Errors**: the `{ error: { code, message, details }, correlationId }` envelope, 401 vs 403, what never to retry.
- **Rate limits**: quotas per plan, `Retry-After`, `Idempotency-Key` on retried writes.
- **Crossposting** is asynchronous: poll `platformListings`.

## Install

Clone this repository (or download the [release zip](https://github.com/crossly-dev/crossly-ai-rules/releases)), then from your project's root:

```sh
/path/to/crossly-ai-rules/install.sh cursor          # one agent
/path/to/crossly-ai-rules/install.sh all             # every agent
/path/to/crossly-ai-rules/install.sh                 # auto-detect (.cursor/, .github/, ...), else AGENTS.md
```

It never overwrites a file you already have unless you pass `--force`; merge by hand instead.

| Agent | File | Notes |
|---|---|---|
| OpenAI Codex, OpenCode, Jules, Amp, … | [`AGENTS.md`](AGENTS.md) | The cross-agent standard; also read by Cursor, Zed and the Copilot coding agent |
| Cursor | [`.cursor/rules/crossly.mdc`](harnesses/cursor/.cursor/rules/crossly.mdc) | `alwaysApply: true` |
| GitHub Copilot | [`.github/copilot-instructions.md`](harnesses/github-copilot/.github/copilot-instructions.md) | Repository custom instructions |
| Windsurf | [`.windsurf/rules/crossly.md`](harnesses/windsurf/.windsurf/rules/crossly.md) | `trigger: always_on`; kept under Windsurf's 12,000-character limit |
| Cline | [`.clinerules/crossly.md`](harnesses/cline/.clinerules/crossly.md) | |
| Roo Code | [`.roo/rules/crossly.md`](harnesses/roo/.roo/rules/crossly.md) | |
| Gemini CLI | [`GEMINI.md`](harnesses/gemini/GEMINI.md) | |
| Zed | [`.rules`](harnesses/zed/.rules) | Zed reads the first rules file it finds, and `.rules` comes first |
| Aider | [`CONVENTIONS.md`](harnesses/aider/CONVENTIONS.md) | Load with `aider --read CONVENTIONS.md` or `read: CONVENTIONS.md` in `.aider.conf.yml` |
| JetBrains Junie | [`.junie/guidelines.md`](harnesses/junie/.junie/guidelines.md) | |

**Claude Code** reads `AGENTS.md` too, but the richer option is the plugin with task skills and the MCP server: `/plugin marketplace add crossly-dev/crossly-skills` ([crossly-dev/crossly-skills](https://github.com/crossly-dev/crossly-skills)).

## Contributing

Edit [`src/rules.md`](src/rules.md), never a generated file, then:

```sh
node scripts/build.mjs                 # regenerate every agent's file
node scripts/build.mjs --check         # what CI runs
node scripts/check-endpoints.mjs       # every /v1 path in the rules exists in the live specs
```

Every statement must come from the OpenAPI specs (https://crossly.net/openapi/seller.json, https://crossly.net/openapi/buyer.json), the SDK sources or https://crossly.net/docs. If it can't be confirmed, leave it out.

## Links

- [Create a free Crossly account](https://crossly.net/register)
- [API quickstart](https://crossly.net/docs/api-quickstart)
- [All Crossly developer tools](https://github.com/crossly-dev)

## License

[MIT](LICENSE)
