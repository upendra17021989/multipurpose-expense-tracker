import { expect, test } from '@playwright/test'

function sampleNarration() {
  const sampleRate = 8000
  const samples = sampleRate * 2
  const wav = Buffer.alloc(44 + samples * 2)
  wav.write('RIFF', 0)
  wav.writeUInt32LE(wav.length - 8, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(sampleRate, 24)
  wav.writeUInt32LE(sampleRate * 2, 28)
  wav.writeUInt16LE(2, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(samples * 2, 40)
  for (let i = 0; i < samples; i++) {
    wav.writeInt16LE(Math.round(Math.sin(i * 2 * Math.PI * 440 / sampleRate) * 1000), 44 + i * 2)
  }
  return wav
}

test('storyboard narration plays in scene order and clears after narration edits', async ({ page }) => {
  const projectPath = '/api/news-studio/projects/1'
  const account = { id: 1, accountName: 'Personal workspace', accountType: 'INDIVIDUAL', role: 'OWNER' }
  const scenes = ['Library reopens.', 'New opening hours.'].map(narration => ({
    headline: narration, narration, durationSeconds: 15, visualPrompt: '',
  }))
  const requested = []
  await page.addInitScript(workspace => {
    localStorage.setItem('token', 'news-test-token')
    localStorage.setItem('user', JSON.stringify({ id: 2, name: 'Test user' }))
    localStorage.setItem('accounts', JSON.stringify([workspace]))
    localStorage.setItem('currentAccount', JSON.stringify(workspace))
    localStorage.setItem('lastActivityAt', String(Date.now()))
  }, account)
  await page.route(url => url.pathname.startsWith('/api/'), async route => {
    const path = new URL(route.request().url()).pathname
    if (path === `${projectPath}/narration-preview`) {
      requested.push(route.request().postDataJSON())
      return route.fulfill({
        contentType: 'audio/wav',
        headers: { 'X-Narration-Seconds': '2', 'X-Narration-Timing': 'fits' },
        body: sampleNarration(),
      })
    }
    if (path === projectPath) {
      return route.fulfill({ json: { title: 'Library update', sourceText: 'Library announcement', scenes, durationSeconds: 30 } })
    }
    return route.fulfill({ json: path.endsWith('/readiness') ? { ready: true, languages: ['en'] } : [] })
  })

  await page.goto('/personal/news-studio/1')
  const workflow = page.getByRole('navigation', { name: 'News production steps' })
  await expect(page.getByLabel('Project title')).toBeVisible()
  await workflow.getByRole('button', { name: 'Preview', exact: true }).click()
  await expect(page.getByLabel('Project title')).toBeHidden()
  const preview = page.getByRole('region', { name: 'Storyboard preview' })
  await preview.getByRole('button', { name: 'Generate preview narration' }).click()
  await expect(preview.getByText('Narration is ready.', { exact: false })).toBeVisible()
  expect(requested).toEqual(scenes.map(({ narration, durationSeconds }) => ({ language: 'en', narration, durationSeconds })))

  const activeAudio = preview.locator('audio[src^="blob:"]')
  const firstSource = await activeAudio.getAttribute('src')
  const play = preview.getByRole('button', { name: /^play\b/i })
  await play.click()
  await expect.poll(() => activeAudio.evaluate(audio => audio.currentTime)).toBeGreaterThan(0.1)
  await preview.getByRole('button', { name: 'Scene 2', exact: true }).click()
  await expect(activeAudio).not.toHaveAttribute('src', firstSource)
  await play.click()
  await expect.poll(() => activeAudio.evaluate(audio => audio.currentTime)).toBeGreaterThan(0.1)

  await workflow.getByRole('button', { name: 'Edit scenes', exact: true }).click()
  await expect(preview).toBeHidden()
  const tabs = page.getByRole('tablist', { name: 'Storyboard scenes' })
  const firstTab = tabs.getByRole('tab', { name: 'Scene 1' })
  const secondTab = tabs.getByRole('tab', { name: 'Scene 2' })
  const openingScene = page.getByRole('tabpanel', { name: 'Scene 1' })
  await expect(openingScene).toBeVisible()
  await secondTab.click()
  await expect(openingScene).toBeHidden()
  await expect(page.getByRole('tabpanel', { name: 'Scene 2' })).toBeVisible()
  await secondTab.press('ArrowLeft')
  await expect(firstTab).toHaveAttribute('aria-selected', 'true')
  const openingNarration = openingScene.locator('textarea').first()
  await openingNarration.fill('Updated opening.')
  await workflow.getByRole('button', { name: 'Preview', exact: true }).click()
  await expect(preview.getByRole('button', { name: 'Generate preview narration' })).toBeEnabled()
  await expect(activeAudio).toHaveCount(0)

  await workflow.getByRole('button', { name: 'Edit scenes', exact: true }).click()
  await openingNarration.fill('')
  await secondTab.click()
  await page.getByRole('button', { name: 'Save draft', exact: true }).click()
  await expect(firstTab).toHaveAttribute('aria-selected', 'true')
  await expect(openingNarration).toBeFocused()
})
