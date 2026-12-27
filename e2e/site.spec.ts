import { expect, test, type Page } from '@playwright/test'

const PAGES = ['/', '/support/', '/privacy/', '/terms/', '/delete-account/']
const MISSING = '/no-such-page/'
const SITE = 'https://unionwith.app'

// Elements whose box runs past either side of the screen. Measured per element
// because `overflow` checks on the document missed the clipped hero.
async function clipped(page: Page) {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth
    const out: string[] = []
    for (const el of document.querySelectorAll(
      'h1, h2, h3, p, li, dd, a, img, .device',
    )) {
      if (el.closest('.skip')) continue
      const r = el.getBoundingClientRect()
      if (r.width === 0) continue
      if (r.left < -0.5 || r.right > width + 0.5)
        out.push(`${el.tagName}.${el.className} ${r.left}..${r.right} of ${width}`)
    }
    return out
  })
}

for (const path of [...PAGES, MISSING]) {
  for (const width of [320, 390, 768, 1024, 1440]) {
    test(`catches content running off screen: ${path} at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 })
      await page.goto(path)
      expect(await clipped(page)).toEqual([])
    })
  }

  test(`catches a missing landmark, heading or skip link: ${path}`, async ({
    page,
  }) => {
    await page.goto(path)
    await expect(page.locator('main#main')).toHaveCount(1)
    await expect(page.locator('main h1')).toHaveCount(1)
    await page.keyboard.press('Tab')
    const skip = page.getByRole('link', { name: 'Skip to content' })
    await expect(skip).toBeFocused()
    await expect(skip).toBeInViewport()
    await page.keyboard.press('Enter')
    await expect(page.locator('main#main')).toBeFocused()
  })

  test(`catches the page calling a third party: ${path}`, async ({ page }) => {
    const hosts = new Set<string>()
    page.on('request', (r) => {
      if (r.url().startsWith('http')) hosts.add(new URL(r.url()).hostname)
    })
    await page.goto(path, { waitUntil: 'networkidle' })
    expect([...hosts]).toEqual(['127.0.0.1'])
    // Self-hosting is only a fix if the brand faces really load.
    const loaded = await page.evaluate(async () => {
      await document.fonts.ready
      return [...document.fonts]
        .filter((f) => f.status === 'loaded')
        .map((f) => f.family.replace(/["']/g, ''))
    })
    expect(loaded).toContain('EB Garamond Variable')
    expect(loaded).toContain('IBM Plex Sans Variable')
  })
}

for (const path of PAGES) {
  test(`catches missing link-preview and search tags: ${path}`, async ({
    page,
    request,
  }) => {
    await page.goto(path)
    const attr = (sel: string, name = 'content') =>
      page.locator(sel).getAttribute(name)
    expect(await attr('link[rel=canonical]', 'href')).toBe(SITE + path)
    expect(await attr('meta[property="og:url"]')).toBe(SITE + path)
    expect(await attr('meta[property="og:title"]')).toBe(await page.title())
    const description = await attr('meta[name=description]')
    expect(description!.length).toBeGreaterThanOrEqual(50)
    expect(description!.length).toBeLessThanOrEqual(160)
    expect(await attr('meta[property="og:description"]')).toBe(description)
    expect(await attr('meta[name="twitter:card"]')).toBe('summary_large_image')
    const image = new URL((await attr('meta[property="og:image"]'))!)
    expect(image.origin).toBe(SITE)
    const res = await request.get(image.pathname)
    expect(res.status()).toBe(200)
    const png = await res.body()
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630])
  })
}

test('catches a sitemap that drifts from the public pages', async ({
  request,
}) => {
  const robots = await (await request.get('/robots.txt')).text()
  expect(robots).toContain('Disallow: /share/')
  expect(robots).toContain(`Sitemap: ${SITE}/sitemap-index.xml`)
  const xml = await (await request.get('/sitemap-0.xml')).text()
  const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1])
  expect(urls.sort()).toEqual(PAGES.map((p) => SITE + p).sort())
})

test('catches the 404 losing its status or its way home', async ({ page }) => {
  const res = await page.goto(MISSING)
  expect(res!.status()).toBe(404)
  await expect(page.locator('meta[name=robots]')).toHaveAttribute(
    'content',
    /noindex/,
  )
  await expect(page.locator('link[rel=canonical]')).toHaveCount(0)
  await page.locator('main').getByRole('link', { name: 'Back to Union' }).click()
  await expect(page).toHaveURL('/')
})

// Tokens in these URLs are private: the shared head must not repeat them.
for (const path of ['/share/not-a-real-token', '/play-review/not-a-real-token']) {
  test(`catches a private link being repeated in page tags: ${path}`, async ({
    page,
  }) => {
    const res = await page.goto(path)
    expect(await page.locator('main#main').count()).toBe(1)
    expect(await res!.text()).not.toContain('not-a-real-token')
    await expect(page.locator('link[rel=canonical]')).toHaveCount(0)
    await expect(page.locator('meta[property="og:url"]')).toHaveCount(0)
    await expect(page.locator('meta[name=robots]')).toHaveCount(1)
    await expect(page.locator('meta[name=robots]')).toHaveAttribute(
      'content',
      /noindex/,
    )
  })
}

test('catches small text too faint to read (WCAG AA, 4.5:1)', async ({
  page,
}) => {
  await page.goto('/support/')
  const ratio = await page.evaluate(() => {
    const lum = (rgb: number[]) => {
      const [r, g, b] = rgb.map((v) => {
        const c = v / 255
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const rgb = (value: string) => {
      const probe = document.createElement('i')
      probe.style.color = value
      document.body.appendChild(probe)
      const out = getComputedStyle(probe).color.match(/\d+/g)!.slice(0, 3)
      probe.remove()
      return out.map(Number)
    }
    const ink = lum(rgb('var(--ink-mute)'))
    // The darkest corner of the page's background gradient, not just --paper.
    return (lum(rgb('#e7d6b5')) + 0.05) / (ink + 0.05)
  })
  expect(ratio).toBeGreaterThanOrEqual(4.5)
})

test('catches the FAQ numbers picking up stray list dashes', async ({ page }) => {
  await page.goto('/support/')
  const marker = await page
    .locator('.faq > li')
    .first()
    .evaluate((el) => getComputedStyle(el, '::before').content)
  expect(marker).toBe('none')
})

test('catches motion that ignores the reduced-motion setting', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const badge = page.locator('.store-badge').first()
  await badge.hover()
  expect(await badge.evaluate((el) => getComputedStyle(el).transform)).toBe('none')
  expect(
    await page.evaluate(
      () => getComputedStyle(document.documentElement).scrollBehavior,
    ),
  ).toBe('auto')
})

for (const [reducedMotion, runs] of [
  ['no-preference', true],
  ['reduce', false],
] as const) {
  test(`catches the page cross-fade breaking: motion ${reducedMotion}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion })
    await page.addInitScript(() => {
      addEventListener('pagereveal', (e) => {
        document.documentElement.dataset.faded = String(
          Boolean((e as Event & { viewTransition?: unknown }).viewTransition),
        )
      })
    })
    await page.goto('/')
    await page.locator('footer').getByRole('link', { name: 'Support' }).click()
    await expect(page).toHaveURL('/support/')
    await expect(page.locator('html')).toHaveAttribute(
      'data-faded',
      String(runs),
    )
  })
}
