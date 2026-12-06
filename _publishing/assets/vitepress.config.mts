import { defineConfig } from 'vitepress'
import { withMermaid } from 'vitepress-plugin-mermaid'
import { readdirSync, existsSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url)) // site/.vitepress
const src = join(here, '..', 'src')

function firstHeading(file: string): string | null {
  try {
    const m = readFileSync(file, 'utf8').match(/^#{1,2} (.+)$/m)
    return m ? m[1].replace(/[*_`]/g, '') : null
  } catch {
    return null
  }
}

// Sidebar groups built from the numbered src/ structure:
//   01-frontmatter/*.md, 02-chapters/<NN-name>/*.md,
//   03-backmatter/*.md (plain articles + a##-appendix articles).
function group(dirRel: string, label: string, urlPrefix: string) {
  const base = join(src, dirRel)
  if (!existsSync(base)) return { text: label, items: [] }
  const items: any[] = []

  const files = readdirSync(base).filter((f) => f.endsWith('.md')).sort()
  const plain = files.filter((f) => !/^a\d\d-/.test(f))
  const appendices = files.filter((f) => /^a\d\d-/.test(f))

  for (const f of plain) {
    items.push({
      text: firstHeading(join(base, f)) ?? f.replace(/\.md$/, ''),
      link: `${urlPrefix}/${f.replace(/\.md$/, '')}`,
    })
  }

  for (const d of readdirSync(base, { withFileTypes: true })
    .filter((e) => e.isDirectory() && /^\d/.test(e.name))
    .map((e) => e.name)
    .sort()) {
    const dir = join(base, d)
    const chapterFiles = readdirSync(dir).filter((f) => f.endsWith('.md')).sort()
    if (!chapterFiles.length) continue
    const chapterText = firstHeading(join(dir, chapterFiles[0])) ?? d
    items.push({
      text: chapterText,
      link: `${urlPrefix}/${d}/${chapterFiles[0].replace(/\.md$/, '')}`,
      items: chapterFiles.slice(1).map((f) => ({
        text: firstHeading(join(dir, f)) ?? f.replace(/\.md$/, ''),
        link: `${urlPrefix}/${d}/${f.replace(/\.md$/, '')}`,
      })),
    })
  }

  for (const f of appendices) {
    items.push({
      text: firstHeading(join(base, f)) ?? f.replace(/\.md$/, ''),
      link: `${urlPrefix}/${f.replace(/\.md$/, '')}`,
    })
  }

  return { text: label, items }
}

export default withMermaid(
  defineConfig({
    title: 'The Cookbook for Language Design',
    description: 'A catalog of curated language features',
    lang: 'en-US',
    srcDir: 'src',
    base: '/',
    cleanUrls: true,
    // ```mermaid blocks render as an actual diagram, with the source code
    // available behind a "Show code" toggle (vitepress-plugin-mermaid).
    mermaid: {
      theme: 'default',
    },
    themeConfig: {
      nav: [
        { text: 'Home', link: '/' },
        { text: 'GitHub', link: 'https://github.com/hadi77ir/cookbook-for-language-design' },
      ],
      sidebar: [
        group('01-frontmatter', 'Frontmatter', '/01-frontmatter'),
        group('02-chapters', 'Chapters', '/02-chapters'),
        group('03-backmatter', 'Backmatter', '/03-backmatter'),
      ],
      outline: { level: [2, 3], label: 'On this page' },
      docFooter: { prev: 'Previous', next: 'Next' },
      editLink: {
        pattern: 'https://github.com/hadi77ir/cookbook-for-language-design/edit/master/src/:path',
        text: 'Suggest changes to this page',
      },
      socialLinks: [{ icon: 'github', link: 'https://github.com/hadi77ir/cookbook-for-language-design' }],
      footer: {
        message: 'Released under CC BY-NC-SA 4.0.',
        copyright: 'Copyright © 2026 Mohammad Hadi Hosseinpour',
      },
    },
  })
)