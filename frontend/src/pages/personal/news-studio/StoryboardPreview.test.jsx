// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { sceneAtTime } from './storyboardTimeline'

describe('storyboard timeline', () => {
  const scenes = [{ durationSeconds: 10 }, { durationSeconds: 15 }, { durationSeconds: 20 }]
  it('switches scenes exactly at their boundaries', () => {
    expect(sceneAtTime(scenes, 0)).toBe(0)
    expect(sceneAtTime(scenes, 9.9)).toBe(0)
    expect(sceneAtTime(scenes, 10)).toBe(1)
    expect(sceneAtTime(scenes, 25)).toBe(2)
  })
  it('holds the final scene at the end and tolerates draft durations', () => {
    expect(sceneAtTime(scenes, 45)).toBe(2)
    expect(sceneAtTime([{ durationSeconds: '' }, { durationSeconds: 5 }], 0)).toBe(1)
    expect(sceneAtTime([], 0)).toBe(0)
  })
})
