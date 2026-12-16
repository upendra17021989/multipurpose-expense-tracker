import React from 'react'
import { AbsoluteFill, Audio, Img, Sequence, interpolate, useCurrentFrame, useVideoConfig } from 'remotion'

export const NEWS_FPS = 25
export const sceneFrames = seconds => Math.max(0, Math.round((Number(seconds) || 0) * NEWS_FPS))
export const newsDimensions = format => format === 'LANDSCAPE'
  ? { width: 1280, height: 720 }
  : { width: 720, height: 1280 }

function SceneVisual({ scene, index, source, ProjectImage, projectId }) {
  const frame = useCurrentFrame()
  const { width, height, fps } = useVideoConfig()
  const vertical = height > width
  const entrance = interpolate(frame, [0, 10], [0, 1], { extrapolateRight: 'clamp' })
  const zoom = interpolate(frame, [0, scene.durationSeconds * fps], [1, 1.07])
  const caption = scene.captions?.find(item => frame / fps >= item.start && frame / fps < item.end)?.text
  return <AbsoluteFill style={{ backgroundColor: '#142237', color: '#fff', fontFamily: 'Arial, sans-serif', overflow: 'hidden' }}>
    <AbsoluteFill style={{ transform: `scale(${zoom})` }}>
      {scene.imageUrl && <Img src={scene.imageUrl} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
      {scene.imageId && ProjectImage && <ProjectImage projectId={projectId} imageId={scene.imageId} />}
    </AbsoluteFill>
    <AbsoluteFill style={{ background: 'linear-gradient(180deg, #07111e00 24%, #07111ec7 57%, #07111e 100%)' }} />
    <div style={{ position: 'absolute', bottom: vertical ? 62 : 38, left: 48, right: 48, display: 'grid', gap: vertical ? 24 : 14 }}>
      <div style={{ transform: `translateY(${(1 - entrance) * 24}px)` }}>
        <span style={{ display: 'inline-block', padding: '8px 14px', background: '#b42136', fontWeight: 700, fontSize: 20 }}>NEWS · SCENE {index + 1}</span>
        <h2 style={{ margin: '14px 0 0', fontSize: vertical ? 40 : 38, lineHeight: 1.12, overflowWrap: 'anywhere' }}>{scene.headline || 'Scene headline'}</h2>
      </div>
      <div style={{ fontSize: vertical ? 29 : 26, lineHeight: 1.25, overflowWrap: 'anywhere' }}>{caption}</div>
      <div style={{ fontSize: 18, color: '#cbd8ea', overflowWrap: 'anywhere' }}>
        {source ? `Source: ${source} · ` : ''}Synthetic narration · Illustrative visuals
      </div>
    </div>
  </AbsoluteFill>
}

export function NewsComposition({ scenes, source = '', ProjectImage, projectId }) {
  let start = 0
  return scenes.map((scene, index) => {
    const duration = sceneFrames(scene.durationSeconds)
    const from = start
    start += duration
    if (duration < 1) return null
    return <Sequence key={index} from={from} durationInFrames={duration} name={scene.headline || `Scene ${index + 1}`}>
      {scene.previewAudio && <Audio src={scene.previewAudio.url} playbackRate={scene.previewAudio.rate} pauseWhenBuffering />}
      <SceneVisual scene={scene} index={index} source={source} ProjectImage={ProjectImage} projectId={projectId} />
    </Sequence>
  })
}
