import { describe, expect, it } from 'vitest'
import { optimize } from 'svgo'

// package.json overrides svgo's selector parser and DOM helpers to patched
// majors that svgo itself does not ask for yet. These cases go through both.
describe('svgo with the overridden css-select, css-what and domutils', () => {
  const svg = (body: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">${body}</svg>`

  it('catches selector matching breaking: only the matched shape gets the style', () => {
    const { data } = optimize(
      svg(
        '<style>g > .a:not(.b){opacity:.5}</style>' +
          '<g><path class="a" d="M1 1h2v2z"/><path class="a b" d="M5 5h2v2z"/></g>',
      ),
      { plugins: [{ name: 'inlineStyles', params: { onlyMatchedOnce: false } }] },
    )
    expect(data.match(/opacity:\.5/g)).toHaveLength(1)
    expect(data).toMatch(/<path[^>]*d="M1 1h2v2z"[^>]*style="opacity:\.5"|<path[^>]*style="opacity:\.5"[^>]*d="M1 1h2v2z"/)
  })

  it('catches attribute selectors no longer parsing: keeps an attribute the CSS relies on', () => {
    const run = (css: string) =>
      optimize(svg(`${css}<path kerning="auto" d="M1 1h2v2z"/>`), {
        plugins: [{ name: 'removeDeprecatedAttrs', params: { removeUnsafe: true } }],
      }).data
    expect(run('')).not.toContain('kerning="auto"')
    expect(run('<style>[kerning]{fill:red}</style>')).toContain('kerning="auto"')
  })
})
