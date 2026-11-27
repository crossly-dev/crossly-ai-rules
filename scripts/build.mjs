#!/usr/bin/env node
// Generates every agent's rule file from the one source, src/rules.md.
//
//   node scripts/build.mjs           write the generated files
//   node scripts/build.mjs --check   exit 1 if any generated file is missing or out of date (CI)
//
// No dependencies. Add an agent by adding an entry to TARGETS.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = 'src/rules.md';
const body = readFileSync(join(ROOT, SOURCE), 'utf8').replace(/\r\n/g, '\n').trimEnd() + '\n';
const DESCRIPTION =
  'Crossly API rules: seller vs buyer credentials, PATs never in frontend code (only crossly_pk_ keys), money units, raw-body webhook verification, pagination, the error envelope and correlationId, rate limits and Retry-After.';
const NOTICE = `<!-- Generated from ${SOURCE} by scripts/build.mjs. Edit the source, then run \`node scripts/build.mjs\`. -->\n\n`;

/** Each target: path in this repo, and how to wrap the shared body. */
export const TARGETS = [
  // Read natively by OpenAI Codex, OpenCode, Jules, Amp, Zed, Factory, GitHub Copilot coding agent, Cursor and others.
  { agent: 'AGENTS.md (Codex, OpenCode, Jules, Amp, …)', path: 'AGENTS.md', render: (b) => NOTICE + b },
  { agent: 'Codex', path: 'harnesses/codex/AGENTS.md', render: (b) => NOTICE + b },
  {
    agent: 'Cursor',
    path: 'harnesses/cursor/.cursor/rules/crossly.mdc',
    render: (b) => `---\ndescription: ${DESCRIPTION}\nglobs:\nalwaysApply: true\n---\n\n${NOTICE}${b}`,
  },
  { agent: 'GitHub Copilot', path: 'harnesses/github-copilot/.github/copilot-instructions.md', render: (b) => NOTICE + b },
  {
    agent: 'Windsurf',
    path: 'harnesses/windsurf/.windsurf/rules/crossly.md',
    render: (b) => `---\ntrigger: always_on\ndescription: ${DESCRIPTION}\n---\n\n${NOTICE}${b}`,
  },
  { agent: 'Cline', path: 'harnesses/cline/.clinerules/crossly.md', render: (b) => NOTICE + b },
  { agent: 'Roo Code', path: 'harnesses/roo/.roo/rules/crossly.md', render: (b) => NOTICE + b },
  { agent: 'Gemini CLI', path: 'harnesses/gemini/GEMINI.md', render: (b) => NOTICE + b },
  // Zed reads the first of .rules, .cursorrules, …, AGENTS.md, CLAUDE.md, GEMINI.md it finds, so .rules gets the full text.
  { agent: 'Zed', path: 'harnesses/zed/.rules', render: (b) => NOTICE + b },
  { agent: 'Aider', path: 'harnesses/aider/CONVENTIONS.md', render: (b) => NOTICE + b },
  { agent: 'JetBrains Junie', path: 'harnesses/junie/.junie/guidelines.md', render: (b) => NOTICE + b },
];

const check = process.argv.includes('--check');
// Windsurf ignores everything past 12,000 characters of a rule file.
const LIMITS = { 'harnesses/windsurf/.windsurf/rules/crossly.md': 12000 };
const stale = [];
for (const t of TARGETS) {
  const want = t.render(body);
  const file = join(ROOT, t.path);
  if (LIMITS[t.path] && want.length > LIMITS[t.path]) {
    console.error(`${t.path} is ${want.length} characters; the limit is ${LIMITS[t.path]}`);
    process.exit(1);
  }
  if (check) {
    const have = existsSync(file) ? readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : null;
    if (have !== want) stale.push(t.path);
  } else {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, want);
  }
}

if (check) {
  if (stale.length) {
    console.error(`Out of date (run \`node scripts/build.mjs\` and commit):\n  ${stale.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`OK: ${TARGETS.length} generated files match ${SOURCE}.`);
} else {
  console.log(`Wrote ${TARGETS.length} files from ${SOURCE}.`);
}
