// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { buildChatGPTPrompt, parseChatGPTImport, splitScriptIntoScenes } from './chatgptWorkflow'

const scene = { headline: 'Headline', narration: 'Source-based narration', visualPrompt: 'Illustrative city skyline', durationSeconds: 45 }
describe('ChatGPT copy and import workflow', () => {
  it('builds a source-bound prompt with the selected settings', () => {
    const prompt = buildChatGPTPrompt({ title: 'Daily news', sourceText: 'Original report', sourceUrl: 'https://example.com', language: 'hi', durationSeconds: 45, videoFormat: 'VERTICAL' })
    for (const value of ['Hindi', '45 seconds', '9:16', 'Original report', 'https://example.com', 'only facts']) expect(prompt).toContain(value)
  })
  it('accepts fenced JSON and derives missing full narration', () => {
    expect(parseChatGPTImport('```json\n' + JSON.stringify({ scenes: [scene] }) + '\n```', 45)).toEqual({ script: scene.narration, scenes: [scene] })
  })
  it('turns a plain narration import into a timed scene', () => {
    expect(parseChatGPTImport(' News narration ', 45)).toEqual({
      script: 'News narration',
      scenes: [{ headline: 'News narration', narration: 'News narration', visualPrompt: '', durationSeconds: 45 }],
    })
  })
  it('preserves sentence order and allocates the full duration in whole seconds', () => {
    const sentences = Array.from({ length: 12 }, (_, index) => `Update ${index + 1} is ready for review by the news desk.`)
    const scenes = splitScriptIntoScenes(sentences.join(' '), 37)
    expect(scenes.length).toBeGreaterThan(1)
    expect(scenes.map(item => item.narration).join(' ')).toBe(sentences.join(' '))
    expect(scenes.every(item => Number.isInteger(item.durationSeconds) && item.durationSeconds > 0)).toBe(true)
    expect(scenes.reduce((sum, item) => sum + item.durationSeconds, 0)).toBe(37)
  })
  it('rejects scene generation with an invalid duration', () => {
    expect(() => splitScriptIntoScenes('A news update.', 29)).toThrow('30 to 60 seconds')
  })
  it('splits a long passage without sentence punctuation within scene limits', () => {
    const text = 'news update '.repeat(1000).trim()
    const scenes = splitScriptIntoScenes(text, 45)
    expect(scenes.every(item => item.narration.length <= 3000)).toBe(true)
    expect(scenes.map(item => item.narration).join(' ')).toBe(text)
  })
  it('rejects malformed JSON, invalid scene types and duration mismatch', () => {
    expect(() => parseChatGPTImport('{broken', 45)).toThrow('Invalid JSON')
    expect(() => parseChatGPTImport(JSON.stringify({ scenes: [{ ...scene, headline: 3 }] }), 45)).toThrow('headline')
    expect(() => parseChatGPTImport(JSON.stringify({ scenes: [{ ...scene, durationSeconds: 44 }] }), 45)).toThrow('total 45')
    expect(() => parseChatGPTImport(JSON.stringify({ scenes: [null] }), 45)).toThrow('invalid scene')
  })
  it('rejects oversized text, too many scenes and noninteger timings', () => {
    expect(() => parseChatGPTImport('a'.repeat(15001), 45)).toThrow('15,000')
    expect(() => parseChatGPTImport(JSON.stringify({ scenes: Array(21).fill(scene) }), 45)).toThrow('1–20')
    expect(() => parseChatGPTImport(JSON.stringify({ scenes: [{ ...scene, durationSeconds: 4.5 }] }), 45)).toThrow('whole number')
  })
})
