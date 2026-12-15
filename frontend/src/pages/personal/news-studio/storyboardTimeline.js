export function sceneAtTime(scenes, seconds) {
  let end = 0
  for (let i = 0; i < scenes.length; i++) {
    end += Math.max(0, Number(scenes[i].durationSeconds) || 0)
    if (seconds < end) return i
  }
  return Math.max(0, scenes.length - 1)
}
