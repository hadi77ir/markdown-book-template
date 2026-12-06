#!/usr/bin/env node
// epub-package.mjs — assemble an EPUB 3 from split xhtml parts.
// No Pandoc: an EPUB is just a zip with a fixed layout.
//
// Usage: node epub-package.mjs --title T --author A [--date D] [--lang L]
//        [--rights R] [--cover c.png] [--css f.css]
//        --parts <dir-with-parts.json-and-xhtml> --out out.epub

import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync, statSync, existsSync } from 'node:fs'
import { join, basename } from 'node:path'
import { execFileSync } from 'node:child_process'

function arg(name, fallback = null) {
  const i = process.argv.indexOf(`--${name}`)
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback
}

const title = arg('title', 'Untitled')
const author = arg('author', 'Unknown')
const date = arg('date', '2026')
const lang = arg('lang', 'en-US')
const rights = arg('rights')
const cover = arg('cover')
const css = arg('css')
const partsDir = arg('parts')
const out = arg('out')
if (!partsDir || !out) {
  console.error('usage: epub-package.mjs --parts <dir> --out <file> [--title T ...]')
  process.exit(2)
}

const { manifest } = JSON.parse(readFileSync(join(partsDir, '..', 'parts.json'), 'utf8'))
const stage = out + '.stage'
rmSync(stage, { recursive: true, force: true })
mkdirSync(join(stage, 'META-INF'), { recursive: true })
mkdirSync(join(stage, 'OEBPS'), { recursive: true })

// mimetype (uncompressed, first entry)
writeFileSync(join(stage, 'mimetype'), 'application/epub+zip')

// container.xml
writeFileSync(join(stage, 'META-INF', 'container.xml'), `<?xml version="1.0"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`)

const xhtmlFiles = readdirSync(partsDir).filter((f) => f.endsWith('.xhtml'))

// Copy vector diagrams (if any) next to the xhtml parts.
const diagramSrc = join(partsDir, '..', '_epub-diagrams')
if (existsSync(diagramSrc)) {
  mkdirSync(join(stage, 'OEBPS', 'diagrams'), { recursive: true })
  for (const d of readdirSync(diagramSrc)) {
    writeFileSync(join(stage, 'OEBPS', 'diagrams', d), readFileSync(join(diagramSrc, d)))
  }
}
const cssText = css ? readFileSync(css, 'utf8') : ''
if (css) writeFileSync(join(stage, 'OEBPS', 'style.css'), cssText)

const coverData = cover ? readFileSync(cover).toString('base64') : null
if (cover) writeFileSync(join(stage, 'OEBPS', 'cover.xhtml'), `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${lang}" lang="${lang}">
<head><title>Cover</title></head>
<body><img src="cover.png" alt="Cover" style="width:100%"/></body>
</html>`)
if (cover) writeFileSync(join(stage, 'OEBPS', 'cover.png'), readFileSync(cover))

const navItems = manifest.map((p, i) => `    <li><a href="${p.file}">${esc(p.title)}</a></li>`).join('\n')
writeFileSync(join(stage, 'OEBPS', 'nav.xhtml'), `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${lang}" lang="${lang}">
<head><title>Table of Contents</title></head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>Table of Contents</h1>
    <ol>
${navItems}
    </ol>
  </nav>
</body>
</html>`)

for (const f of xhtmlFiles) {
  let x = readFileSync(join(partsDir, f), 'utf8')
  if (css) x = x.replace('</head>', '  <link rel="stylesheet" type="text/css" href="style.css"/>\n</head>')
  writeFileSync(join(stage, 'OEBPS', f), x)
}

const manifestItems = [
  ...(cover ? ['    <item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>\n    <item id="cover-image" href="cover.png" media-type="image/png" properties="cover-image"/>'] : []),
  '    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>',
  ...(css ? ['    <item id="css" href="style.css" media-type="text/css"/>'] : []),
  ...xhtmlFiles.map((f) => `    <item id="${f.replace('.xhtml', '')}" href="${f}" media-type="application/xhtml+xml"/>`),
  ...(existsSync(diagramSrc)
    ? readdirSync(diagramSrc).map((d) => `    <item id="diagram-${d.replace(/\W/g, '')}" href="diagrams/${d}" media-type="image/svg+xml"/>`)
    : []),
].join('\n')

const spine = [
  ...(cover ? ['    <itemref idref="cover"/>'] : []),
  ...xhtmlFiles.map((f) => `    <itemref idref="${f.replace('.xhtml', '')}"/>`),
].join('\n')

const uuid = `urn:uuid:${crypto.randomUUID()}`
writeFileSync(join(stage, 'OEBPS', 'content.opf'), `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="pub-id" xml:lang="${lang}">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="pub-id">${uuid}</dc:identifier>
    <dc:title>${esc(title)}</dc:title>
    <dc:creator>${esc(author)}</dc:creator>
    <dc:language>${lang}</dc:language>
    <meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d+Z$/, 'Z')}</meta>
${rights ? `    <dc:rights>${esc(rights)}</dc:rights>\n` : ''}  </metadata>
  <manifest>
${manifestItems}
  </manifest>
  <spine>
${spine}
  </spine>
</package>
`)

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

// Zip: mimetype stored first and uncompressed; rest deflated.
// (zip needs absolute-ish paths; stage lives next to the output.)
rmSync(out, { force: true })
const absOut = process.cwd() + '/' + out
execFileSync('zip', ['-X', '-q', absOut, 'mimetype'], { cwd: stage })
execFileSync('zip', ['-X', '-qr9', '--symlinks', absOut, 'META-INF', 'OEBPS'], { cwd: stage })

rmSync(stage, { recursive: true, force: true })
console.log(`packaged ${xhtmlFiles.length} sections into ${out}`)