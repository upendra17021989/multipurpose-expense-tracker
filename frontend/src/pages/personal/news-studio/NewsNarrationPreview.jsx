import { useEffect, useRef, useState } from 'react'
import { narrationError, requestNarrationPreview } from './requestNarrationPreview'

const timingMessages = {
  fits: 'This narration fits.',
  accelerated: 'Export will speed up the narration slightly.',
  overrun: 'Too long to export. Shorten the narration or give this scene more time.',
}

export function NewsNarrationPreview({ projectId, language, narration, durationSeconds, sceneNumber, active }) {
  const [preview, setPreview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const request = useRef(null)
  const audioUrl = useRef(null)
  const player = useRef(null)

  useEffect(() => {
    if (!active) player.current?.pause()
  }, [active])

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
      const { audio, seconds, timing } = await requestNarrationPreview(
        projectId, language, { narration, durationSeconds }, controller.signal)
      if (controller.signal.aborted) return
      if (audioUrl.current) URL.revokeObjectURL(audioUrl.current)
      audioUrl.current = URL.createObjectURL(audio)
      setPreview({
        url: audioUrl.current,
        seconds,
        timing,
      })
    } catch (err) {
      const message = await narrationError(err)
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
      <audio ref={player} controls src={preview.url} aria-label={`Scene ${sceneNumber} narration at natural speed`} />
    </>}
  </div>
}
