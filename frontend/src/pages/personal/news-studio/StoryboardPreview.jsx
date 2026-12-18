import { useEffect, useRef, useState } from 'react'
import { Player } from '@remotion/player'
import axios from '../../../api/client'
import { previewCaptions } from './storyboardTimeline'
import { NewsComposition, NEWS_FPS, newsDimensions, sceneFrames } from './NewsComposition'
import { narrationError, requestNarrationPreview } from './requestNarrationPreview'
import './newsStudio.css'

export function NewsSceneImage({ projectId, imageId }) {
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    let objectUrl
    setUrl('')
    setFailed(false)
    if (!projectId || !imageId) return
    axios.get(`/news-studio/projects/${projectId}/images/${imageId}`, { responseType: 'blob' })
      .then(({ data }) => {
        if (active) {
          objectUrl = URL.createObjectURL(data)
          setUrl(objectUrl)
        }
      })
      .catch(() => { if (active) setFailed(true) })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [projectId, imageId])

  return url ? <img className="news-scene-image" src={url} alt="Uploaded scene visual" /> :
    <span className="news-image-placeholder">{failed ? 'Image unavailable' : imageId ? 'Loading image...' : 'Add a scene image'}</span>
}

export function StoryboardPreview({ scenes, videoFormat, projectId, sourceUrl, language, renderer, projectType, active = true }) {
  const player = useRef(null)
  const pending = useRef(null)
  const [narration, setNarration] = useState(null)
  const fingerprint = JSON.stringify([projectId, language, scenes.map(scene => [scene.narration, scene.durationSeconds])])
  const currentNarration = narration?.fingerprint === fingerprint ? narration : null

  useEffect(() => () => {
    if (pending.current?.fingerprint !== fingerprint) return
    const { controller, clips } = pending.current
    pending.current = null
    controller.abort()
    clips.forEach(clip => URL.revokeObjectURL(clip.url))
  }, [fingerprint])

  useEffect(() => {
    if (!active) player.current?.pause()
  }, [active])

  const validScenes = scenes.length > 0 && scenes.every(scene => scene.narration?.trim() &&
    Number.isInteger(scene.durationSeconds) && scene.durationSeconds >= 1 && scene.durationSeconds <= 60)

  async function generateNarration() {
    if (!projectId || !validScenes || pending.current) return
    player.current?.pause()
    const controller = new AbortController()
    const clips = []
    pending.current = { fingerprint, controller, clips }

    for (const [index, scene] of scenes.entries()) {
      setNarration({ fingerprint, progress: `Generating narration for scene ${index + 1} of ${scenes.length}…` })
      try {
        const { audio, seconds, timing } = await requestNarrationPreview(projectId, language, scene, controller.signal)
        if (controller.signal.aborted) return
        if (timing === 'overrun') {
          throw new Error('Shorten the narration or give this scene more time.')
        }
        if (!Number.isFinite(seconds) || seconds <= 0 || !['fits', 'accelerated'].includes(timing)) {
          throw new Error('Narration timing is unavailable. Try generating the preview again.')
        }
        clips.push({ url: URL.createObjectURL(audio), rate: Math.max(1, seconds / scene.durationSeconds), spokenSeconds: seconds })
      } catch (error) {
        const message = error.response ? await narrationError(error) : error.message
        if (controller.signal.aborted) return
        clips.forEach(clip => URL.revokeObjectURL(clip.url))
        pending.current = null
        setNarration({ fingerprint, error: `Scene ${index + 1}. ${message}` })
        return
      }
    }
    player.current?.pause()
    player.current?.seekTo(0)
    setNarration({ fingerprint, clips })
  }

  let total = 0
  const positions = scenes.map(scene => {
    const position = total
    total += sceneFrames(scene.durationSeconds)
    return position
  })
  if (!total) return <p>Add or import scenes to preview your storyboard.</p>

  const { width, height } = newsDimensions(videoFormat)
  let source = ''
  try { source = new URL(sourceUrl).hostname } catch { /* Optional reference. */ }
  const previewScenes = scenes.map((scene, index) => ({
    ...scene,
    previewAudio: currentNarration?.clips?.[index],
    captions: previewCaptions(scene.narration, scene.durationSeconds, currentNarration?.clips?.[index]?.spokenSeconds),
  }))

  return <section className="news-preview-panel" aria-label="Storyboard preview">
    <h3>Storyboard preview</h3>
    <p>{projectType === 'COMEDY' ? 'Animated comedy template' : renderer === 'REMOTION' ? 'Animated news template' : renderer ? 'Static news-card template' : 'Static news-card preview. Export mode is confirmed when rendering tools are checked.'}</p>
    {!currentNarration?.clips && <p>Caption timing updates when you generate preview narration.</p>}
    {!projectId ? <p>Save the draft to enable narrated playback.</p> : <>
      {!currentNarration?.clips && <button type="button" onClick={generateNarration} disabled={!validScenes || Boolean(currentNarration?.progress)}>Generate preview narration</button>}
      {!validScenes && <p>Set a valid duration and add narration for each scene.</p>}
      {currentNarration?.progress && <p role="status">{currentNarration.progress}</p>}
      {currentNarration?.error && <p role="alert">{currentNarration.error}</p>}
      {currentNarration?.clips && <p role="status">Narration is ready. Press play to hear it with the storyboard.</p>}
    </>}
    <Player
      key={`${projectId}-${videoFormat}-${total}`}
      ref={player}
      component={NewsComposition}
      inputProps={{ projectType, scenes: previewScenes, source, projectId, ProjectImage: NewsSceneImage, renderer: renderer || 'STATIC' }}
      durationInFrames={total}
      compositionWidth={width}
      compositionHeight={height}
      fps={NEWS_FPS}
      controls
      showVolumeControls={Boolean(currentNarration?.clips)}
      style={{ display: 'block', margin: '1rem auto', width: width < height ? 'min(100%, 340px)' : 'min(100%, 760px)' }}
    />
    <div className="news-scene-buttons">
      {positions.map((position, index) => <button key={index} type="button" disabled={!sceneFrames(scenes[index].durationSeconds)} onClick={() => {
        player.current?.pause()
        player.current?.seekTo(position)
      }}>Scene {index + 1}</button>)}
    </div>
  </section>
}
