import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

// Browser speech is replaced with a recorder: CI browsers have no voices, and the
// tests check what the app asks the speech engine to say, not the audio itself.
async function stubSpeech(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __spoken: { text: string; voice: string | null; rate: number }[] }
    w.__spoken = []
    const voices = [
      { name: 'Test Voice A', lang: 'en-US', voiceURI: 'test-a', default: true, localService: true },
      { name: 'Test Voice B', lang: 'en-GB', voiceURI: 'test-b', default: false, localService: true },
    ]
    speechSynthesis.getVoices = () => voices as unknown as SpeechSynthesisVoice[]
    // Real utterances only accept native voice objects, so store the test voice as-is.
    const store = new WeakMap<object, unknown>()
    Object.defineProperty(SpeechSynthesisUtterance.prototype, 'voice', {
      configurable: true,
      get() { return store.get(this) ?? null },
      set(v) { store.set(this, v) },
    })
    speechSynthesis.speak = (u: SpeechSynthesisUtterance) => {
      w.__spoken.push({ text: u.text, voice: (u.voice as { voiceURI?: string } | null)?.voiceURI ?? null, rate: u.rate })
    }
    speechSynthesis.cancel = () => {}
  })
}

function watchErrors(page: Page) {
  const errors: string[] = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', (e) => errors.push(e.message))
  return errors
}

async function answerCurrent(page: Page) {
  const need = Number((await page.locator('text=/Choose \\d\\./').innerText()).match(/\d/)![0])
  const inputs = page.locator('fieldset input')
  for (let k = 0; k < need; k++) await inputs.nth(k).check()
}

const ROUTES = ['', 'study-plan', 'learn', 'learn/podcast', 'learn/D1-C01', 'practice', 'decision-lab', 'decision-lab/DL-D2-01', 'mock-exam', 'focus', 'glossary', 'progress']

test.describe('every page', () => {
  for (const r of ROUTES) {
    test(`renders /${r} without errors or horizontal scrolling @mobile`, async ({ page }) => {
      const errors = watchErrors(page)
      await page.goto(`#/${r}`)
      await expect(page.locator('main h1').first()).toBeVisible()
      await page.waitForTimeout(300)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow).toBeLessThanOrEqual(0)
      expect(errors).toEqual([])
    })
  }
})

test('learn: chapter completion persists across reload', async ({ page }) => {
  await page.goto('#/learn/D1-C01')
  await page.click('button:has-text("Mark chapter complete")')
  await expect(page.locator('button:has-text("Mark as not complete")')).toBeVisible()
  await page.reload()
  await expect(page.locator('button:has-text("Mark as not complete")')).toBeVisible()
})

test('narration: voice and speed dropdowns, remembered, and click a paragraph to read from there', async ({ page }) => {
  await stubSpeech(page)
  await page.goto('#/learn/D1-C02')
  const voice = page.locator('select:has(option:text-is("Browser default voice"))').first()
  await expect(voice.locator('option')).toHaveCount(3)
  await voice.selectOption('test-b')
  await page.locator('select:has(option:text-is("1.5×"))').first().selectOption('1.5')
  await page.locator('#howItWorks .read-from p').first().click()
  await expect(page.locator('section#howItWorks.ring-2')).toBeVisible()
  const last = await page.evaluate(() => (window as unknown as { __spoken: { text: string; rate: number }[] }).__spoken.at(-1))
  expect(last?.text).toMatch(/^How it works/)
  expect(last?.rate).toBe(1.5)
  await expect(page.locator('[aria-label="Podcast player"]')).toBeVisible()
  await page.click('button:text-is("Stop")')
  await page.reload()
  await expect(page.locator('select:has(option:text-is("Browser default voice"))').first()).toHaveValue('test-b')
})

test('practice: answers are checked, explained and counted on Home', async ({ page }) => {
  await page.goto('#/practice?chapter=D1-C01')
  await page.click('button:has-text("Start")')
  await answerCurrent(page)
  await page.click('button:has-text("Check answer")')
  await expect(page.locator('text=Developer decision')).toBeVisible()
  await expect(page.locator('button:has-text("Ask AI Tutor")')).toBeVisible()
  await page.goto('#/')
  await expect(page.locator('text=QUESTIONS ANSWERED').or(page.locator('text=Questions answered')).first()).toBeVisible()
  await expect(page.locator('text=/1 \\/ 150/')).toBeVisible()
})

test('mock exam: blueprint form, no answers shown, resume after reload, consistent score', async ({ page }) => {
  await page.goto('#/mock-exam')
  await page.click('button:has-text("Start exam-condition mock")')
  await expect(page.locator('text=Question navigator')).toBeVisible()
  await expect(page.locator('text=/Question 1 of 70/')).toBeVisible()
  for (let i = 0; i < 4; i++) {
    await answerCurrent(page)
    await expect(page.locator('text=Developer decision')).toHaveCount(0)
    await expect(page.locator('button:has-text("Check answer")')).toHaveCount(0)
    await page.click('button:has-text("Next")')
  }
  await page.click('button:has-text("Save and leave")')
  await page.reload()
  await expect(page.locator('text=You have a mock exam in progress')).toBeVisible()
  await expect(page.locator('text=/4 of 70 answered/')).toBeVisible()
  await page.click('button:has-text("Resume")')
  await page.locator('header button:has-text("Submit"), div.sticky button:has-text("Submit")').first().click()
  await page.click('dialog button:has-text("Submit now")')
  await expect(page.locator('text=Mock exam results')).toBeVisible()
  // Per-domain item counts follow the blueprint, and the domain results add up to the total.
  const overall = Number((await page.locator('text=/\\d+ of 70 correct/').innerText()).match(/\d+/)![0])
  expect(overall).toBeLessThanOrEqual(4)
  const cells = await page.locator('table:has(caption:text-is("Results by domain")) tbody tr td:nth-child(3)').allInnerTexts()
  const parsed = cells.map((c) => c.match(/(\d+)\/(\d+)/)!.slice(1).map(Number))
  expect(parsed.map(([, t]) => t)).toEqual([12, 14, 8, 7, 8, 6, 8, 7])
  expect(parsed.reduce((n, [c]) => n + c, 0)).toBe(overall)
})

test('focus: rejects an invalid report and analyses a valid one without inventing domains', async ({ page }) => {
  await page.goto('#/focus')
  await page.click('[role=tab]:has-text("Import JSON")')
  await page.fill('#paste', '{"takenOn":"2026-12-01","domainPercentCorrect":{"D9":50}}')
  await page.click('button:has-text("Check and add")')
  await expect(page.locator('text=/"D9" is not a domain/')).toBeVisible()
  await page.fill('#paste', '{"takenOn":"2026-12-01","domainPercentCorrect":{"D1":60,"D2":80,"D3":72}}')
  await page.click('button:has-text("Check and add")')
  await expect(page.locator('text=NOT IN REPORT')).toHaveCount(5)
  await expect(page.getByRole('heading', { name: 'Remediation plan' })).toBeVisible()
})

test('progress: export, replace import and bad file rejection', async ({ page }, info) => {
  await page.goto('#/practice?chapter=D2-C01')
  await page.click('button:has-text("Start")')
  await answerCurrent(page)
  await page.click('button:has-text("Check answer")')
  await page.goto('#/progress')
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('button:has-text("Export progress (JSON)")')])
  const file = info.outputPath('export.json')
  await dl.saveAs(file)
  const data = JSON.parse(readFileSync(file, 'utf8'))
  expect(data.format).toBe('ccdvp-progress-v1')
  expect(data.attempts).toHaveLength(1)
  await page.locator('input[type=file]').setInputFiles(file)
  await page.click('button:has-text("Replace my data")')
  await expect(page.locator('text=/Imported 1 answers/')).toBeVisible()
  await page.locator('input[type=file]').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"nope"}') })
  await expect(page.locator("text=This file can't be imported")).toBeVisible()
})

test('tutor handoff: copies context, accepts only claude.ai links, and is absent during exam-condition mocks', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('#/learn/D1-C01')
  await page.locator('button:has-text("Ask AI Tutor")').first().click()
  await expect(page.locator('#tutor-preview')).toHaveValue(/CCDV-P/)
  await page.fill('#tutor-url', 'https://example.com/x')
  await expect(page.locator('button:has-text("Copy and open Claude.ai")')).toBeDisabled()
  await page.fill('#tutor-url', 'https://claude.ai/project/abc')
  await expect(page.locator('button:has-text("Copy and open Claude.ai")')).toBeEnabled()
  await page.click('button:has-text("Copy only")')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('Claude Certified Developer Professional')
  await page.keyboard.press('Escape')
  await page.goto('#/mock-exam')
  await page.click('button:has-text("Start exam-condition mock")')
  await expect(page.locator('button:has-text("Ask AI Tutor")')).toHaveCount(0)
})

test('study plan and Decision Lab', async ({ page }) => {
  await page.goto('#/study-plan')
  await page.click('label:has-text("14-day intensive")')
  await page.click('button:has-text("Start this plan")')
  await page.locator('#day-1 button:has-text("Mark day done")').click()
  await expect(page.locator('#day-1 button:has-text("Mark not done")')).toBeVisible()
  await page.goto('#/')
  await expect(page.locator('text=Study plan: day 1 of 14')).toBeVisible()
  await page.goto('#/decision-lab/DL-D7-02')
  await page.click('button:has-text("Show the recommendation")')
  await page.click('button:has-text("Change a requirement")')
  await page.click('button:has-text("Show the revised recommendation")')
  await expect(page.locator('text=Why the decision changed')).toBeVisible()
  await page.goto('#/decision-lab')
  await expect(page.locator('text=/1 of 16 exercises completed/')).toBeVisible()
})
