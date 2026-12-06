import { defineConfig } from 'vitepress'
import { readdirSync, existsSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url)) // site/.vitepress

// Build the sidebar from src/: chapters/<NN-name>/*.md, in order.
function firstHeading(file: string): string | null {
  try {
    const m = readFileSync(file, 'utf8').match(/^#{1,2} (.+)$/m)
    return m ? m[1].replace(/[*_`]/g, '') : null
  } catch {
    return null
  }
}

function chaptersSidebar() {
  const base = join(here, '..', 'src', 'chapters')
  if (!existsSync(base)) return []
  const items = readdirSync(base)
    .filter((d) => /^\d/.test(d))
    .sort()
    .map((d) => {
      const dir = join(base, d)
      const files = readdirSync(dir)
        .filter((f) => f.endsWith('.md'))
        .sort()
      const chapterText = firstHeading(join(dir, files[0])) ?? d
      return {
        text: chapterText,
        link: `/chapters/${d}/${files[0].replace(/\.md$/, '')}`,
        items: files.slice(1).map((f) => ({
          text: firstHeading(join(dir, f)) ?? f.replace(/\.md$/, ''),
          link: `/chapters/${d}/${f.replace(/\.md$/, '')}`,
        })),
      }
    })
  return [{ text: 'Chapters', items }]
}

export default defineConfig({
  title: '{{BOOK TITLE}}',
  description: 'A catalog of curated language features',
  lang: 'en-US',
  srcDir: 'src',
  base: '/',
  cleanUrls: true,
  themeConfig: {
    nav: [
      { text: 'Home', link: '/' },
      { text: 'GitHub', link: 'https://github.com/{{GITHUB_USERNAME}}/{{REPO_NAME}}' },
    ],
    sidebar: {
      '/chapters/': chaptersSidebar(),
      '/backmatter/': [
        { text: 'Backmatter', items: [{ text: 'Glossary', link: '/backmatter/glossary' }] },
      ],
    },
    editLink: {
      pattern: 'https://github.com/{{GITHUB_USERNAME}}/{{REPO_NAME}}/edit/master/src/:path',
      text: 'Suggest changes to this page',
    },
    socialLinks: [{ icon: 'github', link: 'https://github.com/{{GITHUB_USERNAME}}/{{REPO_NAME}}' }],
    footer: {
      message: 'Released under CC BY-NC-SA 4.0.',
      copyright: 'Copyright © {{YEAR}} {{AUTHOR FULL NAME}}',
    },
  },
})