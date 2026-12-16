import { useEffect, useRef, useState } from 'react'
import axios from '../../../api/client'

const timingMessages = {
  fits: 'This narration fits.',
  accelerated: 'Export will speed up the narration slightly.',
  overrun: 'Too long to export. Shorten the narration or give this scene more time.',
}

export function NewsNarrationPreview({ projectId, language, narration, durationSeconds, sceneNumber }) {
  const [preview, setPreview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const request = useRef(null)
  const audioUrl = useRef(null)

  useEffect(() => () => {
    request.current?.abort()
    if (audioUrl.current) URL.revokeObjectURL(audioUrl.current)
  }, [])

  async function generate() {
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    setError('')
    setLoading(true)
    try {
      const { data, headers } = await axios.post(
        `/news-studio/projects/${projectId}/narration-preview`,
        { language, narration, durationSeconds },
        { responseType: 'blob', signal: controller.signal, timeout: 90000 },
      )
      if (controller.signal.aborted) return
      if (audioUrl.current) URL.revokeObjectURL(audioUrl.current)
      audioUrl.current = URL.createObjectURL(data)
      setPreview({
        url: audioUrl.current,
        seconds: Number(headers['x-narration-seconds'] ?? NaN),
        timing: headers['x-narration-timing'],
      })
    } catch (err) {
      let message = 'Unable to preview narration. Check the local tools and try again.'
      if (err.response?.data instanceof Blob) {
        try {
          message = JSON.parse(await err.response.data.text()).message || message
        } catch {
          // Keep the fallback for non-JSON responses.
        }
      }
      if (!controller.signal.aborted) setError(message)
    } finally {
      request.current = null
      if (!controller.signal.aborted) setLoading(false)
    }
  }

  if (!projectId) return <small>Save the draft to preview narration.</small>
  return <div>
    <button type="button" onClick={generate} disabled={loading || !narration.trim() || !Number.isInteger(durationSeconds) || durationSeconds < 1 || durationSeconds > 60}>
      {loading ? 'Generating narration…' : 'Check narration timing'}
    </button>
    {error && <p role="alert">{error}</p>}
    {preview && <>
      <p role={preview.timing === 'overrun' ? 'alert' : 'status'}>
        {Number.isFinite(preview.seconds) && `${preview.seconds.toFixed(1)}s spoken at natural speed · ${durationSeconds}s scene. `}
        {timingMessages[preview.timing]}
      </p>
      <audio controls src={preview.url} aria-label={`Scene ${sceneNumber} narration at natural speed`} />
    </>}
  </div>
}
