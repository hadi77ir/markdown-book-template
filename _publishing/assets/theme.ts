// VitePress theme entry: default theme + the mermaid "Show code" toggle.
// Import the theme as a *value* (not re-export) and register our component
// in enhanceApp, the documented extension point.
import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import { MermaidToggle } from '../mermaid-toggle'

const theme: Theme = {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component('MermaidToggle', MermaidToggle)
  },
}

export default theme