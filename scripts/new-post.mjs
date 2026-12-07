#!/usr/bin/env node
// npm run new -- "Post title" category
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
mkdirSync('src/content/drafts', { recursive: true });
const [title, category = 'debugging'] = process.argv.slice(2);
if (!title) { console.error('usage: npm run new -- "Post title" [category]'); process.exit(1); }
const today = new Date().toISOString().slice(0, 10);
const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);
const path = `src/content/drafts/${today}-${slug}.md`;
if (existsSync(path)) { console.error(`exists: ${path}`); process.exit(1); }
writeFileSync(path, `---
title: "${title.replace(/"/g, '\\"')}"
description: ""
pubDate: ${today}
category: ${category}
tags: []
draft: true
---

## The symptom

## Why it was confusing

## Narrowing it down

## Root cause

## The fix

## What to take away
`);
console.log(path);
