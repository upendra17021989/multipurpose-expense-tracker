import axios from '../../../api/client'

export async function requestNarrationPreview(projectId, language, { narration, durationSeconds }, signal) {
  const { data, headers } = await axios.post(
    `/news-studio/projects/${projectId}/narration-preview`,
    { language, narration, durationSeconds },
    { responseType: 'blob', signal, timeout: 90000 },
  )
  return {
    audio: data,
    seconds: Number(headers['x-narration-seconds'] ?? NaN),
    timing: headers['x-narration-timing'],
  }
}

export async function narrationError(error) {
  if (error.response?.data instanceof Blob) {
    try {
      const { message } = JSON.parse(await error.response.data.text())
      if (message) return message
    } catch {
      // Non-JSON responses use the default message.
    }
  }
  return 'Unable to preview narration. Check the local tools and try again.'
}
