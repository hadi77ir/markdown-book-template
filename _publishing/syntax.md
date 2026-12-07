# Markdown extensions used by this book's sources

The book's sources are plain Markdown plus a small, deliberately limited set of
extensions. All build pipelines (ironpress + marked for PDF, the Node ePub
packager for ePub, VitePress for the website) are configured to understand
exactly this set, so anything listed here works in every output format.

## Always allowed (vanilla Markdown + common extensions)

- ATX headings (`#` … `######`), setext headings, thematic breaks
- **emphasis**, `code spans`, fenced and indented code blocks
- Blockquotes, ordered/unordered lists, task lists
- Tables: pipe tables and grid tables
- Footnotes (`Inline footnote style: note^[like this]` and reference style)
- Link reference definitions and implicit heading links
- Strikethrough (`~~like this~~`)
- Subscript/superscript (`H~2~O`, `x^2^`) — rendered in HTML/ePub; in PDF, prefer
  LaTeX-friendly notation inside code spans or math

## Fenced divs and spans (container extensions)

Fenced divs `::: ... :::` and bracketed spans `[text]{.class}` are enabled.
Use them for cross-format structure:

```markdown
::: note
This renders as a callout/aside.
:::

A definition-style span: [feature name]{.feature}
```

Allowed classes: `note`, `warning`, `example`, `feature`, `language`.
Do **not** use raw HTML or class names outside this list — they are silently
dropped or break the PDF build.

## Disabled by design

- Raw HTML blocks/inline HTML (`-raw_html`) — must not appear in sources
- Raw attribute links are allowed, but raw TeX (`$\LaTeX$`) only inside math/code
- Embedded images must live under `src/assets/` and use relative paths so all
  three pipelines can resolve them

## Conventions for chapter files

1. One directory per chapter: `src/chapters/NN-chapter-name/`, with numbered
   articles inside: `00-chapter-name.md`, `01-first-article.md`, ... The
   `00-` file is the chapter's opening article (it carries the chapter title
   as a level-1 heading); the rest start at level-2.
2. The first line of the `00-` file is a level-1 heading (`# Chapter title`).
3. Add a YAML metadata block only if you must override page-break behavior;
   titles/author/date come from the shared build configuration.
4. Every feature entry should start with a level-2 heading of the form
   `## <Feature> in <Language>` to keep the site's sidebar and the PDF's
   table of contents consistent.