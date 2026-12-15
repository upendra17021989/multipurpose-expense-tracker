import { useEffect, useRef, useState } from 'react'
import { Player } from '@remotion/player'
import axios from '../../../api/client'
import { NewsComposition, NEWS_FPS, newsDimensions, sceneFrames } from './NewsComposition'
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

export function StoryboardPreview({ scenes, videoFormat, projectId, sourceUrl }) {
  const player = useRef(null)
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
  const previewScenes = scenes.map(scene => ({
    ...scene,
    captions: [{ start: 0, end: scene.durationSeconds, text: scene.narration?.slice(0, 90) }],
  }))

  return <section className="news-preview-panel" aria-label="Storyboard preview">
    <h3>Storyboard preview</h3>
    <p>Silent preview. Timed captions and narration are generated during export.</p>
    <Player
      key={`${projectId}-${videoFormat}-${total}`}
      ref={player}
      component={NewsComposition}
      inputProps={{ scenes: previewScenes, source, projectId, ProjectImage: NewsSceneImage }}
      durationInFrames={total}
      compositionWidth={width}
      compositionHeight={height}
      fps={NEWS_FPS}
      controls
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
