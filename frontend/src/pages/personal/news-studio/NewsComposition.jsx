import React from 'react'
import { AbsoluteFill, Audio, Img, Sequence, interpolate, useCurrentFrame, useVideoConfig } from 'remotion'

import { ComedyScene } from './ComedyScene'

export const NEWS_FPS = 25
export const sceneFrames = seconds => Math.max(0, Math.round((Number(seconds) || 0) * NEWS_FPS))
export const newsDimensions = format => format === 'LANDSCAPE'
  ? { width: 1280, height: 720 }
  : { width: 720, height: 1280 }

function StaticScene({ scene, index, source, ProjectImage, projectId }) {
  const frame = useCurrentFrame()
  const { width, height, fps } = useVideoConfig()
  const vertical = height > width
  const caption = scene.captions?.find(item => frame / fps >= item.start && frame / fps < item.end)?.text
  const text = (top, fontSize, lines) => ({
    position: 'absolute', top, left: 44, right: 44, fontSize, lineHeight: 1.2,
    overflowWrap: 'anywhere', display: '-webkit-box', WebkitBoxOrient: 'vertical',
    WebkitLineClamp: lines, overflow: 'hidden',
  })
  return <AbsoluteFill style={{ backgroundColor: '#142237', color: '#fff', fontFamily: 'sans-serif', overflow: 'hidden' }}>
    {scene.imageId && ProjectImage && <ProjectImage projectId={projectId} imageId={scene.imageId} />}
    <AbsoluteFill style={{ top: height / 2, backgroundColor: 'rgba(7, 15, 28, 0.882)' }} />
    <div style={{ position: 'absolute', left: 44, top: height / 2 + 25, width: 220, height: 40, paddingLeft: 12, boxSizing: 'border-box', backgroundColor: '#b41e37', fontSize: 22, fontWeight: 700, lineHeight: '40px' }}>NEWS • {index + 1}</div>
    <div style={{ ...text(height / 2 + 92, vertical ? 36 : 32, vertical ? 4 : 2), fontWeight: 700 }}>{scene.headline}</div>
    <div style={text(height - (vertical ? 280 : 150), vertical ? 30 : 28, vertical ? 5 : 3)}>{caption}</div>
    <div style={{ ...text(height - 65, 17, 1), color: '#d7e1f0' }}>Synthetic narration • Illustrative visuals</div>
    <div style={text(height - 27, 17, 1)}>{source ? `Source: ${source}` : 'Review source material before sharing'}</div>
  </AbsoluteFill>
}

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

export function NewsComposition({ scenes, source = '', ProjectImage, projectId, renderer = 'REMOTION', projectType }) {
  const Visual = projectType === 'COMEDY' ? ComedyScene : renderer === 'REMOTION' ? SceneVisual : StaticScene
  let start = 0
  return scenes.map((scene, index) => {
    const duration = sceneFrames(scene.durationSeconds)
    const from = start
    start += duration
    if (duration < 1) return null
    return <Sequence key={index} from={from} durationInFrames={duration} name={scene.headline || `Scene ${index + 1}`}>
      {scene.previewAudio && <Audio src={scene.previewAudio.url} playbackRate={scene.previewAudio.rate} pauseWhenBuffering />}
      <Visual scene={scene} index={index} source={source} ProjectImage={ProjectImage} projectId={projectId} />
    </Sequence>
  })
}
