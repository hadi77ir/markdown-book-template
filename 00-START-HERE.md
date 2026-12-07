# 00 — START HERE

This repository is a **template** for a Markdown-first book with three
automated outputs:

| Output | Tool | Triggered by |
|--------|------|--------------|
| Website | VitePress | push to `master` → `gh-pages` branch |
| PDF | ironpress | push of a `v*` tag → GitHub Release |
| ePub | hand-rolled Node packager (no Pandoc) | push of a `v*` tag → GitHub Release |

## Setup checklist

1. **Fill in the placeholders.** Every `{{PLACEHOLDER}}` in the repository
   must be replaced. Find them all with:
   ```shell
   grep -rn "{{" --exclude-dir=node_modules .
   ```
   The main ones live in `_publishing/site-config.json` (book title,
   subtitle, description, tagline, author, year, license, GitHub repo/URL,
   release slug, website base path, footer) — that file is the single source
   of truth for all three outputs. Note `base` (where the website is served
   from, e.g. `/my-book/` or `/` for a custom domain) is independent of
   `slug` (the release artifact name). The rest are `{{GITHUB_USERNAME}}`,
   `{{REPO_NAME}}`, `{{YEAR}}`, `{{LICENSE NAME}}`, and the citation fields
   in `README.md`.

2. **Replace the cover.** `src/assets/cover.png` is a generated placeholder.
   Use anything roughly 600×900 or larger; it is used by the PDF title page
   and the ePub cover.

3. **Write the book.** See `_publishing/README.md` for the source layout and
   `_publishing/syntax.md` for the allowed Markdown extensions. Structure:
   ```
   src/
   ├── 01-frontmatter/          # preface, acknowledgments, ...
   ├── 02-chapters/
   │   └── NN-chapter-name/     # one directory per chapter
   │       ├── 00-....md        # chapter opening article (# heading)
   │       └── 01-....md        # further articles (## headings)
   ├── 03-backmatter/           # glossary.md, ... and appendices
   │   └── aNN-title-slug.md    # appendix articles (a01-, a02-, ...)
   ├── web/                     # website-only pages (index.md = site home)
   └── assets/                  # cover.png and images
   ```

4. **Test the builds locally** (needs `cargo install ironpress --locked`
   and Node.js 18+; no Pandoc, no browser):
   ```shell
   cd _publishing
   ./build.sh pdf && ./build-epub.sh && ./build-web.sh
   ```

5. **Update `LICENSE`, `CLA.md`, and `CONTRIBUTING.md`** if the defaults do
   not fit your project.

6. **Enable GitHub Pages** with "Deploy from a branch" *not* needed — the
   workflow pushes the built site to the orphan `gh-pages` branch itself;
   point Pages at that branch, or leave it: the workflow works either way.

7. **Cut a release** with `git tag v0.1.0 && git push --tags` to get your
   first PDF and ePub on a GitHub Release.