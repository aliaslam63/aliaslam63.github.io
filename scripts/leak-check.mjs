#!/usr/bin/env node
// Blocks a publish if a post contains anything that identifies the employer, customers,
// people or infrastructure behind it.
//
// Two sources of rules:
//  1. GENERIC patterns below (committed): IPs, emails, keys, connection strings, IDs.
//  2. A PRIVATE deny-list kept OUT of this repo (a public list of "names not to mention"
//     would itself leak them): $BLOG_DENYLIST or ~/.config/blog/denylist.txt
//     One rule per line. `# comment`. Plain text = case-insensitive word match.
//     `/regex/flags` = regex. Prefix `warn:` to warn instead of block.
//
// Drafts are checked too: a draft is one commit away from public.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

const ROOTS = ['src/content/posts', 'src/content/drafts', 'src/pages', 'site.config.mjs'];
const DOC_IPS = /^(127\.|0\.0\.0\.0|10\.0\.0\.\d+$|192\.0\.2\.|198\.51\.100\.|203\.0\.113\.|255\.)/;

const GENERIC = [
  { name: 'IPv4 address', re: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g, skip: (m) => DOC_IPS.test(m) },
  { name: 'email address', re: /\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g, skip: (m) => /@example\.(com|org|net)$/i.test(m) },
  { name: 'AWS access key id', re: /\b(AKIA|ASIA)[A-Z0-9]{16}\b/g },
  { name: 'secret-looking token', re: /\b(sk|pk|rk|xox[abpr]|ghp|gho|glpat)[-_][A-Za-z0-9_-]{16,}\b/g },
  { name: 'connection string with credentials', re: /\b[a-z+]+:\/\/[^\s:/@]+:[^\s@]+@[^\s]+/gi, skip: (m) => /user:pass(word)?@|example/i.test(m) },
  { name: 'Mongo ObjectId / 24-hex id', re: /\b[a-f0-9]{24}\b/g },
  { name: 'UUID', re: /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi },
  { name: 'AWS account id / ARN', re: /arn:aws:[^\s]*:\d{12}:|\b\d{12}\b/g },
  { name: 'non-example URL host', re: /https?:\/\/(?!(?:[\w-]+\.)*(?:example\.(?:com|org|net)|localhost|github\.com|[\w-]+\.github\.io|developer\.mozilla\.org|nodejs\.org|docs\.[\w.-]+|en\.wikipedia\.org))[\w.-]+/gi, warn: true },
];

function loadPrivate() {
  const path = process.env.BLOG_DENYLIST || join(homedir(), '.config/blog/denylist.txt');
  if (!existsSync(path)) return { path, rules: null };
  const rules = [];
  for (let line of readFileSync(path, 'utf8').split('\n')) {
    line = line.trim();
    if (!line || line.startsWith('#')) continue;
    let warn = false;
    if (line.startsWith('warn:')) { warn = true; line = line.slice(5).trim(); }
    const rx = line.match(/^\/(.+)\/([a-z]*)$/);
    const re = rx
      ? new RegExp(rx[1], rx[2].includes('g') ? rx[2] : rx[2] + 'g')
      : new RegExp(`\\b${line.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
    rules.push({ name: 'private deny-list', re, warn });
  }
  return { path, rules };
}

function files(p) {
  if (!existsSync(p)) return [];
  if (statSync(p).isFile()) return [p];
  return readdirSync(p).flatMap((f) => files(join(p, f)));
}

const priv = loadPrivate();
const rules = [...GENERIC, ...(priv.rules ?? [])];
let blocked = 0, warned = 0;

for (const f of ROOTS.flatMap(files).filter((f) => /\.(md|mdx|astro|mjs|js|ts)$/.test(f))) {
  const lines = readFileSync(f, 'utf8').split('\n');
  lines.forEach((text, i) => {
    for (const r of rules) {
      for (const m of text.matchAll(r.re)) {
        if (r.skip?.(m[0])) continue;
        const tag = r.warn ? 'WARN ' : 'BLOCK';
        r.warn ? warned++ : blocked++;
        console.log(`${tag} ${f}:${i + 1}  ${r.name}: "${m[0]}"`);
      }
    }
  });
}

// A post in posts/ must be published: drafts belong in drafts/ (gitignored).
for (const f of files('src/content/posts').filter((f) => f.endsWith('.md'))) {
  if (/^draft:\s*true\s*$/m.test(readFileSync(f, 'utf8'))) {
    console.log(`BLOCK ${f}  draft: true in posts/ - keep drafts in src/content/drafts/`); blocked++;
  }
}

if (!priv.rules) {
  const msg = `private deny-list not found at ${priv.path}`;
  if (process.env.CI) console.log(`note: ${msg} (expected in CI; generic patterns only)`);
  else { console.log(`BLOCK ${msg} - refusing to pass without it`); blocked++; }
}
console.log(`leak-check: ${blocked} blocking, ${warned} warnings`);
process.exit(blocked ? 1 : 0);
