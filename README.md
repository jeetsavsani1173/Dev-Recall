# Dev Recall

Short, interview-focused cheat sheets you can read right before a tech interview. Each one covers the key concepts, code with its real output, common gotchas, and the questions interviewers actually ask.

**Live site:** https://jeetsavsani1173.github.io/Dev-Recall/

## Features

- **6 modules, 62 topics:** Frontend (12), Backend (17), Databases (11), AI (12), DevOps & Cloud (7), CS Fundamentals (3). Each technology gets its own page.
- **⚡ 15-minute revision** list at the top of every topic.
- **Quiz mode** hides everything except the interview questions.
- **Level filter** (Basics / Intermediate / Advanced) and **Mark as revised** progress, saved in your browser.
- **Global search** (`⌘K`, `Ctrl K` or `/`) across topics, sections and interview questions.
- **Verified code:** every snippet with an output block is run by `tools/check.mjs`.
- Light and dark themes, responsive from mobile to desktop, no build step and no dependencies.

## Folder structure

```
Dev Recall/                 ← repository root, served by GitHub Pages
├── index.html              home page
├── 404.html
├── .nojekyll               serve files as-is
├── <module>/index.html     module hub (frontend, backend, databases, ai, devops, cs)
├── <module>/<topic>.html   thin page shell for one topic
├── data/<module>/<topic>.js  topic content (calls DR.register({...}))
├── assets/css/dr.css       design system
├── assets/js/catalog.js    modules + topics registry (source of truth)
├── assets/js/dr-core.js    renderer: home, hubs, topic pages, theme, progress
├── assets/js/dr-search.js  global search palette
└── tools/
    ├── shells.mjs          generates all HTML shells from the catalog
    └── check.mjs           validates catalog/data/links and runs code snippets
```

## Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000/
```

## Add a topic

1. In `assets/js/catalog.js`, set `ready: true` on the topic (or add a new entry).
2. Create `data/<module>/<topic-id>.js`. Copy the shape of `data/frontend/javascript.js`:
   - `quick[]` holds the 15-minute revision list.
   - `groups[].items[]` are the sections. Each section has `tldr`, `points`, `table`, `code` (with optional `out`), `tips`, `qa` and `hood`.
   - Rich text: `` `code` `` and `**bold**`. In answers, `\n` starts a new paragraph.
3. Generate the page shells: `node tools/shells.mjs`
4. Run the quality gate: `node tools/check.mjs` (or `node tools/check.mjs <topic-id>`).
   - It checks the schema, ids and links.
   - It runs every snippet that has `out` and compares the output. Runners: `node` for JS, `npx tsc` for TS, `python3`, `java` for single-file Java, `go run` for Go and `sqlite3` for SQL.

## Deploy to GitHub Pages

1. Push the **contents** of this folder to the root of the `Dev-Recall` repository.
2. In the repo, go to **Settings → Pages → Build and deployment**: Source "Deploy from a branch", branch `main`, folder `/ (root)`.
3. The site goes live at `https://<user>.github.io/Dev-Recall/`.

All links are relative, so the site works under any sub-path.
