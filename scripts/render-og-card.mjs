// Draws public/og-card.png, the 1200x630 picture shown when a page is shared.
// Uses the site's own fonts and colours. Rerun after changing either:
//   node scripts/render-og-card.mjs
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const font = (name) =>
  `url(data:font/woff2;base64,${readFileSync(
    `node_modules/@fontsource-variable/eb-garamond/files/eb-garamond-latin-wght-${name}.woff2`,
  ).toString('base64')})`

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
await page.setContent(`<style>
  @font-face { font-family: G; src: ${font('normal')}; font-weight: 400 800; }
  @font-face { font-family: G; src: ${font('italic')}; font-weight: 400 800; font-style: italic; }
  body { margin: 0; box-sizing: border-box; height: 630px; padding: 64px 80px;
    display: flex; flex-direction: column; justify-content: space-between;
    font-family: G; color: #1c1813;
    background: radial-gradient(900px 560px at 92% -10%, #faf2e1, transparent 60%),
      radial-gradient(800px 500px at -10% 110%, #e7d6b5, transparent 55%), #f1e9d9; }
  .word { font-size: 52px; font-weight: 500; }
  .word i { display: inline-block; width: 11px; height: 11px; border-radius: 50%;
    background: #6b2a1c; margin-left: 10px; }
  h1 { margin: 0; font-size: 136px; font-weight: 500; line-height: .95; letter-spacing: -.018em; }
  em { font-weight: 400; color: #6b2a1c; }
</style>
<div class="word">Union<i></i></div>
<h1>Pray with the<br><em>whole church</em><br>behind you.</h1>`)
await page.evaluate(() => document.fonts.ready)
await page.screenshot({ path: 'public/og-card.png' })
await browser.close()
