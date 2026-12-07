import { defineComponent, h, ref, computed } from 'vue'

// Renders the plugin's <Mermaid> diagram centered, with a "Show code"
// <details> toggle beneath it. `graph` is the URL-encoded mermaid source
// (the same prop vitepress-plugin-mermaid passes to its <Mermaid> component).
// The slot contains the plugin's own <Mermaid .../> markup, so the diagram
// itself is rendered by the plugin — we only wrap it.
export const MermaidToggle = defineComponent({
  name: 'MermaidToggle',
  props: {
    graph: { type: String, required: true },
  },
  setup(props, { slots }) {
    const open = ref(false)
    const decoded = computed(() => {
      try {
        return decodeURIComponent(props.graph)
      } catch {
        return props.graph
      }
    })
    return () =>
      h('div', { class: 'mermaid-wrap' }, [
        slots.default ? slots.default() : null,
        h('details', { class: 'mermaid-code' }, [
          h(
            'summary',
            { onClick: (e: Event) => (e.preventDefault(), (open.value = !open.value)) },
            open.value ? 'Hide code' : 'Show code'
          ),
          // Rendered eagerly but hidden with `hidden` so Vue's reactive
          // patching can never remove/re-add the <details> subtree itself
          // (removing it would detach the toggle from the live DOM).
          h('div', {
            class: 'language-mermaid vp-adaptive-theme',
            hidden: !open.value,
            // Same classes VitePress' default theme puts on code blocks,
            // so the revealed source gets the theme's own styling.
            innerHTML:
              `<button title="Copy Code" class="copy"></button>` +
              `<span class="lang">mermaid</span>` +
              `<pre class="vp-code" tabindex="0"><code>` +
              escapeHtml(decoded.value) +
              `</code></pre>`,
          }),
        ]),
      ])
  },
})

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

// CSS shipped through config.head — centers the diagram, styles the toggle.
export const MERMAID_TOGGLE_CSS = `
.mermaid-wrap { text-align: center; margin: 1em 0; }
.mermaid-wrap > .mermaid { display: inline-block; }
.mermaid-code { margin-top: 0.5em; text-align: left; }
.mermaid-code > summary {
  cursor: pointer;
  font-size: 0.85em;
  color: var(--vp-c-text-2, #666);
  display: inline-block;
  padding: 2px 10px;
  border: 1px solid var(--vp-c-divider, #ddd);
  border-radius: 6px;
  list-style: none;
  user-select: none;
}
.mermaid-code > summary::-webkit-details-marker { display: none; }
.mermaid-code > summary:hover { color: var(--vp-c-brand-1, #476be8); border-color: var(--vp-c-brand-1, #476be8); }
.mermaid-code > div[class*='language-'] { margin-top: 0.5em; }
`

// markdown.config hook: wraps the plugin's <Mermaid> fence output with our
// component. VitePress chains user markdown.config AFTER plugin configs, so
// the plugin's fence rule has already produced its markup when we run.
export function mermaidWrapMarkdown(md: any) {
  const prev = md.renderer.rules.fence.bind(md.renderer.rules)
  md.renderer.rules.fence = (tokens: any[], idx: number, options: any, env: any, self: any) => {
    const token = tokens[idx]
    if (token.info.trim() !== 'mermaid') return prev(tokens, idx, options, env, self)
    const inner = prev(tokens, idx, options, env, self)
    return `<MermaidToggle graph="${encodeURIComponent(token.content)}">${inner}</MermaidToggle>`
  }
}