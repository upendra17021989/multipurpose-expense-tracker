export function sceneAtTime(scenes, seconds) {
  let end = 0
  for (let i = 0; i < scenes.length; i++) {
    end += Math.max(0, Number(scenes[i].durationSeconds) || 0)
    if (seconds < end) return i
  }
  return Math.max(0, scenes.length - 1)
}

export function previewCaptions(narration, duration, spokenSeconds) {
  if (!narration?.trim() || duration <= 0) return []
  const chunks = []
  let chunk = ''
  for (const word of narration.trim().split(/\s+/)) {
    if (word.length > 90) {
      if (chunk) chunks.push(chunk)
      chunk = ''
      for (let start = 0; start < word.length;) {
        let end = Math.min(start + 90, word.length)
        if (end < word.length && /[\uD800-\uDBFF]/.test(word[end - 1])) end--
        chunks.push(word.slice(start, end))
        start = end
      }
      continue
    }
    if (chunk && chunk.length + word.length > 90) {
      chunks.push(chunk)
      chunk = ''
    }
    chunk = chunk ? `${chunk} ${word}` : word
  }
  if (chunk) chunks.push(chunk)
  const characters = chunks.reduce((total, value) => total + value.length, 0)
  const speechDuration = Math.min(spokenSeconds ?? duration, duration)
  let start = 0
  return chunks.map((text, index) => {
    const end = index === chunks.length - 1 ? duration : start + speechDuration * text.length / characters
    const caption = { start, end, text }
    start = end
    return caption
  })
}
