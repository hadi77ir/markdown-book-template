#!/usr/bin/env node
// build-book.mjs — Markdown -> HTML for the PDF (ironpress) and the website.
//
// Extends standard Markdown with:
//   - GitHub-style callouts (admonitions):
//         > [!NOTE]
//         > Tip text
//     Types: NOTE, TIP, IMPORTANT, WARNING, CAUTION
//   - mermaid diagrams: ```mermaid fenced blocks are pre-rendered to SVG
//     with @mermaid-js/mermaid-cli (system chromium), then embedded inline.
//
// Usage: node build-book.mjs <input.md> <output.html>

import { marked } from 'marked'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const [, , inFile, outFile] = process.argv
if (!inFile || !outFile) {
  console.error('usage: build-book.mjs <input.md> <output.html>')
  process.exit(2)
}

const CALLTYPES = ['NOTE', 'TIP', 'IMPORTANT', 'WARNING', 'CAUTION']

// --- mermaid: collect, render to SVG via mermaid-cli -------------------------
const mermaidBlocks = []
let mermaidIndex = 0

function renderMermaid(src) {
  const dir = mkdtempSync(join(tmpdir(), 'mmd-'))
  const mmdFile = join(dir, `d${mermaidIndex++}.mmd`)
  const svgFile = join(dir, `d${mermaidIndex}.svg`)
  // Force the light "base" theme with an explicit palette: mermaid's dark
  // theme (and transparent backgrounds) render as solid black downstream.
  const themed = `%%{init: {"theme": "base", "themeVariables": {
    "background": "#ffffff",
    "primaryColor": "#e8f0fe",
    "primaryBorderColor": "#336699",
    "primaryTextColor": "#1a1a1a",
    "lineColor": "#336699",
    "fontSize": "14px"
  }}}%%\n${src}`
  writeFileSync(mmdFile, themed)
  try {
    execFileSync('npx', ['mmdc', '-i', mmdFile, '-o', svgFile,
      '-p', fileURLToPath(new URL('./mermaid-puppeteer.json', import.meta.url)),
      '-b', 'white', '-q'],
      { stdio: ['ignore', 'ignore', 'pipe'], timeout: 120_000 })
  } catch (e) {
    console.error(`mermaid render failed:\n${src}\n${e.stderr ?? e.message}`)
    return `<pre class="mermaid-error">[diagram failed to render]</pre>`
  }
  let svg = readFileSync(svgFile, 'utf8')
  // Extract the <style> block BEFORE stripping it: mermaid puts all node
  // colors there (filled rects etc. rely on CSS classes). We keep the
  // colors but drop the @font-face OFL license bloat.
  const styleMatch = svg.match(/<style[^>]*>([\s\S]*?)<\/style>/)
  const colors = styleMatch ? styleMatch[1] : ''
  svg = svg.replace(/<metadata>[\s\S]*?<\/metadata>/g, '')
  svg = svg.replace(/<style[^>]*>[\s\S]*?<\/style>/g, '')
  // Re-emit only the color/background rules (no @font-face, no fonts).
  const colorRules = colors
    .split('}')
    .map((r) => r.trim() + '}')
    .filter((r) => /fill|stroke|color|background/i.test(r) && !/@font-face|font-family/i.test(r))
    .join('\n')
  svg = svg.replace(/^(<svg[^>]*>)/, `$1<style>${colorRules}</style>`)
  // Embed as an SVG data URI in an <img>: ironpress renders this as vector
  // output (verified). Inline <svg> markup is dropped by its sanitizer.
  const b64 = Buffer.from(svg, 'utf8').toString('base64')
  return `<div class="mermaid-diagram"><img src="data:image/svg+xml;base64,${b64}" alt="diagram"></div>`
}

// --- markdown -> html ---------------------------------------------------------
marked.use({
  gfm: true,
  renderer: {
    code({ lang, text }) {
      if (lang === 'mermaid') {
        const i = mermaidBlocks.length
        mermaidBlocks.push(text)
        return `<!--MERMAID:${i}-->`
      }
      const cls = lang ? ` class="language-${lang}"` : ''
      return `<pre><code${cls}>${text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</code></pre>`
    },
  },
})

let html = marked.parse(readFileSync(inFile, 'utf8'))

// Render collected mermaid blocks into the placeholder positions.
html = html.replace(/<!--MERMAID:(\d+)-->/g, (_, i) => renderMermaid(mermaidBlocks[+i]))

// --- callouts: > [!TYPE] ... -> <div class="callout type"> -------------------
html = html.replace(
  /<blockquote>\s*<p>\[!(\w+)\]\s*(?:<br\s*\/?>\s*)?([\s\S]*?)<\/p>\s*([\s\S]*?)<\/blockquote>/g,
  (m, type, first, rest) => {
    const t = type.toUpperCase()
    if (!CALLTYPES.includes(t)) return m
    const cls = t.toLowerCase()
    return (
      `<div class="callout ${cls}">` +
      `<div class="callout-title">${t}</div>` +
      `<div class="callout-body">${(first + rest).trim()}</div>` +
      `</div>`
    )
  }
)

writeFileSync(outFile, html)
console.log(`wrote ${outFile} (${mermaidBlocks.length} mermaid diagram(s))`)