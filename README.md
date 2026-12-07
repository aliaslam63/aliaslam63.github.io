# Field Notes

A public engineering blog: one post per real problem worked on, written generically so anyone
can learn from it. Built with Astro, deployed to GitHub Pages on every push to `main`.

## Writing a post

    npm run new -- "Post title" debugging     # creates src/content/drafts/YYYY-MM-DD-slug.md (draft: true)
    npm run dev                               # preview at http://localhost:4321 (drafts visible)

Drafts live in `src/content/drafts/`, which is gitignored: a draft is never in the public repo.
To publish: move the file to `src/content/posts/`, set `draft: false`, commit, push.

Categories: debugging, performance, operations, data-integrity, releases, security, architecture, tooling.

### Post shape
1. **The symptom**: what was observed, in the words a stranger would search for.
2. **Why it was confusing**: the red herrings.
3. **Narrowing it down**: the actual steps, commands, queries.
4. **Root cause**
5. **The fix**, plus any trade-off.
6. **What to take away**: the reusable lesson.

## Rules: keep it generic
- No employer, product, customer, colleague, vendor or hostname. Say "a multi-tenant SaaS app",
  "a tenant", "a lab-results integration", "a payments provider".
- No real IDs, IPs, keys, URLs, ticket numbers, or data, even redacted. Write fresh examples.
- Public libraries and tools (Node, MongoDB, Mongoose, PM2, AWS, nginx...) may be named; that's
  what makes posts findable.
- Security incidents: publish only after they are fully closed, and only the defensive lesson.
- Round numbers and change dates so a post can't be matched to a specific outage.

## Leak check
`npm run build` and the pre-commit hook run `scripts/leak-check.mjs`:
- generic patterns (IPs, emails, keys, ObjectIds, UUIDs, credentialed URLs), committed here;
- a **private deny-list** of real names at `~/.config/blog/denylist.txt` (or `$BLOG_DENYLIST`),
  which is **never committed**, because a public list of names to hide would leak them.

Locally the check fails if the private list is missing. In CI only the generic patterns run,
so the local hook is the real gate. After cloning, run `git config core.hooksPath .githooks`.

## Setup
Edit `site.config.mjs` (url/base), then in the GitHub repo: Settings → Pages → Source: GitHub Actions.
Needs Node 22+ locally (`nvm use 24`).
