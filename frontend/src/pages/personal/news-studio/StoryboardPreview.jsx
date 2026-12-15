import { useEffect, useState } from 'react'
import axios from '../../../api/client'
import './newsStudio.css'
import { sceneAtTime } from './storyboardTimeline'

export function NewsSceneImage({ projectId, imageId }) {
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    let objectUrl
    setUrl(''); setFailed(false)
    if (!projectId || !imageId) return
    axios.get(`/news-studio/projects/${projectId}/images/${imageId}`, { responseType: 'blob' })
      .then(({ data }) => { if (active) { objectUrl = URL.createObjectURL(data); setUrl(objectUrl) } })
      .catch(() => { if (active) setFailed(true) })
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [projectId, imageId])
  return url ? <img className="news-scene-image" src={url} alt="Uploaded scene visual" /> : <span className="news-image-placeholder">{failed ? 'Image unavailable' : imageId ? 'Loading image...' : 'Add a scene image'}</span>
}

export function StoryboardPreview({ scenes, videoFormat, projectId, sourceUrl }) {
  const [seconds, setSeconds] = useState(0)
  const [playing, setPlaying] = useState(false)
  const total = scenes.reduce((sum, scene) => sum + Math.max(0, Number(scene.durationSeconds) || 0), 0)
  const timeline = scenes.map(scene => scene.durationSeconds).join(',')
  useEffect(() => { setSeconds(0); setPlaying(false) }, [projectId, timeline])
  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => setSeconds(current => Math.min(total, current + 0.1)), 100)
    return () => window.clearInterval(timer)
  }, [playing, total])
  useEffect(() => { if (seconds >= total) setPlaying(false) }, [seconds, total])
  const index = sceneAtTime(scenes, seconds)
  const scene = scenes[index]
  if (!scene) return <p>Add or import scenes to preview your storyboard.</p>
  let source = ''
  try { source = new URL(sourceUrl).hostname } catch { /* Optional reference. */ }
  return <section className="news-preview-panel" aria-label="Storyboard preview">
    <h3>Storyboard preview</h3>
    <p>Silent timing preview of your current edits. The local export below adds narration and approximate timed captions using a fixed news template.</p>
    <div className={`news-preview-frame ${videoFormat === 'LANDSCAPE' ? 'landscape' : ''}`}>
      <NewsSceneImage projectId={projectId} imageId={scene.imageId} />
      <div className="news-preview-overlay"><span className="news-preview-label">NEWS • Scene {index + 1}</span><h4>{scene.headline || 'Scene headline'}</h4><p>{scene.narration || 'Scene narration'}</p><small>{source ? `Source: ${source}` : 'Review facts against your source'} · Storyboard draft</small></div>
    </div>
    <div className="form-actions"><button type="button" disabled={!total} onClick={() => { if (seconds >= total) setSeconds(0); setPlaying(!playing) }}>{playing ? 'Pause preview' : 'Play preview'}</button><button type="button" onClick={() => { setSeconds(0); setPlaying(false) }}>Restart</button><output>{seconds.toFixed(1)} / {total}s</output></div>
    <label>Preview position<input type="range" min={0} max={total || 1} step={0.1} value={seconds} onChange={e => { setSeconds(Number(e.target.value)); setPlaying(false) }} /></label>
    <div className="news-scene-buttons">{scenes.map((item, i) => <button key={i} type="button" aria-pressed={i === index} onClick={() => { setPlaying(false); setSeconds(scenes.slice(0, i).reduce((sum, s) => sum + Math.max(0, Number(s.durationSeconds) || 0), 0)) }}>Scene {i + 1}</button>)}</div>
  </section>
}
