#!/usr/bin/env node
// build-book.mjs — Markdown -> HTML for the PDF (ironpress) and the website.
//
// Extends standard Markdown with:
//   - GitHub-style callouts (admonitions):
//         > [!NOTE]
//         > Tip text
//     Types: NOTE, TIP, IMPORTANT, WARNING, CAUTION
//   - mermaid diagrams: ```mermaid fenced blocks are pre-rendered to SVG
//     in-process with isomorphic-mermaid (pure JS DOM, no browser/puppeteer),
//     then embedded inline.
//
// Usage: node build-book.mjs <input.md> <output.html>

import { marked } from 'marked'
import { readFileSync, writeFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'

const [, , inFile, outFile] = process.argv
if (!inFile || !outFile) {
  console.error('usage: build-book.mjs <input.md> <output.html>')
  process.exit(2)
}

const CALLTYPES = ['NOTE', 'TIP', 'IMPORTANT', 'WARNING', 'CAUTION']

// --- mermaid: render to SVG in-process (no browser) --------------------------
// mermaid.render needs a few browser globals that isomorphic-mermaid's
// bundled DOM doesn't provide; a minimal jsdom covers them.
const dom = new JSDOM('<!doctype html><html><body></body></html>')
globalThis.window ??= dom.window
globalThis.document ??= dom.window.document
globalThis.CSSStyleSheet ??= dom.window.CSSStyleSheet ?? class { replaceSync() {} insertRule() {} deleteRule() {} }

const { default: mermaid } = await import('isomorphic-mermaid')
mermaid.initialize({
  startOnLoad: false,
  // Diagram sources are trusted (they come from the book's own Markdown),
  // and loose mode keeps <br>/HTML labels working inside nodes.
  securityLevel: 'loose',
  // Force the light "base" theme with an explicit palette: mermaid's dark
  // theme (and transparent backgrounds) render as solid black downstream.
  theme: 'base',
  themeVariables: {
    background: '#ffffff',
    primaryColor: '#e8f0fe',
    primaryBorderColor: '#336699',
    primaryTextColor: '#1a1a1a',
    lineColor: '#336699',
    fontSize: '14px',
  },
})

const mermaidBlocks = []
let mermaidIndex = 0

async function renderMermaid(src) {
  const id = `book-diagram-${mermaidIndex++}`
  try {
    // mermaid.render returns a Promise<{svg, bindFunctions}>.
    const result = mermaid.render(id, src)
    const svg = typeof result?.then === 'function'
      ? (await result).svg
      : result.svg
    let svgOut = svg
    // Extract the <style> block BEFORE stripping it: mermaid puts all node
    // colors there (filled rects etc. rely on CSS classes). We keep the
    // colors but drop the @font-face OFL license bloat.
    const styleMatch = svgOut.match(/<style[^>]*>([\s\S]*?)<\/style>/)
    const colors = styleMatch ? styleMatch[1] : ''
    svgOut = svgOut.replace(/<metadata>[\s\S]*?<\/metadata>/g, '')
    svgOut = svgOut.replace(/<style[^>]*>[\s\S]*?<\/style>/g, '')
    // Re-emit only the color/background rules (no @font-face, no fonts).
    const colorRules = colors
      .split('}')
      .map((r) => r.trim() + '}')
      .filter((r) => /fill|stroke|color|background/i.test(r) && !/@font-face|font-family/i.test(r))
      .join('\n')
    svgOut = svgOut.replace(/^(<svg[^>]*>)/, `$1<style>${colorRules}</style>`)
    // Embed as an SVG data URI in an <img>: ironpress renders this as vector
    // output (verified). Inline <svg> markup is dropped by its sanitizer.
    const b64 = Buffer.from(svgOut, 'utf8').toString('base64')
    return `<div class="mermaid-diagram"><img src="data:image/svg+xml;base64,${b64}" alt="diagram"></div>`
  } catch (e) {
    console.error(`mermaid render failed:\n${src}\n${e.message}`)
    return `<pre class="mermaid-error">[diagram failed to render]</pre>`
  }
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
// (Async: build-book.mjs is run as a script; wrap the tail in an IIFE.)
async function renderAll() {
  for (const m of html.matchAll(/<!--MERMAID:(\d+)-->/g)) {
    const rendered = await renderMermaid(mermaidBlocks[+m[1]])
    html = html.replace(m[0], () => rendered)
  }
}
await renderAll()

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