#!/usr/bin/env node
// epub-split.mjs — split expanded book HTML into per-section xhtml files.
// Splits at <h1> and <h2> boundaries. Writes dist/_epub-parts/NNN-slug.xhtml
// plus a parts.json manifest (title + file per section).
//
// Usage: node epub-split.mjs <input.html> <output-dir>

import { marked } from 'marked'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const [, , inFile, outDir] = process.argv
if (!inFile || !outDir) {
  console.error('usage: epub-split.mjs <input.html> <output-dir>')
  process.exit(2)
}
mkdirSync(outDir, { recursive: true })

const html = readFileSync(inFile, 'utf8')

// Extract inline SVG data URIs BEFORE marked mangles attribute quoting;
// they are re-inserted afterwards.
const svgs = []
const withPlaceholders = html.replace(
  /<img src="data:image\/svg\+xml;base64,([^"]+)"[^>]*>/g,
  (_, b64) => {
    svgs.push(b64)
    return `<!--SVG:${svgs.length - 1}-->`
  }
)

// Walk top-level lines, splitting at <h1>/<h2>
const lines = withPlaceholders.split('\n')
const sections = []
let current = null
for (const line of lines) {
  const m = line.match(/^<(h[12])[^>]*>(.*?)<\/\1>/)
  if (m) {
    if (current) sections.push(current)
    const title = m[2].replace(/<[^>]+>/g, '').trim() || `Section ${sections.length + 1}`
    current = { level: m[1], title, lines: [line] }
  } else if (current) {
    current.lines.push(line)
  } else {
    // content before the first heading: preamble section
    current = { level: 'h1', title: 'Cover', lines: [line] }
  }
}
if (current) sections.push(current)

const slug = (s) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'section'

const manifest = []
const seen = new Map()
sections.forEach((sec, i) => {
  let name = slug(sec.title)
  if (seen.has(name)) name = `${name}-${i}`
  seen.set(name, true)
  const body = sec.lines.join('\n')
    .replace(/<!--SVG:(\d+)-->/g, (_, j) => {
      const b64 = svgs[+j]
      return `<img src="diagrams/svg-${j}.svg" alt="diagram">`
    })
  const xhtml = `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="en" lang="en">
<head><title>${sec.title.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</title></head>
<body>
${body}
</body>
</html>
`
  const file = `${String(i).padStart(3, '0')}-${name}.xhtml`
  writeFileSync(join(outDir, file), xhtml)
  manifest.push({ file, title: sec.title, level: sec.level })
})

// Extract SVG diagrams as standalone files (vector, referenced from xhtml)
const diagramDir = join(outDir, '..', '_epub-diagrams')
mkdirSync(diagramDir, { recursive: true })
svgs.forEach((b64, j) => {
  writeFileSync(join(diagramDir, `svg-${j}.svg`), Buffer.from(b64, 'base64'))
})

writeFileSync(join(outDir, '..', 'parts.json'), JSON.stringify({ manifest, diagrams: svgs.length }, null, 2))
console.log(`split into ${sections.length} sections`)